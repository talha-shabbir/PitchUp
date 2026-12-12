import * as bcrypt from 'bcrypt';

/**
 * Logic for creating (or promoting) an administrator.
 * It is used by scripts/create-admin.ts and is kept separate so it can be
 * unit tested without a database.
 *
 * There is NO public admin registration in PitchUp. The only way to get an
 * administrator is to run this tool on the server/computer that has database
 * access.
 */

export const MIN_ADMIN_PASSWORD_LENGTH = 12;

export interface ProvisionInput {
  email: string;
  name?: string;
  password?: string;
}

export interface ProvisionResult {
  action: 'created' | 'promoted' | 'already-admin';
  userId: string;
  email: string;
}

// The small part of PrismaService this function needs (makes testing easy).
export interface ExistingUser {
  id: string;
  isAdmin: boolean;
  status: 'ACTIVE' | 'SUSPENDED';
}

export interface ProvisioningPrisma {
  user: {
    findUnique(args: {
      where: { email: string };
      select: { id: true; isAdmin: true; status: true };
    }): Promise<ExistingUser | null>;
    create(args: {
      data: {
        name: string;
        email: string;
        password: string;
        isAdmin: true;
        emailVerified: true;
      };
      select: { id: true };
    }): Promise<{ id: string }>;
    update(args: {
      where: { id: string };
      data: { isAdmin: true };
    }): Promise<unknown>;
  };
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function provisionAdmin(
  prisma: ProvisioningPrisma,
  input: ProvisionInput,
): Promise<ProvisionResult> {
  const email = input.email?.trim().toLowerCase();
  if (!email || !EMAIL_PATTERN.test(email)) {
    throw new Error('A valid email address is required.');
  }

  // `select` loads only what we need; the password hash is never read.
  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true, isAdmin: true, status: true },
  });

  if (existing) {
    if (existing.isAdmin) {
      return { action: 'already-admin', userId: existing.id, email };
    }
    if (existing.status === 'SUSPENDED') {
      throw new Error(
        'This account is suspended. Reactivate it before making it an administrator.',
      );
    }
    // Promote an existing user. Their password is NOT changed.
    await prisma.user.update({
      where: { id: existing.id },
      data: { isAdmin: true },
    });
    return { action: 'promoted', userId: existing.id, email };
  }

  // New account: a name and a strong password are required.
  const name = input.name?.trim();
  if (!name) {
    throw new Error('A name is required to create a new administrator.');
  }
  if (!input.password || input.password.length < MIN_ADMIN_PASSWORD_LENGTH) {
    throw new Error(
      `The password must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters long.`,
    );
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const created = await prisma.user.create({
    // Created by someone with server access, so no email code is needed.
    data: {
      name,
      email,
      password: passwordHash,
      isAdmin: true,
      emailVerified: true,
    },
    select: { id: true },
  });
  return { action: 'created', userId: created.id, email };
}
