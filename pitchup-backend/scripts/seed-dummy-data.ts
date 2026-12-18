import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import {
  Role,
  SkillLevel,
  PreferredFormat,
  Status,
  ChallengeStatus,
  MatchStatus,
  AccountStatus,
} from '../generated/prisma/enums';
import { MIN_ADMIN_PASSWORD_LENGTH } from '../src/admin/admin-provisioning';

const ADMIN_EMAIL = 'admin@pitchup.pk';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

// Helper to get a date N days ago
function daysAgo(days: number, hour = 14): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, Math.floor(Math.random() * 59), 0, 0);
  return d;
}

// Helper to get future date N days ahead
function daysAhead(days: number, hour = 16): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d;
}

// The admin password comes from the environment, never from this file:
// anything committed to git can be read by everyone who can see the repo.
function readAdminPassword(): string {
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < MIN_ADMIN_PASSWORD_LENGTH) {
    throw new Error(
      `Set ADMIN_PASSWORD (at least ${MIN_ADMIN_PASSWORD_LENGTH} characters) in your .env file to create the admin account.`,
    );
  }
  return password;
}

async function main() {
  console.log('🌱 Starting PitchUp database seeding...');
  await prisma.$connect();

  const hashedPassword = await bcrypt.hash('Password123!', 10);

  // 1. Ensure primary administrator is intact.
  // A password is only needed the first time; an existing admin keeps theirs.
  const existingAdmin = await prisma.user.findUnique({
    where: { email: ADMIN_EMAIL },
    select: { id: true },
  });

  if (existingAdmin) {
    await prisma.user.update({
      where: { id: existingAdmin.id },
      data: {
        isAdmin: true,
        status: AccountStatus.ACTIVE,
        emailVerified: true,
      },
    });
  } else {
    await prisma.user.create({
      data: {
        name: 'PitchUp Admin',
        email: ADMIN_EMAIL,
        password: await bcrypt.hash(readAdminPassword(), 12),
        isAdmin: true,
        status: AccountStatus.ACTIVE,
        emailVerified: true,
        city: 'Islamabad',
      },
    });
  }

  // 2. Define 35 realistic players & captains across Pakistan
  const usersData: Array<{
    name: string;
    email: string;
    role: Role;
    skillLevel: SkillLevel;
    preferredFormat: PreferredFormat;
    city: string;
    status: AccountStatus;
    daysAgoCreated: number;
  }> = [
    // Islamabad players
    { name: 'Babar Azam', email: 'babar.azam@pitchup.pk', role: Role.BATSMAN, skillLevel: SkillLevel.PROFESSIONAL, preferredFormat: PreferredFormat.T20, city: 'Islamabad', status: AccountStatus.ACTIVE, daysAgoCreated: 29 },
    { name: 'Shadab Khan', email: 'shadab.khan@pitchup.pk', role: Role.ALL_ROUNDER, skillLevel: SkillLevel.PROFESSIONAL, preferredFormat: PreferredFormat.T20, city: 'Islamabad', status: AccountStatus.ACTIVE, daysAgoCreated: 27 },
    { name: 'Faheem Ashraf', email: 'faheem.ashraf@pitchup.pk', role: Role.ALL_ROUNDER, skillLevel: SkillLevel.ADVANCED, preferredFormat: PreferredFormat.ODI, city: 'Islamabad', status: AccountStatus.ACTIVE, daysAgoCreated: 25 },
    { name: 'Asif Ali', email: 'asif.ali@pitchup.pk', role: Role.BATSMAN, skillLevel: SkillLevel.ADVANCED, preferredFormat: PreferredFormat.TAPE_BALL, city: 'Islamabad', status: AccountStatus.ACTIVE, daysAgoCreated: 22 },
    { name: 'Hamza Tariq', email: 'hamza.tariq@pitchup.pk', role: Role.WICKET_KEEPER, skillLevel: SkillLevel.INTERMEDIATE, preferredFormat: PreferredFormat.TAPE_BALL, city: 'Islamabad', status: AccountStatus.ACTIVE, daysAgoCreated: 18 },
    { name: 'Zohaib Ahmed', email: 'zohaib.ahmed@pitchup.pk', role: Role.BOWLER, skillLevel: SkillLevel.BEGINNER, preferredFormat: PreferredFormat.TAPE_BALL, city: 'Islamabad', status: AccountStatus.ACTIVE, daysAgoCreated: 6 },
    { name: 'Usman Qadir', email: 'usman.qadir@pitchup.pk', role: Role.BOWLER, skillLevel: SkillLevel.ADVANCED, preferredFormat: PreferredFormat.T20, city: 'Islamabad', status: AccountStatus.ACTIVE, daysAgoCreated: 3 },
    { name: 'Malik Jahangir', email: 'malik.j@pitchup.pk', role: Role.ALL_ROUNDER, skillLevel: SkillLevel.INTERMEDIATE, preferredFormat: PreferredFormat.TAPE_BALL, city: 'Islamabad', status: AccountStatus.SUSPENDED, daysAgoCreated: 14 },

    // Rawalpindi players
    { name: 'Haris Rauf', email: 'haris.rauf@pitchup.pk', role: Role.BOWLER, skillLevel: SkillLevel.PROFESSIONAL, preferredFormat: PreferredFormat.TAPE_BALL, city: 'Rawalpindi', status: AccountStatus.ACTIVE, daysAgoCreated: 28 },
    { name: 'Haider Ali', email: 'haider.ali@pitchup.pk', role: Role.BATSMAN, skillLevel: SkillLevel.ADVANCED, preferredFormat: PreferredFormat.T20, city: 'Rawalpindi', status: AccountStatus.ACTIVE, daysAgoCreated: 26 },
    { name: 'Shoaib Akhtar', email: 'shoaib.akhtar@pitchup.pk', role: Role.BOWLER, skillLevel: SkillLevel.PROFESSIONAL, preferredFormat: PreferredFormat.ODI, city: 'Rawalpindi', status: AccountStatus.ACTIVE, daysAgoCreated: 24 },
    { name: 'Zaman Khan', email: 'zaman.khan@pitchup.pk', role: Role.BOWLER, skillLevel: SkillLevel.ADVANCED, preferredFormat: PreferredFormat.TAPE_BALL, city: 'Rawalpindi', status: AccountStatus.ACTIVE, daysAgoCreated: 19 },
    { name: 'Bilal Asif', email: 'bilal.asif@pitchup.pk', role: Role.ALL_ROUNDER, skillLevel: SkillLevel.INTERMEDIATE, preferredFormat: PreferredFormat.T20, city: 'Rawalpindi', status: AccountStatus.ACTIVE, daysAgoCreated: 12 },
    { name: 'Taimoor Mirza', email: 'taimoor.mirza@pitchup.pk', role: Role.BATSMAN, skillLevel: SkillLevel.PROFESSIONAL, preferredFormat: PreferredFormat.TAPE_BALL, city: 'Rawalpindi', status: AccountStatus.ACTIVE, daysAgoCreated: 5 },
    { name: 'Naveed Bhatti', email: 'naveed.bhatti@pitchup.pk', role: Role.BOWLER, skillLevel: SkillLevel.BEGINNER, preferredFormat: PreferredFormat.TAPE_BALL, city: 'Rawalpindi', status: AccountStatus.SUSPENDED, daysAgoCreated: 15 },

    // Lahore players
    { name: 'Shaheen Afridi', email: 'shaheen.afridi@pitchup.pk', role: Role.BOWLER, skillLevel: SkillLevel.PROFESSIONAL, preferredFormat: PreferredFormat.T20, city: 'Lahore', status: AccountStatus.ACTIVE, daysAgoCreated: 29 },
    { name: 'Fakhar Zaman', email: 'fakhar.zaman@pitchup.pk', role: Role.BATSMAN, skillLevel: SkillLevel.PROFESSIONAL, preferredFormat: PreferredFormat.ODI, city: 'Lahore', status: AccountStatus.ACTIVE, daysAgoCreated: 27 },
    { name: 'Abdullah Shafique', email: 'abdullah.shafique@pitchup.pk', role: Role.BATSMAN, skillLevel: SkillLevel.ADVANCED, preferredFormat: PreferredFormat.TEST, city: 'Lahore', status: AccountStatus.ACTIVE, daysAgoCreated: 23 },
    { name: 'Hussain Talat', email: 'hussain.talat@pitchup.pk', role: Role.ALL_ROUNDER, skillLevel: SkillLevel.ADVANCED, preferredFormat: PreferredFormat.T20, city: 'Lahore', status: AccountStatus.ACTIVE, daysAgoCreated: 17 },
    { name: 'Kamran Ghulam', email: 'kamran.ghulam@pitchup.pk', role: Role.BATSMAN, skillLevel: SkillLevel.INTERMEDIATE, preferredFormat: PreferredFormat.T20, city: 'Lahore', status: AccountStatus.ACTIVE, daysAgoCreated: 11 },
    { name: 'Saad Baig', email: 'saad.baig@pitchup.pk', role: Role.WICKET_KEEPER, skillLevel: SkillLevel.INTERMEDIATE, preferredFormat: PreferredFormat.T20, city: 'Lahore', status: AccountStatus.ACTIVE, daysAgoCreated: 4 },
    { name: 'Rana Naveed', email: 'rana.naveed@pitchup.pk', role: Role.ALL_ROUNDER, skillLevel: SkillLevel.ADVANCED, preferredFormat: PreferredFormat.TAPE_BALL, city: 'Lahore', status: AccountStatus.ACTIVE, daysAgoCreated: 1 },

    // Karachi players
    { name: 'Mohammad Rizwan', email: 'm.rizwan@pitchup.pk', role: Role.WICKET_KEEPER, skillLevel: SkillLevel.PROFESSIONAL, preferredFormat: PreferredFormat.T20, city: 'Karachi', status: AccountStatus.ACTIVE, daysAgoCreated: 28 },
    { name: 'Shan Masood', email: 'shan.masood@pitchup.pk', role: Role.BATSMAN, skillLevel: SkillLevel.PROFESSIONAL, preferredFormat: PreferredFormat.TEST, city: 'Karachi', status: AccountStatus.ACTIVE, daysAgoCreated: 25 },
    { name: 'Sarfaraz Ahmed', email: 'sarfaraz.ahmed@pitchup.pk', role: Role.WICKET_KEEPER, skillLevel: SkillLevel.PROFESSIONAL, preferredFormat: PreferredFormat.ODI, city: 'Karachi', status: AccountStatus.ACTIVE, daysAgoCreated: 21 },
    { name: 'Mir Hamza', email: 'mir.hamza@pitchup.pk', role: Role.BOWLER, skillLevel: SkillLevel.ADVANCED, preferredFormat: PreferredFormat.TEST, city: 'Karachi', status: AccountStatus.ACTIVE, daysAgoCreated: 16 },
    { name: 'Saim Ayub', email: 'saim.ayub@pitchup.pk', role: Role.BATSMAN, skillLevel: SkillLevel.PROFESSIONAL, preferredFormat: PreferredFormat.T20, city: 'Karachi', status: AccountStatus.ACTIVE, daysAgoCreated: 9 },
    { name: 'Anwar Ali', email: 'anwar.ali@pitchup.pk', role: Role.ALL_ROUNDER, skillLevel: SkillLevel.ADVANCED, preferredFormat: PreferredFormat.TAPE_BALL, city: 'Karachi', status: AccountStatus.ACTIVE, daysAgoCreated: 2 },
    { name: 'Tariq Mehmood', email: 'tariq.mehmood@pitchup.pk', role: Role.BATSMAN, skillLevel: SkillLevel.BEGINNER, preferredFormat: PreferredFormat.TAPE_BALL, city: 'Karachi', status: AccountStatus.SUSPENDED, daysAgoCreated: 13 },

    // Peshawar players
    { name: 'Iftikhar Ahmed', email: 'iftikhar.ahmed@pitchup.pk', role: Role.ALL_ROUNDER, skillLevel: SkillLevel.PROFESSIONAL, preferredFormat: PreferredFormat.T20, city: 'Peshawar', status: AccountStatus.ACTIVE, daysAgoCreated: 27 },
    { name: 'Mohammad Haris', email: 'm.haris@pitchup.pk', role: Role.WICKET_KEEPER, skillLevel: SkillLevel.ADVANCED, preferredFormat: PreferredFormat.T20, city: 'Peshawar', status: AccountStatus.ACTIVE, daysAgoCreated: 20 },
    { name: 'Naseem Shah', email: 'naseem.shah@pitchup.pk', role: Role.BOWLER, skillLevel: SkillLevel.PROFESSIONAL, preferredFormat: PreferredFormat.T20, city: 'Peshawar', status: AccountStatus.ACTIVE, daysAgoCreated: 14 },
    { name: 'Arshad Iqbal', email: 'arshad.iqbal@pitchup.pk', role: Role.BOWLER, skillLevel: SkillLevel.INTERMEDIATE, preferredFormat: PreferredFormat.ODI, city: 'Peshawar', status: AccountStatus.ACTIVE, daysAgoCreated: 7 },
    { name: 'Mehran Mumtaz', email: 'mehran.mumtaz@pitchup.pk', role: Role.BOWLER, skillLevel: SkillLevel.INTERMEDIATE, preferredFormat: PreferredFormat.TEST, city: 'Peshawar', status: AccountStatus.ACTIVE, daysAgoCreated: 1 },
  ];

  console.log(`👤 Seeding ${usersData.length} users...`);
  const createdUsers: Record<string, string> = {};

  for (const u of usersData) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        name: u.name,
        role: u.role,
        skillLevel: u.skillLevel,
        preferredFormat: u.preferredFormat,
        city: u.city,
        status: u.status,
        emailVerified: true,
      },
      create: {
        name: u.name,
        email: u.email,
        password: hashedPassword,
        role: u.role,
        skillLevel: u.skillLevel,
        preferredFormat: u.preferredFormat,
        city: u.city,
        status: u.status,
        emailVerified: true, // dummy accounts: skip the email code
        createdAt: daysAgo(u.daysAgoCreated),
      },
    });
    createdUsers[u.email] = user.id;
  }

  // 3. Define 16 Grassroots Teams with captains
  const teamsData: Array<{
    name: string;
    captainEmail: string;
    city: string;
    homeGround: string;
    skillLevel: SkillLevel;
    preferredFormat: PreferredFormat;
    status: AccountStatus;
    daysAgoCreated: number;
  }> = [
    { name: 'Islamabad Strikers XI', captainEmail: 'babar.azam@pitchup.pk', city: 'Islamabad', homeGround: 'F-9 Park Cricket Ground', skillLevel: SkillLevel.PROFESSIONAL, preferredFormat: PreferredFormat.T20, status: AccountStatus.ACTIVE, daysAgoCreated: 26 },
    { name: 'Margalla Kings', captainEmail: 'shadab.khan@pitchup.pk', city: 'Islamabad', homeGround: 'Diamond Cricket Ground', skillLevel: SkillLevel.ADVANCED, preferredFormat: PreferredFormat.TAPE_BALL, status: AccountStatus.ACTIVE, daysAgoCreated: 23 },
    { name: 'Capital Challengers', captainEmail: 'faheem.ashraf@pitchup.pk', city: 'Islamabad', homeGround: 'Shalimar Cricket Ground', skillLevel: SkillLevel.INTERMEDIATE, preferredFormat: PreferredFormat.ODI, status: AccountStatus.ACTIVE, daysAgoCreated: 19 },
    { name: 'Rawalpindi Express Club', captainEmail: 'shoaib.akhtar@pitchup.pk', city: 'Rawalpindi', homeGround: 'Pindi Cricket Stadium Outer', skillLevel: SkillLevel.PROFESSIONAL, preferredFormat: PreferredFormat.T20, status: AccountStatus.ACTIVE, daysAgoCreated: 15 },
    { name: 'Chaklala Hawks', captainEmail: 'haider.ali@pitchup.pk', city: 'Rawalpindi', homeGround: 'Chaklala Scheme 3 Ground', skillLevel: SkillLevel.ADVANCED, preferredFormat: PreferredFormat.TAPE_BALL, status: AccountStatus.ACTIVE, daysAgoCreated: 10 },
    { name: 'Pindi Tape-Ball Stars', captainEmail: 'taimoor.mirza@pitchup.pk', city: 'Rawalpindi', homeGround: 'Commercial Market Ground', skillLevel: SkillLevel.PROFESSIONAL, preferredFormat: PreferredFormat.TAPE_BALL, status: AccountStatus.ACTIVE, daysAgoCreated: 6 },
    { name: 'Lahore Qalandars Academy', captainEmail: 'shaheen.afridi@pitchup.pk', city: 'Lahore', homeGround: 'Model Town Cricket Club', skillLevel: SkillLevel.PROFESSIONAL, preferredFormat: PreferredFormat.T20, status: AccountStatus.ACTIVE, daysAgoCreated: 5 },
    { name: 'Gaddafi Tigers', captainEmail: 'fakhar.zaman@pitchup.pk', city: 'Lahore', homeGround: 'LCCA Ground Lahore', skillLevel: SkillLevel.ADVANCED, preferredFormat: PreferredFormat.ODI, status: AccountStatus.ACTIVE, daysAgoCreated: 4 },
    { name: 'DHA Lahore Royals', captainEmail: 'abdullah.shafique@pitchup.pk', city: 'Lahore', homeGround: 'DHA Phase 5 Sports Complex', skillLevel: SkillLevel.ADVANCED, preferredFormat: PreferredFormat.T20, status: AccountStatus.ACTIVE, daysAgoCreated: 3 },
    { name: 'Karachi Coastal Kings', captainEmail: 'm.rizwan@pitchup.pk', city: 'Karachi', homeGround: 'Asghar Ali Shah Stadium', skillLevel: SkillLevel.PROFESSIONAL, preferredFormat: PreferredFormat.T20, status: AccountStatus.ACTIVE, daysAgoCreated: 3 },
    { name: 'Clifton Strikers', captainEmail: 'shan.masood@pitchup.pk', city: 'Karachi', homeGround: 'Moin Khan Academy', skillLevel: SkillLevel.ADVANCED, preferredFormat: PreferredFormat.TEST, status: AccountStatus.ACTIVE, daysAgoCreated: 2 },
    { name: 'Gulshan tape-ballers', captainEmail: 'saim.ayub@pitchup.pk', city: 'Karachi', homeGround: 'National Coaching Centre', skillLevel: SkillLevel.ADVANCED, preferredFormat: PreferredFormat.TAPE_BALL, status: AccountStatus.ACTIVE, daysAgoCreated: 2 },
    { name: 'Peshawar Zalmi Juniors', captainEmail: 'iftikhar.ahmed@pitchup.pk', city: 'Peshawar', homeGround: 'Arbab Niaz Stadium Outer', skillLevel: SkillLevel.PROFESSIONAL, preferredFormat: PreferredFormat.T20, status: AccountStatus.ACTIVE, daysAgoCreated: 1 },
    { name: 'Khyber Warriors', captainEmail: 'naseem.shah@pitchup.pk', city: 'Peshawar', homeGround: 'Hayatabad Sports Complex', skillLevel: SkillLevel.ADVANCED, preferredFormat: PreferredFormat.T20, status: AccountStatus.ACTIVE, daysAgoCreated: 1 },
    { name: 'Rawalpindi Dispute XI', captainEmail: 'naveed.bhatti@pitchup.pk', city: 'Rawalpindi', homeGround: 'Satellite Town Ground', skillLevel: SkillLevel.BEGINNER, preferredFormat: PreferredFormat.TAPE_BALL, status: AccountStatus.SUSPENDED, daysAgoCreated: 0 },
    { name: 'Suspended Night Kings', captainEmail: 'malik.j@pitchup.pk', city: 'Islamabad', homeGround: 'G-10 Community Ground', skillLevel: SkillLevel.INTERMEDIATE, preferredFormat: PreferredFormat.TAPE_BALL, status: AccountStatus.SUSPENDED, daysAgoCreated: 0 },
  ];

  console.log(`🛡️ Seeding ${teamsData.length} teams...`);
  const createdTeams: Record<string, string> = {};

  for (const t of teamsData) {
    const captainId = createdUsers[t.captainEmail];
    if (!captainId) continue;

    // Check if team already exists for this captain
    const existing = await prisma.team.findFirst({
      where: { name: t.name },
    });

    if (existing) {
      await prisma.team.update({
        where: { id: existing.id },
        data: {
          city: t.city,
          homeGround: t.homeGround,
          skillLevel: t.skillLevel,
          preferredFormat: t.preferredFormat,
          status: t.status,
          createdAt: daysAgo(t.daysAgoCreated),
        },
      });
      createdTeams[t.name] = existing.id;
    } else {
      const team = await prisma.team.create({
        data: {
          name: t.name,
          captainId,
          city: t.city,
          homeGround: t.homeGround,
          skillLevel: t.skillLevel,
          preferredFormat: t.preferredFormat,
          status: t.status,
          createdAt: daysAgo(t.daysAgoCreated),
        },
      });
      createdTeams[t.name] = team.id;
    }
  }

  console.log('🧹 Clearing old matches and requests for fresh idempotent seed...');
  await prisma.match.deleteMany({});
  await prisma.challenge.deleteMany({});
  await prisma.matchRequest.deleteMany({});

  // 4. Define 24 Match Requests
  const requestsData: Array<{
    teamName: string;
    ground: string;
    city: string;
    format: PreferredFormat;
    skillLevel: SkillLevel;
    daysOffset: number; // negative = past, positive = future
    status: Status;
    createdDaysAgo: number;
  }> = [
    // Past completed / closed requests
    { teamName: 'Islamabad Strikers XI', ground: 'F-9 Park Cricket Ground', city: 'Islamabad', format: PreferredFormat.T20, skillLevel: SkillLevel.PROFESSIONAL, daysOffset: -20, status: Status.CLOSED, createdDaysAgo: 22 },
    { teamName: 'Rawalpindi Express Club', ground: 'Pindi Cricket Stadium Outer', city: 'Rawalpindi', format: PreferredFormat.T20, skillLevel: SkillLevel.PROFESSIONAL, daysOffset: -18, status: Status.CLOSED, createdDaysAgo: 20 },
    { teamName: 'Lahore Qalandars Academy', ground: 'Model Town Cricket Club', city: 'Lahore', format: PreferredFormat.T20, skillLevel: SkillLevel.PROFESSIONAL, daysOffset: -15, status: Status.CLOSED, createdDaysAgo: 18 },
    { teamName: 'Karachi Coastal Kings', ground: 'Asghar Ali Shah Stadium', city: 'Karachi', format: PreferredFormat.T20, skillLevel: SkillLevel.PROFESSIONAL, daysOffset: -14, status: Status.CLOSED, createdDaysAgo: 16 },
    { teamName: 'Margalla Kings', ground: 'Diamond Cricket Ground', city: 'Islamabad', format: PreferredFormat.TAPE_BALL, skillLevel: SkillLevel.ADVANCED, daysOffset: -12, status: Status.CLOSED, createdDaysAgo: 15 },
    { teamName: 'Chaklala Hawks', ground: 'Chaklala Scheme 3 Ground', city: 'Rawalpindi', format: PreferredFormat.TAPE_BALL, skillLevel: SkillLevel.ADVANCED, daysOffset: -10, status: Status.CLOSED, createdDaysAgo: 13 },
    { teamName: 'Gaddafi Tigers', ground: 'LCCA Ground Lahore', city: 'Lahore', format: PreferredFormat.ODI, skillLevel: SkillLevel.ADVANCED, daysOffset: -8, status: Status.CLOSED, createdDaysAgo: 11 },
    { teamName: 'Peshawar Zalmi Juniors', ground: 'Arbab Niaz Stadium Outer', city: 'Peshawar', format: PreferredFormat.T20, skillLevel: SkillLevel.PROFESSIONAL, daysOffset: -6, status: Status.CLOSED, createdDaysAgo: 9 },
    { teamName: 'Capital Challengers', ground: 'Shalimar Cricket Ground', city: 'Islamabad', format: PreferredFormat.ODI, skillLevel: SkillLevel.INTERMEDIATE, daysOffset: -5, status: Status.CLOSED, createdDaysAgo: 8 },
    { teamName: 'Pindi Tape-Ball Stars', ground: 'Commercial Market Ground', city: 'Rawalpindi', format: PreferredFormat.TAPE_BALL, skillLevel: SkillLevel.PROFESSIONAL, daysOffset: -4, status: Status.CLOSED, createdDaysAgo: 7 },
    { teamName: 'DHA Lahore Royals', ground: 'DHA Phase 5 Sports Complex', city: 'Lahore', format: PreferredFormat.T20, skillLevel: SkillLevel.ADVANCED, daysOffset: -3, status: Status.CLOSED, createdDaysAgo: 6 },
    { teamName: 'Clifton Strikers', ground: 'Moin Khan Academy', city: 'Karachi', format: PreferredFormat.TEST, skillLevel: SkillLevel.ADVANCED, daysOffset: -2, status: Status.CLOSED, createdDaysAgo: 5 },
    { teamName: 'Gulshan tape-ballers', ground: 'National Coaching Centre', city: 'Karachi', format: PreferredFormat.TAPE_BALL, skillLevel: SkillLevel.ADVANCED, daysOffset: -1, status: Status.CLOSED, createdDaysAgo: 4 },
    { teamName: 'Khyber Warriors', ground: 'Hayatabad Sports Complex', city: 'Peshawar', format: PreferredFormat.T20, skillLevel: SkillLevel.ADVANCED, daysOffset: 0, status: Status.CLOSED, createdDaysAgo: 3 },
    { teamName: 'Islamabad Strikers XI', ground: 'F-9 Park Cricket Ground', city: 'Islamabad', format: PreferredFormat.T20, skillLevel: SkillLevel.PROFESSIONAL, daysOffset: 1, status: Status.CLOSED, createdDaysAgo: 2 },
    { teamName: 'Rawalpindi Express Club', ground: 'Pindi Cricket Stadium Outer', city: 'Rawalpindi', format: PreferredFormat.TAPE_BALL, skillLevel: SkillLevel.PROFESSIONAL, daysOffset: 2, status: Status.CLOSED, createdDaysAgo: 2 },

    // Active OPEN requests (currently waiting on board)
    { teamName: 'Margalla Kings', ground: 'F-9 Park Ground Islamabad', city: 'Islamabad', format: PreferredFormat.TAPE_BALL, skillLevel: SkillLevel.ADVANCED, daysOffset: 3, status: Status.OPEN, createdDaysAgo: 2 },
    { teamName: 'Lahore Qalandars Academy', ground: 'LCCA Ground Lahore', city: 'Lahore', format: PreferredFormat.T20, skillLevel: SkillLevel.PROFESSIONAL, daysOffset: 4, status: Status.OPEN, createdDaysAgo: 2 },
    { teamName: 'Chaklala Hawks', ground: 'Rawalpindi Club Ground', city: 'Rawalpindi', format: PreferredFormat.TAPE_BALL, skillLevel: SkillLevel.ADVANCED, daysOffset: 5, status: Status.OPEN, createdDaysAgo: 1 },
    { teamName: 'Karachi Coastal Kings', ground: 'National Stadium Outer Pitch', city: 'Karachi', format: PreferredFormat.T20, skillLevel: SkillLevel.PROFESSIONAL, daysOffset: 5, status: Status.OPEN, createdDaysAgo: 1 },
    { teamName: 'Capital Challengers', ground: 'Diamond Ground Islamabad', city: 'Islamabad', format: PreferredFormat.ODI, skillLevel: SkillLevel.INTERMEDIATE, daysOffset: 6, status: Status.OPEN, createdDaysAgo: 1 },
    { teamName: 'Peshawar Zalmi Juniors', ground: 'Hayatabad Cricket Stadium', city: 'Peshawar', format: PreferredFormat.T20, skillLevel: SkillLevel.ADVANCED, daysOffset: 7, status: Status.OPEN, createdDaysAgo: 0 },
    { teamName: 'DHA Lahore Royals', ground: 'Model Town Park Ground', city: 'Lahore', format: PreferredFormat.T20, skillLevel: SkillLevel.ADVANCED, daysOffset: 8, status: Status.OPEN, createdDaysAgo: 0 },
    { teamName: 'Pindi Tape-Ball Stars', ground: 'Ayub Park Ground', city: 'Rawalpindi', format: PreferredFormat.TAPE_BALL, skillLevel: SkillLevel.PROFESSIONAL, daysOffset: 9, status: Status.OPEN, createdDaysAgo: 0 },
  ];

  console.log(`📋 Seeding ${requestsData.length} match requests...`);
  const createdRequests: string[] = [];

  for (const r of requestsData) {
    const teamId = createdTeams[r.teamName];
    if (!teamId) continue;

    const matchDateTime = r.daysOffset >= 0 ? daysAhead(r.daysOffset) : daysAgo(Math.abs(r.daysOffset));

    const req = await prisma.matchRequest.create({
      data: {
        teamId,
        ground: r.ground,
        city: r.city,
        preferredFormat: r.format,
        skillLevel: r.skillLevel,
        status: r.status,
        matchDateTime,
        createdAt: daysAgo(r.createdDaysAgo),
      },
    });
    createdRequests.push(req.id);
  }

  // 5. Define 20 Challenges & 14 Matches
  const challengesAndMatches = [
    // Completed Match 1
    { reqIdx: 0, challenger: 'Rawalpindi Express Club', status: ChallengeStatus.ACCEPTED, matchStatus: MatchStatus.COMPLETED, offset: -20, format: PreferredFormat.T20 },
    // Completed Match 2
    { reqIdx: 1, challenger: 'Islamabad Strikers XI', status: ChallengeStatus.ACCEPTED, matchStatus: MatchStatus.COMPLETED, offset: -18, format: PreferredFormat.T20 },
    // Completed Match 3
    { reqIdx: 2, challenger: 'Gaddafi Tigers', status: ChallengeStatus.ACCEPTED, matchStatus: MatchStatus.COMPLETED, offset: -15, format: PreferredFormat.T20 },
    // Completed Match 4
    { reqIdx: 3, challenger: 'Clifton Strikers', status: ChallengeStatus.ACCEPTED, matchStatus: MatchStatus.COMPLETED, offset: -14, format: PreferredFormat.T20 },
    // Completed Match 5
    { reqIdx: 4, challenger: 'Chaklala Hawks', status: ChallengeStatus.ACCEPTED, matchStatus: MatchStatus.COMPLETED, offset: -12, format: PreferredFormat.TAPE_BALL },
    // Completed Match 6
    { reqIdx: 5, challenger: 'Pindi Tape-Ball Stars', status: ChallengeStatus.ACCEPTED, matchStatus: MatchStatus.COMPLETED, offset: -10, format: PreferredFormat.TAPE_BALL },
    // Completed Match 7
    { reqIdx: 6, challenger: 'DHA Lahore Royals', status: ChallengeStatus.ACCEPTED, matchStatus: MatchStatus.COMPLETED, offset: -8, format: PreferredFormat.ODI },
    // Completed Match 8
    { reqIdx: 7, challenger: 'Khyber Warriors', status: ChallengeStatus.ACCEPTED, matchStatus: MatchStatus.COMPLETED, offset: -6, format: PreferredFormat.T20 },

    // Cancelled Match 1
    { reqIdx: 8, challenger: 'Margalla Kings', status: ChallengeStatus.ACCEPTED, matchStatus: MatchStatus.CANCELLED, offset: -5, format: PreferredFormat.ODI },
    // Cancelled Match 2
    { reqIdx: 9, challenger: 'Chaklala Hawks', status: ChallengeStatus.ACCEPTED, matchStatus: MatchStatus.CANCELLED, offset: -4, format: PreferredFormat.TAPE_BALL },

    // In Progress Match (Today)
    { reqIdx: 13, challenger: 'Peshawar Zalmi Juniors', status: ChallengeStatus.ACCEPTED, matchStatus: MatchStatus.IN_PROGRESS, offset: 0, format: PreferredFormat.T20 },

    // Upcoming Confirmed Match 1
    { reqIdx: 10, challenger: 'Lahore Qalandars Academy', status: ChallengeStatus.ACCEPTED, matchStatus: MatchStatus.CONFIRMED, offset: 2, format: PreferredFormat.T20 },
    // Upcoming Confirmed Match 2
    { reqIdx: 14, challenger: 'Rawalpindi Express Club', status: ChallengeStatus.ACCEPTED, matchStatus: MatchStatus.CONFIRMED, offset: 3, format: PreferredFormat.T20 },
    // Upcoming Confirmed Match 3
    { reqIdx: 15, challenger: 'Margalla Kings', status: ChallengeStatus.ACCEPTED, matchStatus: MatchStatus.CONFIRMED, offset: 4, format: PreferredFormat.TAPE_BALL },

    // Extra pending/rejected challenges for open requests
    { reqIdx: 16, challenger: 'Capital Challengers', status: ChallengeStatus.PENDING, matchStatus: null, offset: 3, format: PreferredFormat.TAPE_BALL },
    { reqIdx: 16, challenger: 'Pindi Tape-Ball Stars', status: ChallengeStatus.PENDING, matchStatus: null, offset: 3, format: PreferredFormat.TAPE_BALL },
    { reqIdx: 17, challenger: 'DHA Lahore Royals', status: ChallengeStatus.PENDING, matchStatus: null, offset: 4, format: PreferredFormat.T20 },
    { reqIdx: 18, challenger: 'Islamabad Strikers XI', status: ChallengeStatus.PENDING, matchStatus: null, offset: 5, format: PreferredFormat.TAPE_BALL },
    { reqIdx: 19, challenger: 'Gulshan tape-ballers', status: ChallengeStatus.REJECTED, matchStatus: null, offset: 5, format: PreferredFormat.T20 },
    { reqIdx: 20, challenger: 'Margalla Kings', status: ChallengeStatus.REJECTED, matchStatus: null, offset: 6, format: PreferredFormat.ODI },
  ];

  console.log(`🏏 Seeding ${challengesAndMatches.length} challenges & matches...`);

  for (const cm of challengesAndMatches) {
    const matchRequestId = createdRequests[cm.reqIdx];
    const challengingTeamId = createdTeams[cm.challenger];
    if (!matchRequestId || !challengingTeamId) continue;

    const challenge = await prisma.challenge.create({
      data: {
        matchRequestId,
        challengingTeamId,
        status: cm.status,
        createdAt: daysAgo(Math.max(1, Math.abs(cm.offset) + 2)),
      },
    });

    if (cm.matchStatus) {
      const matchDateTime = cm.offset >= 0 ? daysAhead(cm.offset) : daysAgo(Math.abs(cm.offset));
      const req = await prisma.matchRequest.findUnique({ where: { id: matchRequestId } });

      await prisma.match.create({
        data: {
          matchRequestId,
          challengeId: challenge.id,
          ground: req?.ground || 'Local Ground',
          format: cm.format,
          status: cm.matchStatus,
          matchDateTime,
          createdAt: daysAgo(Math.max(1, Math.abs(cm.offset) + 1)),
        },
      });
    }
  }

  // Summary counts
  const totalUsers = await prisma.user.count();
  const totalTeams = await prisma.team.count();
  const totalRequests = await prisma.matchRequest.count();
  const totalMatches = await prisma.match.count();

  console.log('\n========================================');
  console.log('🎉 PitchUp Database Seeding Complete!');
  console.log(`👥 Total Users:          ${totalUsers}`);
  console.log(`🛡️ Total Teams:          ${totalTeams}`);
  console.log(`📋 Total Match Requests: ${totalRequests}`);
  console.log(`🏏 Total Matches:        ${totalMatches}`);
  console.log('========================================\n');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
