import * as bcrypt from 'bcrypt';
import {
  ExistingUser,
  provisionAdmin,
  ProvisioningPrisma,
} from './admin-provisioning';

function makePrisma(existing: ExistingUser | null = null) {
  const user = {
    findUnique: jest.fn().mockResolvedValue(existing),
    create: jest.fn().mockResolvedValue({ id: 'new-id' }),
    update: jest.fn().mockResolvedValue({}),
  };
  return { user } as unknown as ProvisioningPrisma & { user: typeof user };
}

const STRONG = 'a-long-secure-password';

describe('provisionAdmin', () => {
  it('rejects an invalid email', async () => {
    await expect(
      provisionAdmin(makePrisma(), { email: 'not-an-email', name: 'A', password: STRONG }),
    ).rejects.toThrow('valid email');
  });

  it('requires a name when creating a new account', async () => {
    const prisma = makePrisma();
    await expect(
      provisionAdmin(prisma, { email: 'a@x.com', password: STRONG }),
    ).rejects.toThrow('name is required');
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('rejects a short password (< 12 characters)', async () => {
    const prisma = makePrisma();
    await expect(
      provisionAdmin(prisma, { email: 'a@x.com', name: 'A', password: 'short' }),
    ).rejects.toThrow('at least 12');
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('creates a new admin and stores a bcrypt HASH, never the plain password', async () => {
    const prisma = makePrisma(null);
    const result = await provisionAdmin(prisma, {
      email: 'a@x.com', name: 'Admin A', password: STRONG,
    });

    expect(result).toEqual({ action: 'created', userId: 'new-id', email: 'a@x.com' });
    const data = prisma.user.create.mock.calls[0][0].data;
    expect(data.isAdmin).toBe(true);
    expect(data.password).not.toBe(STRONG);
    expect(await bcrypt.compare(STRONG, data.password)).toBe(true);
  });

  it('promotes an existing normal user WITHOUT touching their password', async () => {
    const prisma = makePrisma({ id: 'u9', isAdmin: false, status: 'ACTIVE' });
    const result = await provisionAdmin(prisma, { email: 'u@x.com' });

    expect(result.action).toBe('promoted');
    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'u9' },
      data: { isAdmin: true },
    });
  });

  it('does nothing when the user is already an admin', async () => {
    const prisma = makePrisma({ id: 'u9', isAdmin: true, status: 'ACTIVE' });
    const result = await provisionAdmin(prisma, { email: 'u@x.com' });
    expect(result.action).toBe('already-admin');
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('refuses to promote a suspended account', async () => {
    const prisma = makePrisma({ id: 'u9', isAdmin: false, status: 'SUSPENDED' });
    await expect(
      provisionAdmin(prisma, { email: 'u@x.com' }),
    ).rejects.toThrow('suspended');
    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});
