# PitchUp Admin Panel — Phase 2: Backend Foundation

Branch: `feature/admin-panel`  ·  Scope: database fields, admin security, suspension rules.
No admin website yet (that starts in Phase 3).

---------------------------------------------------------------------------
## 1. What changed, in plain English

| Area | Change | Why |
|---|---|---|
| Database | `User.isAdmin` (default `false`), `User.status` and `Team.status` (`ACTIVE` / `SUSPENDED`, default `ACTIVE`) | There was no admin concept and no way to suspend. Defaults mean every existing row stays valid. |
| Migration | `prisma/migrations/20261010170000_add_admin_and_account_status` | Adds the new enum and 3 columns. Only ADDS; no data is changed or deleted. |
| Login check | `JwtStrategy.validate()` now loads the user from the DB on every request and rejects suspended/deleted users (401) | Before, a token stayed valid for 1 day no matter what. Without this, suspension would not really block anyone. |
| Login | `AuthService.login()` returns 403 "account suspended" for suspended users (after the password is verified) | Blocks new logins. |
| Admin guard | `AdminGuard` (403 if not `isAdmin`), used with `JwtAuthGuard` | Backend-enforced admin access. |
| Admin module | `GET /admin/me` (admin only) | Lets the admin website confirm "am I an admin?" after login. |
| Suspension rules | Team/match-request/challenge/match services refuse suspended teams (details in section 4) | Suspended teams cannot keep using the app. |
| Admin creation | `npm run admin:create` command-line tool | The ONLY way to get an admin. No public admin signup. |
| CORS | `main.ts` allows only origins in `CORS_ORIGINS` (default `http://localhost:5173`) | The admin website runs on a different address than the API. |
| Jest config | `moduleNameMapper` in `package.json` | Fixes the `.js` import problem that broke test suites (section 6). |

## 2. Files

**Modified (10):** `package.json`, `prisma/schema.prisma`, `src/app.module.ts`, `src/main.ts`,
`src/auth/auth.service.ts`, `src/auth/strategies/jwt.strategy.ts`, `src/team/team.service.ts`,
`src/match-request/match-request.service.ts`, `src/challenge/challenge.service.ts`, `src/match/match.service.ts`

**New:** `.env.example`, `prisma/migrations/20261010170000_add_admin_and_account_status/migration.sql`,
`scripts/create-admin.ts`, `src/admin/{admin.module,admin.controller,admin.service,admin-provisioning}.ts`,
`src/auth/guards/admin.guard.ts`, `src/auth/types/authenticated-user.ts`, and 6 test files
(`*.spec.ts`: admin.http, admin-provisioning, admin.guard, jwt.strategy, auth.service.suspension, suspension).

Teammates' uncommitted work was preserved: the `findMine()` method in
`match-request.service.ts` is untouched (my edits are two small separate hunks), and
`pitchup-frontend/src/config.ts` was not modified.

## 3. How to apply (choose ONE)

**Option A — patch (recommended; cannot overwrite anything unrelated).** From the repo root (the folder containing `pitchup-backend`):

    git checkout -b feature/admin-panel
    git apply --check docs/admin-panel/phase2-backend.patch    # dry run: must print nothing
    git apply docs/admin-panel/phase2-backend.patch

(Copy `phase2-backend.patch` there first, or give its full path.) If `--check` reports a conflict,
a teammate changed the same lines; stop and tell me which file.

**Option B — overlay.** Unzip into the repo root and accept overwrites. WARNING: this replaces the
10 modified files with my versions, so do it only if those files have no newer changes of yours.

## 4. Suspension rules (what is enforced, where)

| Situation | Result |
|---|---|
| Suspended user logs in with correct password | 403 "This account has been suspended…" |
| Suspended user logs in with WRONG password | 401 "Invalid credentials" (does not reveal suspension) |
| Suspended user uses an old, still-valid token on ANY protected route | 401 |
| Captain of suspended team edits the team (`PATCH /team/:id`) | 403 |
| Suspended team posts a match request | 403 |
| Match board (`GET /match-request`) | Requests of suspended teams are hidden |
| Suspended team challenges, or someone challenges a suspended team's request | 403 |
| Accepting a challenge when either team is suspended | 403, no match is created |
| Changing match status when your own team is suspended | 403 |
| Active team, other team suspended | May **cancel** the match only; other changes 403 |

Not blocked on purpose: rejecting a challenge, reading your own team/matches.
Existing rules and error messages for active users are unchanged.

## 5. Run it on YOUR machine

Run everything from `pitchup-backend/` unless stated. **Back up first** (use your own connection details):

    pg_dump -U <your_user> -d <your_db> -F c -f pitchup-before-phase2.dump

1. Install and set env (only if needed):

       npm install
       copy .env.example .env      (Windows)   |   cp .env.example .env   (Mac/Linux)
       # then edit .env: your DATABASE_URL and JWT_SECRET. Do NOT commit .env.
       # If you already have a .env, just add CORS_ORIGINS=http://localhost:5173 (optional)

2. Apply the migration. Use **deploy** (it only applies pending migrations and never resets data):

       npx prisma migrate deploy
       npx prisma migrate status         # expect: "Database schema is up to date!"
       npx prisma generate

   > The migration SQL was written by hand because my environment cannot run Prisma's migration engine.
   > If you instead run `npx prisma migrate dev` and it offers to create a NEW migration or to RESET the
   > database: answer **No** and send me the message.

3. Create the first administrator (password is typed in a hidden prompt, never on the command line):

       npm run admin:create -- --email admin@yourdomain.com --name "Your Name"

   Password must be at least 12 characters. If the email already belongs to a normal user, that user is
   promoted and their password is NOT changed. For automation you may set `ADMIN_PASSWORD` in the environment.
   (This command compiles the project first, so it takes a few seconds.)

4. Start the API: `npm run start:dev`

## 6. Tests

### 6a. Tests I actually ran (in my sandbox, mocked database — no PostgreSQL)

| Check | Result |
|---|---|
| `npx nest build` | Passed |
| `npx prisma validate` | "schema is valid" (used a placeholder engine path because the sandbox blocks Prisma's download) |
| `npx prisma generate` | Passed, new fields present in client |
| ESLint on my 9 source files | 0 problems |
| New automated tests | **45 tests, 6 suites, all pass** |
| Mutation check | Removing `AdminGuard`, and removing the password-hiding `select`, each made exactly one test fail; code restored |
| CLI `--help`, missing email, missing `DATABASE_URL` | Behaved correctly |
| Whole suite `npx jest` | **47 passed, 10 failed** — see 6c |

The new tests cover: guard allow/deny; JWT strategy (active / suspended / missing user / no password selected);
login rules; **HTTP tests through the real JWT + Passport pipeline** (no token 401, forged token 401, expired 401,
non-admin 403, suspended admin 401, unknown user 401, admin 200 with no password in the response);
admin provisioning (validation, bcrypt hash stored, promote keeps password, already-admin, suspended refused);
and every suspension rule in section 4.

### 6b. NOT run by me — you must run these (need a real PostgreSQL)

| # | Test | Command / action | Expected |
|---|---|---|---|
| L1 | Migration applied | `npx prisma migrate status` | up to date, 8 migrations |
| L2 | Existing data intact | `npx prisma studio` → User/Team tables | old rows have `status = ACTIVE`, `isAdmin = false` |
| L3 | Whole suite | `npm test` | new suites pass; 10 old stubs fail (6c) |
| L4 | CLI creates admin | `npm run admin:create -- --email … --name …` | "Created a new administrator" |
| L5 | CLI refuses weak password | type 5 characters | "at least 12 characters", nothing created |
| L6 | CLI promotes existing user | run with an existing normal user's email | "Promoted existing user…", password unchanged (they can still log in with it) |
| L7 | Login | POST `/auth/login` as normal user and as admin | both 200 with `access_token` |
| L8 | Admin endpoint, no token | `GET /admin/me` | 401 |
| L9 | Admin endpoint, normal user token | same, with that token | 403 |
| L10 | Admin endpoint, admin token | same, with admin token | 200, JSON has NO `password` |
| L11 | Suspend a user (Prisma Studio or SQL `UPDATE "User" SET status='SUSPENDED' WHERE email='…'`) | login again | 403 "suspended" |
| L12 | Old token of that user | any protected route, e.g. `GET /team/mine` | 401 |
| L13 | Reactivate (`status='ACTIVE'`) | login | works again |
| L14 | Suspend a team (`UPDATE "Team" SET status='SUSPENDED' WHERE id='…'`) | its captain: `PATCH /team/:id`, `POST /match-request/:teamId` | both 403 |
| L15 | Board hides it | `GET /match-request` | that team's requests are absent |
| L16 | Challenge involving it | `POST /challenge/:requestId/:teamId` | 403 |
| L17 | CORS allowed origin | `curl -i -X OPTIONS http://localhost:3000/admin/me -H "Origin: http://localhost:5173" -H "Access-Control-Request-Method: GET" -H "Access-Control-Request-Headers: authorization"` | response has `Access-Control-Allow-Origin: http://localhost:5173` |
| L18 | CORS other origin | same with `Origin: http://evil.example` | NO `Access-Control-Allow-Origin` header |
| L19 | **Mobile regression** | Use the Expo app: sign up, log in, create team, post request, challenge, accept, start/complete a match | everything works as before |

Example calls (Git Bash/Mac/Linux; on Windows PowerShell use `curl.exe` and escape quotes, or use Postman):

    curl -s -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" \
      -d '{"email":"admin@yourdomain.com","password":"YOUR_PASSWORD"}'
    curl -i http://localhost:3000/admin/me -H "Authorization: Bearer PASTE_TOKEN_HERE"

### 6c. Why 10 existing test suites fail (not caused by this work, not fixed by me)

1. **Before my changes:** 11 of 12 suites failed with `Cannot find module '../../generated/prisma/client.js'`.
   Prisma 7 generates `.ts` files that import each other with `.js` endings; Jest could not map them back.
   I fixed this one cause with a `moduleNameMapper` line in `package.json` (shared file — please review).
2. **Now:** 10 suites still fail, for a second, older reason. They are the auto-generated "should be defined"
   stubs (`team.service.spec.ts`, `auth.controller.spec.ts`, …). They create the class under test but never
   provide a mock `PrismaService` or the service it depends on, so NestJS says
   *"Nest can't resolve dependencies of TeamService (?)"*. I did **not** edit these teammate files.
   Fixing them means adding mocked providers to each; I can do that on request.

So the project is **not** "fully tested". The new admin/auth/suspension code is tested; the older modules'
logic is only covered by the 19 suspension tests I wrote and by manual testing.

## 7. Known limitations and notes

- **No way to suspend from a UI yet.** The suspend/reactivate buttons arrive in Phase 6; until then use Prisma Studio/SQL for tests L11–L16.
- **One extra DB query per authenticated request** (to check status). Fine for this scale.
- **New fields appear in some API responses** (e.g. signup/team JSON now includes `status`, `isAdmin`). Additive, harmless to the current mobile code as far as I can tell, but I have not run the mobile app.
- **Mobile suspended-user UX is unverified.** The backend returns clear messages; I did not check that every mobile screen displays them.
- **Admin tokens last 1 day** (existing setting). The role is read from the DB each request, so revoking admin takes effect immediately.
- **Passwords:** admin passwords are bcrypt-hashed (cost 12). The CLI never accepts a password as an argument.
- **Revoking admin / suspending an admin** has no tool yet (Phase 6 will refuse suspending admins). Manual SQL for now.
- The `.env` inside the ZIP you uploaded contains real values; keep it out of shared archives and rotate `JWT_SECRET` if it was shared.

## 8. Rollback (if you must undo)

    ALTER TABLE "User" DROP COLUMN "isAdmin", DROP COLUMN "status";
    ALTER TABLE "Team" DROP COLUMN "status";
    DROP TYPE "AccountStatus";
    DELETE FROM "_prisma_migrations" WHERE migration_name = '20261010170000_add_admin_and_account_status';

Then revert the code with `git checkout -- .` on the branch (or `git apply -R` with the patch).
