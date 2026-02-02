# Air Hostess Schedule Management

Production-ready crew rostering, leave management, and swap requests for airlines. Built with Next.js 14 (App Router), TypeScript, MongoDB, NextAuth, and shadcn/ui.

## Features

- **Authentication**: Login, forgot password (stub email), reset password, change password, profile
- **Roles**: Super Admin, Org Admin, Scheduler/Manager, Crew — with RBAC and org-scoped data
- **Crew**: CRUD, bulk CSV import (Org Admin)
- **Scheduling**: Duty types (flight, standby, off, rest, training), assign/unassign crew, weekly/monthly roster view
- **Leaves**: Request, approve/reject, conflict awareness
- **Swaps**: Request duty swap, approve/reject, roster update on approval
- **Notifications**: In-app center; email stub (logs to console)
- **Reports**: Hours summary by month, CSV export (roster, hours)
- **Google Calendar**: Connect account from Roster; sync duties in the current week/month to your primary Google Calendar (create/update events). Disconnect anytime.
- **Settings**: Min rest hours, max duty hours, bases, duty types (Org Admin)

## Tech stack

- Next.js 14+ App Router, TypeScript, TailwindCSS, shadcn/ui (Radix)
- NextAuth.js (Credentials), MongoDB + Mongoose, Zod, React Hook Form + zodResolver, TanStack Query, googleapis (Calendar)
- ESLint, Prettier

## Setup

### 1. Environment

Copy `.env.example` to `.env.local` and set:

```bash
cp .env.example .env.local
```

Edit `.env.local`:

- `MONGODB_URI` — your MongoDB Atlas connection string (never commit real credentials)
- `NEXTAUTH_SECRET` — e.g. `openssl rand -base64 32`
- `NEXTAUTH_URL` — e.g. `http://localhost:3000`

### 2. Install and run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 3. Seed data

```bash
npm run seed
```

This creates:

- 1 organization: Demo Airline
- 1 Super Admin: `superadmin@demo.com` / `Demo@1234`
- 1 Org Admin: `admin@demo.com` / `Demo@1234`
- 2 Managers: `manager1@demo.com`, `manager2@demo.com` / `Demo@1234`
- 6 Crew: `crew1@demo.com` … `crew6@demo.com` / `Demo@1234`
- Sample duties, leave requests, and notifications for the current month

## Scripts

| Command        | Description              |
|----------------|--------------------------|
| `npm run dev`  | Start dev server         |
| `npm run build`| Build for production     |
| `npm run start`| Start production server  |
| `npm run seed` | Seed DB (see above)      |
| `npm run lint` | Run ESLint               |
| `npm run format` | Run Prettier           |

## Multiple organizations

- **Organizations**: Each organization has a name, code, timezone, and settings (bases, duty types, limits). Users belong to exactly one organization.
- **Data isolation**: Users only see and manage data for their organization (crew, duties, leaves, swaps, reports, settings). All APIs enforce `orgId`; non–super-admins cannot access another org’s data.
- **Super Admin**: Can manage multiple organizations (list, create, edit, delete when no users). From Dashboard, Reports, Users, and Settings they can choose which organization’s data to view or edit (org selector / `?orgId=`).
- **Org Admin**: Manages their own organization (users, crew, duties, settings). Cannot see or create other organizations.

## Architecture

- **Multi-tenancy**: All data is scoped by `orgId`; users belong to one org.
- **API**: Route handlers under `app/api/`; auth via `requireRole`; errors as `{ error: { message, code, details? } }`.
- **Validation**: Zod in server actions and API; React Hook Form + zodResolver on forms.
- **Secrets**: Use environment variables only; never hardcode credentials.

## Folder structure

```
app/
  (dashboard)/     # Protected layout + nav
    dashboard/
    roster/
    crew/
    duties/
    leaves/
    swaps/
    reports/
    settings/
    profile/
  auth/            # login, forgot, reset
  api/             # API route handlers
lib/
  models/          # Mongoose models
  validations/     # Zod schemas
  auth.ts          # NextAuth config
  db.ts            # MongoDB connect
  api.ts           # requireRole, apiError, apiSuccess
  email.ts         # Stub email (console)
  notifications.ts
  audit.ts
components/
  ui/              # shadcn-style components
  layout/          # DashboardNav, NotificationDropdown
  providers.tsx
scripts/
  seed.ts
```

## Profile image uploads

- All images are stored on the **server** and served at **`/api/serve-upload/profile/`** (not under a gitignored path), so they work from any device.
- **Default**: Files are saved under project root `uploads/profile/` (gitignored) and served at `/api/serve-upload/profile/...`.
- **Production (persistent)**: Set `UPLOAD_DIR` in `.env.local` to a path that survives deploys (e.g. `/data/uploads`). Uploads are saved there and still served at `/api/serve-upload/profile/...`.

## Security

- All queries filter by `orgId` (and `userId` where appropriate).
- Passwords hashed with bcrypt; reset tokens hashed and expired.
- Role checks in API and UI; middleware protects routes.

## License

MIT
