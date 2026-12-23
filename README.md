# PitchUp

PitchUp is a mobile app for local cricket teams. Captains find opponents, schedule matches and score them ball by ball, and the app turns those scores into scorecards and career statistics.

## Features

| Area | What it does |
|---|---|
| **Accounts** | Sign-up with email verification codes, password reset, player profiles with photos |
| **Teams** | Create a team, manage the squad, set city, skill level and preferred format |
| **Finding a match** | Post a match request, browse open ones, send and answer challenges |
| **Recommendations** | Ranks open requests by city, skill level, format, date and how active the host is, and shows the reasons |
| **Scheduling** | Match confirmation between captains, status tracking and match history |
| **Live scoring** | Ball-by-ball scoring with extras, wickets, strike rotation and undo |
| **Statistics** | Batting, bowling and team records calculated from scored matches |
| **Scorecards** | Match summary, top performers and player of the match |
| **Notifications** | In-app list and unread badge for challenges and match updates |
| **Admin panel** | Dashboard, analytics, and moderation of users, teams, requests and matches |

## How it fits together

```mermaid
flowchart LR
    App["Mobile app<br/>Expo + React Native"] -->|REST + JWT| API["API<br/>NestJS"]
    Admin["Admin panel<br/>React + Vite"] -->|REST + JWT| API
    API -->|Prisma| DB[(PostgreSQL)]
    API -->|Verification codes| Mail["Gmail"]
```


| Folder | Contents | Main tools |
|---|---|---|
| [`pitchup-frontend`](pitchup-frontend) | Mobile app | Expo 57, React Native, Expo Router, TypeScript |
| [`pitchup-backend`](pitchup-backend) | REST API and [database schema](pitchup-backend/prisma/schema.prisma) | NestJS 11, Prisma 7, PostgreSQL, Jest |
| [`pitchup-admin`](pitchup-admin) | Web admin panel | React 19, Vite, React Router, Vitest |

## Getting started

You need:

- Node.js 24 (or 22.13+)
- PostgreSQL, running locally
- A phone with Expo Go that supports Expo SDK 57, or an Android emulator / iOS simulator

Clone the repo, then use a separate terminal for each part.

```bash
git clone https://github.com/talha-shabbir/PitchUp.git
cd PitchUp
```

### 1. Backend

```bash
cd pitchup-backend
npm install
cp .env.example .env
```

Edit `.env`:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Your PostgreSQL connection string |
| `JWT_SECRET` | A long random string; `.env.example` has a command to generate one |
| `MAIL_USER`, `MAIL_PASS` | A Gmail address and app password. **Set both to `""` for local development**, and codes are printed in the backend terminal instead of emailed |
| `ADMIN_PASSWORD` | At least 12 characters. Needed only if you load the sample data below |
| `PORT`, `CORS_ORIGINS`, `UPLOADS_DIR` | Optional; the defaults work locally. Profile pictures are saved in `pitchup-backend/uploads` |

Create the tables and start the API on `http://localhost:3000`:

```bash
npx prisma migrate deploy
npx prisma generate
npm run start:dev
```

**Sample data (optional):** this adds an admin (`admin@pitchup.pk`), players, teams and matches.

```bash
npm run db:seed
```

> **Warning:** seeding deletes all existing matches, challenges and match requests, and its player accounts share a password that is visible in the source. Use it only on a local database.

### 2. Mobile app

```bash
cd pitchup-frontend
npm install
npx expo start
```

Scan the QR code with your phone, or press `a` for Android or `i` for iOS. The phone and computer must be on the same Wi-Fi. The app finds the API on your computer automatically.

Use a phone or emulator: login does not work in the web build, because tokens are kept in the device's secure storage.

### 3. Admin panel

```bash
cd pitchup-admin
npm install
npm run dev
```

Open `http://localhost:5173`. If the API is not at `http://localhost:3000`, set `VITE_API_BASE_URL` in `pitchup-admin/.env.local`.

There is no public admin sign-up. Use the seeded admin, or create one from `pitchup-backend`:

```bash
npm run admin:create -- --email you@example.com --name "Your Name"
```

## Tests

```bash
cd pitchup-backend && npm test
```

```bash
cd pitchup-admin && npm test
```

The mobile app has no automated tests yet; `npm run lint` checks its code.

