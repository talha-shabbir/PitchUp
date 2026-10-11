# PitchUp Admin Panel — Final Module Documentation & Execution Guide

**Module**: 6.10 Admin Panel  
**Deliverable Type**: Full Stack (React + Vite Web Application & NestJS API Extensions)  
**Branch**: `feature/admin-panel`  
**Authors**: Final Year Project (FYP) Team, Air University Islamabad  

---

## 1. Module Overview & Purpose

The PitchUp mobile app serves ordinary players and team captains. The **Admin Panel** is a separate, web-based administrative dashboard for authorized administrators to oversee, monitor, and moderate the platform without accessing the database directly.

### Architecture & Technology Stack
- **Frontend** (`pitchup-admin/`): React 19, TypeScript, Vite, React Router DOM v7, Pure CSS & CSS Modules.
- **Backend** (`pitchup-backend/`): Existing NestJS 11 backend, Prisma 7 ORM, PostgreSQL database, JWT authentication with `AdminGuard` authorization.
- **Security**: No public admin registration. Administrator accounts can only be provisioned via the secure CLI tool (`npm run admin:create`). Real-time database account status verification rejects suspended users and teams across all endpoints.

```mermaid
flowchart TD
    subgraph Admin_Frontend ["pitchup-admin (Vite :5173)"]
        UI[Admin Web Application]
        AuthCtx[Auth Context & Token Storage]
        Layout[AdminLayout with Persistent Sidebar]
        Pages[Dashboard / Users / Teams / Requests / Matches / Analytics]
    end

    subgraph Backend_API ["pitchup-backend (NestJS :3000)"]
        Guard[JwtAuthGuard + AdminGuard]
        AdminCtrl[AdminController]
        AdminSvc[AdminService]
        Prisma[Prisma Client]
    end

    subgraph Database ["PostgreSQL"]
        DB[(Tables: User, Team, MatchRequest, Challenge, Match)]
    end

    UI -->|HTTP + Bearer JWT| Guard
    Guard --> AdminCtrl
    AdminCtrl --> AdminSvc
    AdminSvc --> Prisma
    Prisma --> DB
```

---

## 2. Implemented Features Breakdown

### 2.1 Admin Authentication & Security (Assignment §4.1 & §4.8)
- **Login Page** (`/login`): Clean authentication form with validation, error banners, and explicit warning that administrator accounts are invite/CLI-only.
- **Two-Step Admin Verification**:
  1. Authenticates against `/auth/login` to obtain JWT.
  2. Immediately verifies admin privileges via `GET /admin/me`. If `isAdmin` is not `true`, the token is discarded and access is forbidden (403).
- **Session Lifecycle**: Global 401 interception ends invalid/expired sessions and returns the user to the login page.
- **No Public Signup**: Admin creation is restricted to database-level CLI execution.

### 2.2 Central Dashboard (Assignment §4.2)
- **4 Key Performance Metrics**: Total Users, Total Teams, Total Match Requests, and Completed Matches.
- **7-Day Activity Velocity**: Dynamic bar chart showing daily registrations and request volume over the past 7 days.
- **Real-Time Activity Timeline**: Feed of the last 8 chronological platform events across user registrations, team creations, match requests, and match status updates.

### 2.3 User Management (Assignment §4.3)
- **Search & Filtering**: Search by user name or email; filter by `AccountStatus` (`ACTIVE` / `SUSPENDED`) and cricket playing role (`BATSMAN`, `BOWLER`, `ALL_ROUNDER`, `WICKET_KEEPER`).
- **User Detail Inspection Drawer**: Sliding side panel showing personal details, cricket profile, and all teams captained.
- **Account Suspension & Reactivation**:
  - Modal confirmation dialog with warning about immediate token revocation.
  - Backend enforcement: Suspended users receive 403 on login and 401 on active tokens.
  - **Self-Protection Guard**: Backend blocks administrators from suspending their own account or fellow administrator accounts.

### 2.4 Team Management (Assignment §4.4)
- **Search & Filtering**: Search by team name, captain, or city; filter by status and preferred format (`T20`, `ODI`, `TAPE_BALL`, `TEST`).
- **Team Detail Inspection Drawer**: Displays captain contact details, home ground, skill level, and recent match requests posted.
- **Team Suspension & Restoration**:
  - Suspended teams are automatically hidden from the public mobile match board (`GET /match-request`).
  - Suspended teams are forbidden from creating requests, issuing challenges, or accepting matches.

### 2.5 Match Request Moderation (Assignment §4.5)
- **Browsing & Filter Board**: View open and archived match requests across all grounds and teams.
- **Moderation Action**: "Close Request" button with confirmation modal allows administrators to close/archive invalid, spam, or abusive requests.

### 2.6 Match Management (Assignment §4.6)
- **Status Lifecycle Filter**: Filter fixtures by status (`CONFIRMED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`).
- **Match Detail Drawer**: View full fixture information, participating teams, ground, scheduled time, and both team captains.
- **Administrative Match Cancellation**: Safe cancellation action with reason validation. Protects completed matches from retrospective cancellation.

### 2.7 Platform Analytics (Assignment §4.7)
- **Platform Overview**: Complete summary cards including confirmed fixtures and cancellation rate.
- **30-Day Registration Velocity Chart**: Visual time-series chart of new user and team registrations over the past month.
- **Format Distribution**: Percentage progress breakdown across cricket formats.
- **Top Participating Cities**: Leaderboard of most active cities by team presence.

---

## 3. Setup and Execution Instructions

### Prerequisites
- Node.js 20+ (LTS recommended)
- PostgreSQL database instance
- npm

### 3.1 Backend Setup (`pitchup-backend`)

1. Open a terminal in `pitchup-backend/`:
   ```bash
   cd pitchup-backend
   npm install
   ```

2. Configure environment variables in `.env`:
   ```env
   DATABASE_URL="postgresql://<user>:<password>@localhost:5432/pitchup"
   JWT_SECRET="your_secure_random_jwt_secret_here"
   PORT=3000
   CORS_ORIGINS="http://localhost:5173"
   ```

3. Apply database migrations:
   ```bash
   npx prisma migrate deploy
   npx prisma generate
   ```

4. **Create your first Administrator Account**:
   ```bash
   npm run admin:create -- --email admin@pitchup.pk --name "System Administrator"
   ```
   *You will be prompted to type a secure password (minimum 12 characters). If the email already exists as a normal user, they are promoted without changing their password.*

5. Start the backend development server:
   ```bash
   npm run start:dev
   ```
   *The API will be running at `http://localhost:3000`.*

---

### 3.2 Admin Panel Frontend Setup (`pitchup-admin`)

1. Open a terminal in `pitchup-admin/`:
   ```bash
   cd pitchup-admin
   npm install
   ```

2. Configure environment variables (optional, defaults to `http://localhost:3000`):
   ```env
   VITE_API_URL="http://localhost:3000"
   ```

3. Start the frontend development server:
   ```bash
   npm run dev
   ```
   *The Admin Panel will open at `http://localhost:5173`.*

4. Log in using the administrator email and password provisioned in step 3.1.4.

---

## 4. Verification and Automated Testing

### 4.1 Running Backend Tests
From `pitchup-backend/`:
```bash
npx jest src/admin/ src/suspension.spec.ts
```
**Output**:
```text
PASS src/suspension.spec.ts
PASS src/admin/admin-provisioning.spec.ts
PASS src/admin/admin.service.spec.ts
PASS src/admin/admin.http.spec.ts

Test Suites: 4 passed, 4 total
Tests:       47 passed, 47 total
Snapshots:   0 total
```

### 4.2 Running Admin Frontend Tests
From `pitchup-admin/`:
```bash
npx vitest run
```
**Output**:
```text
 ✓ src/services/apiClient.test.ts (13 tests)
 ✓ src/pages/AdminPages.test.tsx (6 tests)
 ✓ src/services/authService.test.ts (4 tests)
 ✓ src/AppRoutes.test.tsx (11 tests)
 ✓ src/services/tokenStorage.test.ts (4 tests)

Test Files  5 passed (5)
Tests       38 passed (38)
```

### 4.3 Verifying Production Builds
```bash
# In pitchup-backend:
npm run build    # Compiles NestJS TypeScript to dist/ with 0 errors

# In pitchup-admin:
npm run build    # Builds Vite React client bundle to dist/ with 0 errors
```

---

## 5. Remaining Scope & Future FYP Modules

The Admin Panel module meets all requirements defined in the **PitchUp FYP — Admin Panel Module Assignment**. The remaining modules from the broader **PitchUp Project Proposal** are:
- **Module 6.3**: Criteria-Based Matchmaking Engine (Algorithmic recommendations).
- **Module 6.5**: Live Ball-by-Ball Scoring (Innings, deliveries, ball events).
- **Module 6.6**: Automated Player & Team Statistics Tracking.
- **Module 6.7**: Reputation & Post-Match Captain Ratings.
- **Module 6.8**: Monthly Performance Leaderboards & Rankings.
- **Module 6.9**: Push Notifications & Match Reminders.
