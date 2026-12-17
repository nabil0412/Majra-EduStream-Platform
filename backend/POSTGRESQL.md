# Local PostgreSQL setup

The backend now uses PostgreSQL for all application data: accounts, profiles,
streams, follows, unique viewers, in-app notifications, and dashboard analytics.
Mongoose and the MongoDB models have been removed. Stream still handles video.

From `backend`, install dependencies with `npm ci`, then run:

```sh
npm run db:local
```

Keep that terminal open. This starts PostgreSQL 17 on `127.0.0.1:5433`, creates
the `majra` database, and generates a random password. The connection URL is
saved in ignored `.env.postgres.local`; persistent data lives in ignored
`.postgres/`. No Docker or system PostgreSQL installation is needed.

In another terminal, from `backend`:

```sh
npm run db:migrate
npm run db:check
npm run test:auth
npm run test:profiles
npm run test:streams
npm run db:seed
npm run dev
```

The migration command applies SQL files in order, inside transactions, and
records their checksums in `schema_migrations`. Add new migrations instead of
editing one that has already been applied. The check command verifies role
constraints, uniqueness, viewer deduplication, stream states, and foreign-key
cleanup; it rolls back all its test data.

The auth test starts an isolated HTTP server against the same PostgreSQL
database, tests both roles, and removes its temporary accounts afterward.
It disables external Stream provisioning inside the test process only.
The profile tests cover persistence, ownership, discovery, and concurrent
follow/unfollow behavior, including the older subscription endpoints. Following
through either endpoint leaves email alerts disabled by default. Existing
global notification preferences are preserved as a JSONB column on `users`;
they do not add new notification event types or enable per-educator emails.
Run the local PostgreSQL server before `npm run dev`; the backend now loads
`.env.postgres.local` in addition to `.env` and checks PostgreSQL at startup.

The stream tests exercise real HTTP routes and PostgreSQL, with only the external
video provider stubbed. They cover scheduled/live/completed/cancelled states,
provider failure, follower-only notifications, repeat viewer joins, and dashboard
analytics. A real camera/broadcast session still requires working Stream keys.

## Local demo accounts

`npm run db:seed` creates `student@majra.local` and `educator@majra.local`, both
with the demo-only password `MajraLocal!123`. It adds a follow relationship, one
scheduled stream, and one completed stream with a viewer for dashboard data.
It does not overwrite existing accounts or duplicate sample streams. Seeding
refuses non-local database hosts; these accounts are not intended for deployment.

Log out and sign in again after switching from MongoDB. Old browser tokens and
IDs refer to the old database, and old MongoDB credentials cannot log in here.

To use an existing PostgreSQL server, set `DATABASE_URL` in the shell, or in
`.env` when `.env.postgres.local` is absent. No SSL bypass is configured; use
the certificate settings required by your server when connecting to RDS.

## Application tables

- `users`: one account and role, globally unique lowercase email, bcrypt hash,
  avatar, and interests as a text array. Account roles cannot be changed.
- `educator_profiles`: one profile per educator; bio, subject, and cover.
- `streams`: one record used by both feed and dashboard; topics as a text array;
  scheduled, live, completed, and cancelled statuses.
- `follows`: unique student/educator pair; email alerts are off by default.
  SNS confirmation state will be handled with the email integration.
- `stream_viewers`: unique student/stream pair and first join time.
- `notifications`: one live alert per recipient/stream, with optional read time.

Follower counts, unique viewer counts, stream duration, and monthly analytics
are calculated from these records. SQL uses snake_case; API responses preserve
frontend field names such as `_id` and `scheduledAt`. Cancel a scheduled stream
with authenticated `POST /streams/:id/cancel` as its educator. Cancellation
does not generate a notification. The frontend does not yet expose a cancel button.

The existing SSE notification path and dashboard access rules have been preserved;
polling and dashboard authentication are separate remaining tasks from the team
plan. Email delivery through SNS is also separate; per-educator email preferences
are stored but no emails are sent by this migration.

This setup starts with a fresh database. It does not import MongoDB accounts or
data and does not modify the existing MongoDB configuration.
