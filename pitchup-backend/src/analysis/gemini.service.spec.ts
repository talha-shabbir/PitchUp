import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Logger } from '@nestjs/common';
import { AiUnavailable, GeminiService } from './gemini.service';
import type { AiRequest } from './report';

interface Sent {
  url: string;
  key: unknown;
  body: {
    generationConfig: {
      responseMimeType: string;
      responseJsonSchema: { required: string[] };
    };
  };
}

// The service talks to this pretend Gemini, so no test uses the real limits.
describe('GeminiService', () => {
  const env = process.env;
  let server: Server;
  let statuses: number[] = []; // one per request; 200 when empty
  let finishReason = 'STOP';
  let text = '';
  let sent: Sent[] = [];

  const request: AiRequest = {
    system: 'Be kind.',
    prompt: 'The facts',
    facts: [
      {
        id: 'bat_dots',
        area: 'batting',
        label: 'Dots',
        value: '48%',
        note: '',
      },
    ],
  };
  const point = { title: 'T', text: 'X', factId: 'bat_dots' };
  const good = {
    summary: 'S',
    strengths: [],
    weaknesses: [point],
    tips: [point, point],
  };
  const write = () => new GeminiService().write(request);

  beforeAll(async () => {
    server = createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        sent.push({
          url: req.url ?? '',
          key: req.headers['x-goog-api-key'],
          body: JSON.parse(body) as Sent['body'],
        });
        const status = statuses.shift() ?? 200;
        res.writeHead(status, { 'content-type': 'application/json' });
        const parts = [{ text: 'thinking', thought: true }, { text }];
        res.end(
          JSON.stringify(
            status === 200
              ? { candidates: [{ finishReason, content: { parts } }] }
              : { error: { message: 'no' } },
          ),
        );
      });
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  });
  afterAll(() => new Promise((done) => server.close(done)));

  beforeEach(() => {
    const { port } = server.address() as AddressInfo;
    process.env = {
      ...env,
      GEMINI_API_KEY: 'test',
      GEMINI_BASE_URL: `http://127.0.0.1:${port}`,
      AI_MODEL: '',
    };
    statuses = [];
    sent = [];
    finishReason = 'STOP';
    text = JSON.stringify(good);
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });
  afterEach(() => {
    process.env = env;
    jest.restoreAllMocks();
  });

  it('asks for our format and reads the answer without the thinking', async () => {
    await expect(write()).resolves.toEqual({
      model: 'gemini-3.5-flash-lite',
      answer: good,
    });
    const [{ url, key, body }] = sent;
    expect(url).toBe('/v1beta/models/gemini-3.5-flash-lite:generateContent');
    expect(key).toBe('test');
    expect(body.generationConfig.responseMimeType).toBe('application/json');
    expect(body.generationConfig.responseJsonSchema.required).toContain('tips');
  });

  it('uses the model from the settings', async () => {
    process.env.AI_MODEL = 'gemini-other';
    await expect(write()).resolves.toMatchObject({ model: 'gemini-other' });
  });

  it('asks the backup model when the first is busy or used up', async () => {
    for (const status of [404, 429, 503]) {
      statuses = [status];
      await expect(write()).resolves.toEqual({
        model: 'gemini-3.1-flash-lite',
        answer: good,
      });
    }
  });

  it('gives the first model one more chance, then gives up', async () => {
    statuses = [503, 503];
    await expect(write()).resolves.toMatchObject({
      model: 'gemini-3.5-flash-lite',
      answer: good,
    });
    statuses = [429, 503, 503];
    sent = [];
    await expect(write()).rejects.toThrow(AiUnavailable);
    expect(sent).toHaveLength(3);
  });

  it('does not try again with a key that is not accepted', async () => {
    for (const status of [400, 401, 403]) {
      sent = [];
      statuses = [status];
      await expect(write()).rejects.toThrow(AiUnavailable);
      expect(sent).toHaveLength(1);
    }
  });

  it('has no answer when it was refused, cut off or wrongly shaped', async () => {
    const none = { model: 'gemini-3.5-flash-lite', answer: null };
    finishReason = 'SAFETY';
    await expect(write()).resolves.toEqual(none);
    finishReason = 'MAX_TOKENS';
    await expect(write()).resolves.toEqual(none);
    finishReason = 'STOP';
    text = '{"summary":';
    await expect(write()).resolves.toEqual(none);
    text = JSON.stringify({ ...good, tips: 'none' });
    await expect(write()).resolves.toEqual(none);
  });

  it('is unavailable when Google cannot be reached', async () => {
    process.env.GEMINI_BASE_URL = 'http://127.0.0.1:1';
    await expect(write()).rejects.toThrow(AiUnavailable);
  });

  it('is off without a key', () => {
    process.env.GEMINI_API_KEY = '';
    expect(new GeminiService().available).toBe(false);
  });
});
