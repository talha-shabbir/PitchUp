/**
 * Creates a PitchUp administrator, or promotes an existing user to admin.
 *
 * Run from the pitchup-backend folder:
 *   npm run admin:create -- --email admin@example.com --name "Admin Name"
 *
 * The password is NEVER passed as a command-line argument (it would be saved
 * in your shell history). It is asked for with a hidden prompt, or read from
 * the ADMIN_PASSWORD environment variable for automation.
 * If the email already belongs to a normal user, that user is promoted to
 * admin and their password is left unchanged.
 */
import 'dotenv/config';
import { parseArgs } from 'node:util';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { provisionAdmin } from '../src/admin/admin-provisioning';

function promptHidden(question: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) {
      reject(
        new Error(
          'No interactive terminal available. Set the ADMIN_PASSWORD environment variable instead.',
        ),
      );
      return;
    }
    process.stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let value = '';
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener('data', onData);
          process.stdout.write('\n');
          resolve(value);
          return;
        }
        if (ch === '\u0003') {
          // Ctrl+C
          stdin.setRawMode(false);
          process.stdout.write('\n');
          process.exit(130);
        }
        if (ch === '\u007f' || ch === '\b') {
          value = value.slice(0, -1);
        } else {
          value += ch;
        }
      }
    };
    stdin.on('data', onData);
  });
}

async function main() {
  const { values } = parseArgs({
    options: {
      email: { type: 'string' },
      name: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });

  if (values.help || !values.email) {
    console.log(
      'Usage: npm run admin:create -- --email <email> [--name "<full name>"]\n' +
        '  --name is required only when creating a NEW account.\n' +
        '  Password: hidden prompt, or ADMIN_PASSWORD environment variable.',
    );
    process.exit(values.help ? 0 : 1);
  }

  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set. Check your .env file.');
    process.exit(1);
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });

  try {
    // Only ask for a password if the account does not exist yet.
    const existing = await prisma.user.findUnique({
      where: { email: values.email.trim() },
      select: { id: true },
    });

    let password: string | undefined;
    if (!existing) {
      password = process.env.ADMIN_PASSWORD;
      if (!password) {
        password = await promptHidden('New admin password (min 12 chars): ');
        const confirm = await promptHidden('Repeat password: ');
        if (password !== confirm) {
          throw new Error('The two passwords do not match.');
        }
      }
    }

    const result = await provisionAdmin(prisma, {
      email: values.email,
      name: values.name,
      password,
    });

    const messages = {
      created: 'Created a new administrator',
      promoted: 'Promoted existing user to administrator',
      'already-admin': 'This user is already an administrator (no change made)',
    };
    console.log(`${messages[result.action]}: ${result.email}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(
    'Failed:',
    error instanceof Error ? error.message : 'Unknown error',
  );
  process.exit(1);
});
