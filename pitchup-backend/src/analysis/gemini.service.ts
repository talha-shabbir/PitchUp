import { Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';
import type { PlayerFacts } from './facts.engine';
import {
  answerSchema,
  buildPrompt,
  SYSTEM_PROMPT,
  type Answer,
} from './report';

// Both are free and answer in seconds; the bigger Flash models took over a minute
// on the free tier. The second is asked when the first is busy or used up for
// today, because Google counts the free requests per model.
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const BACKUP_MODEL = 'gemini-3.1-flash-lite';
// Three tries stay under the minute the app waits.
const TIMEOUT_MS = 18_000;
// The model's own thinking counts too; a report needs about a tenth of this.
const MAX_TOKENS = 8_000;

/** No model could be reached or wanted to answer: nothing was written. */
export class AiUnavailable extends Error {}

/** One failed request. `tryNext` = another model might still work. */
class RequestFailed extends Error {
  constructor(
    message: string,
    readonly tryNext: boolean,
  ) {
    super(message);
  }
}

/** The parts of Google's answer that we use. */
interface GeminiResponse {
  candidates?: {
    finishReason?: string;
    content?: { parts?: { text?: string; thought?: boolean }[] };
  }[];
  usageMetadata?: { promptTokenCount?: number; totalTokenCount?: number };
}

export interface Written {
  /** null = refused, cut off or not in our format */
  answer: Answer | null;
  model: string;
}

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);

  /** Without a key the app shows the facts only. */
  get available() {
    return !!process.env.GEMINI_API_KEY;
  }

  get model() {
    return process.env.AI_MODEL || DEFAULT_MODEL;
  }

  async write(data: PlayerFacts, role: string | null): Promise<Written> {
    let problem = '';
    // "busy" often passes in seconds, so the first one gets a second chance
    for (const model of [this.model, BACKUP_MODEL, this.model]) {
      try {
        return { model, answer: await this.ask(model, data, role) };
      } catch (err) {
        if (!(err instanceof RequestFailed)) throw err;
        problem = `${model}: ${err.message}`;
        this.logger.warn(`Gemini request failed, ${problem}`);
        if (!err.tryNext) break;
      }
    }
    throw new AiUnavailable(problem);
  }

  private async ask(model: string, data: PlayerFacts, role: string | null) {
    const response = await this.send(model, {
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: buildPrompt(data, role) }] }],
      generationConfig: {
        maxOutputTokens: MAX_TOKENS,
        thinkingConfig: { thinkingLevel: 'LOW' },
        responseMimeType: 'application/json',
        responseJsonSchema: z.toJSONSchema(answerSchema(data.facts)),
      },
    });
    // no candidate at all = the question itself was blocked
    const candidate = response.candidates?.[0];
    this.logger.log(
      `${model}: ${response.usageMetadata?.promptTokenCount} tokens in, ` +
        `${response.usageMetadata?.totalTokenCount} in total, ${candidate?.finishReason}`,
    );
    if (candidate?.finishReason !== 'STOP') return null;
    const text = (candidate.content?.parts ?? [])
      .filter((p) => !p.thought)
      .map((p) => p.text ?? '')
      .join('');
    try {
      // checked here too, so an answer in another shape never reaches a player
      const parsed = answerSchema(data.facts).safeParse(JSON.parse(text));
      return parsed.success ? parsed.data : null;
    } catch {
      return null; // not JSON
    }
  }

  private async send(model: string, body: object): Promise<GeminiResponse> {
    // only the tests use another address
    const base =
      process.env.GEMINI_BASE_URL ||
      'https://generativelanguage.googleapis.com';
    let response: Response;
    let json: unknown;
    try {
      response = await fetch(`${base}/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // in a header, because addresses end up in logs
          'x-goog-api-key': process.env.GEMINI_API_KEY ?? '',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      json = await response.json();
    } catch (err) {
      // no internet, too slow, or an answer that isn't JSON
      throw new RequestFailed((err as Error).message, true);
    }
    if (!response.ok) {
      const { error } = json as { error?: { message?: string } };
      const { status } = response;
      throw new RequestFailed(
        `${status} ${error?.message ?? ''}`.trim(),
        // a wrong key or request fails on every model
        status === 404 || status === 429 || status >= 500,
      );
    }
    return json as GeminiResponse;
  }
}
