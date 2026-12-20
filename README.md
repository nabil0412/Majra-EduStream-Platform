# Majra — EduStream Platform

Majra connects students with educators through live classes. Students can discover
educators, follow them, and receive in-app alerts when they go live. Educators can
schedule sessions, broadcast through Stream Video, and view audience analytics.

**Live site:** https://d1yc4dlqiho10m.cloudfront.net

Majra is deployed on AWS in `us-east-1`; see [AWS deployment](#aws-deployment).
It can also run locally with PostgreSQL. MongoDB is no longer used.

## Stack

| Part | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4, Bootstrap |
| Backend | Express 5, TypeScript, Node.js |
| Database | PostgreSQL 17, using the `pg` driver |
| Authentication | bcrypt password hashing and JWT access/refresh tokens |
| Live video | Stream Video SDK |
| Image uploads | Cloudinary with an unsigned upload preset |
| Hosting | AWS: S3, CloudFront, Application Load Balancer, EC2 Auto Scaling, RDS |
| Email alerts | Amazon SNS |

## Features

- Student and educator signup, with one role per account and unique email addresses.
- Student interests, editable profiles, and educator discovery.
- Follows with email-alert preferences stored separately from following.
- Scheduled, live, completed, and cancelled streams.
- One stream record shared by the home feed and educator dashboard.
- Unique student viewer counts; rejoining does not add another viewer.
- Persisted in-app notifications when a followed educator goes live; the page
  checks for new ones every 30 seconds.
- Email alerts through Amazon SNS for followers who confirm their address.
- Educator statistics, stream history, and monthly audience analytics.

Email alerts are off by default and are switched on with `SNS_ALERTS_ENABLED`.
Cancellation is available through the backend API; the frontend does not yet have
a cancellation button.

## Run locally

### Prerequisites

- Git and npm.
- Node.js compatible with Vite 8: `20.19+` on Node 20, or `22.12+` on Node 22 and later.
  Local validation used Node.js `22.16.0`.
- Three terminal sessions: PostgreSQL, backend, and frontend.

The included development runtime starts PostgreSQL without Docker or a separate
system installation. Dependency installation must allow npm post-install scripts.

### 1. Install dependencies and create configuration files

```sh
git clone https://github.com/nabil0412/Majra-EduStream-Platform.git
cd Majra-EduStream-Platform
npm --prefix backend ci
npm --prefix frontend ci
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

These commands work in Bash and PowerShell (`cp` is a PowerShell alias).
For an existing checkout, keep your local configuration files rather than
overwriting them with the examples.

Edit `backend/.env`:

```dotenv
PORT=5000
DATABASE_URL=
JWT_SECRET=replace-with-a-random-secret
JWT_REFRESH_SECRET=replace-with-a-different-random-secret
STREAM_API_KEY=
STREAM_API_SECRET=
```

**Set `PORT=5000` explicitly:** the current example file uses `3002`, while the
frontend's dev server forwards `/api` to `http://localhost:5000`.

Generate each JWT secret separately with:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Leave `DATABASE_URL` blank when using the included local runtime. The next step
generates its connection settings automatically.

### 2. Start PostgreSQL — terminal 1

From the repository root:

```sh
npm --prefix backend run db:local
```

Keep this terminal running. PostgreSQL listens at `127.0.0.1:5433`, using database
`majra`. A random password and connection URL are saved in
`backend/.env.postgres.local`; persistent database files live in
`backend/.postgres/`. Both paths are ignored by Git.

### 3. Initialize the database and start the backend — terminal 2

From the repository root:

```sh
npm --prefix backend run db:migrate
npm --prefix backend run db:seed
npm --prefix backend run dev
```

The backend loads `.env.postgres.local` and `.env` from `backend`. The local
database URL takes precedence over a URL in `.env`; an explicitly set process
environment variable takes precedence over both files.

API health check: [http://localhost:5000/](http://localhost:5000/).

### 4. Start the frontend — terminal 3

From the repository root:

```sh
npm --prefix frontend run dev
```

Open [http://localhost:5173](http://localhost:5173), or the URL printed by Vite if
that port is occupied.

### Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Student | `student@majra.local` | `MajraLocal!123` |
| Educator | `educator@majra.local` | `MajraLocal!123` |

Seeding adds a follow relationship, one scheduled session, and one completed
session with a viewer for analytics. Running it again does not duplicate the
sample records or overwrite existing accounts. The seed command refuses
non-local database hosts; these credentials are for local demonstrations only.

If you used the MongoDB version, log out and sign in again. Previous account IDs,
tokens, and database records are not carried over.

## Optional external services

| Variable | File | Purpose |
| --- | --- | --- |
| `STREAM_API_KEY` | `backend/.env` | Stream application key |
| `STREAM_API_SECRET` | `backend/.env` | Server-side Stream secret |
| `SNS_ALERTS_ENABLED` | `backend/.env` | Set to `true` to send email alerts; needs AWS access |
| `AWS_REGION` | `backend/.env` | Region for SNS, `us-east-1` |
| `SNS_TOPIC_PREFIX` | `backend/.env` | Start of each educator's SNS topic name |
| `VITE_STREAM_API_KEY` | `frontend/.env` | Same Stream application key used by the backend |
| `VITE_CLOUDINARY_CLOUD_NAME` | `frontend/.env` | Cloudinary cloud name |
| `VITE_CLOUDINARY_UPLOAD_PRESET` | `frontend/.env` | Unsigned image-upload preset |

Accounts, profiles, follows, scheduling, and database-backed pages can be used
without video keys. Starting or joining an actual broadcast requires working
Stream configuration in both applications. Image uploads require Cloudinary.
Restart the relevant development server after changing its environment file.

Only public client configuration belongs in `VITE_*` variables; Vite includes
those values in the browser bundle. Keep server secrets in backend configuration.

## Database

| Table | Purpose |
| --- | --- |
| `users` | Accounts, roles, password hashes, interests, and profile preferences |
| `educator_profiles` | Educator bio, subject, and cover image |
| `streams` | Session metadata, lifecycle state, timestamps, and video call ID |
| `follows` | Unique student/educator relationships and email-alert preferences |
| `stream_viewers` | Unique student/stream relationships and first join time |
| `notifications` | Live-stream alerts and read status |

IDs are UUIDs. Interests and topics use PostgreSQL text arrays. Counts, durations,
and analytics are calculated from related records rather than maintained as
separate counters. API responses retain frontend field names such as `_id` and
`scheduledAt`.

SQL migrations are in [`backend/migrations/`](backend/migrations/). The migration
runner applies each file in a transaction and tracks its checksum in the
`schema_migrations` metadata table. Add a new migration instead of modifying one
that has already been applied.

See [`backend/POSTGRESQL.md`](backend/POSTGRESQL.md) for database setup details.
To use another PostgreSQL server, set `DATABASE_URL` in the process environment,
or remove the local override file and configure it in `backend/.env`.

## Checks and builds

Keep PostgreSQL running and apply the migrations before running database checks.
Run these commands from the repository root:

```sh
npm --prefix backend run db:check
npm --prefix backend run test:auth
npm --prefix backend run test:profiles
npm --prefix backend run test:streams
npm --prefix backend run build
npm --prefix frontend run build
```

The schema checks roll back their test data. HTTP integration checks use real
PostgreSQL and remove their temporary accounts afterward. External video calls
are stubbed in the stream lifecycle checks; passing them does not verify a real
camera/broadcast session.

Backend build output is `backend/dist/`; frontend output is `frontend/dist/`.
Run the compiled backend with `npm --prefix backend start` after configuring and
starting PostgreSQL. The frontend also provides `npm --prefix frontend run lint`
and `npm --prefix frontend run preview`.

## Repository structure

```text
backend/
  migrations/       Versioned PostgreSQL schema
  scripts/          Local database, migration, seed, and integration-check scripts
  src/
    controllers/    HTTP request and response handling
    database/       PostgreSQL connection pool
    middleware/     JWT authentication
    repositories/   SQL database access
    routes/         Express endpoints and dashboard routes
    services/       Application logic and external video integration
    utils/          Token, validation, and HTTP helpers
frontend/
  src/
    components/     Shared interface components
    pages/          Student, educator, authentication, and live-stream screens
    services/       API clients and image uploads
    styles/         Shared styles
infrastructure/
  network.json      CloudFormation template for the VPC, subnets, and security groups
  database.json     CloudFormation template for RDS PostgreSQL
  config/           Server setup: secrets, systemd service, and deployment notes
  frontend/         CloudFront function and website deployment notes
```

## AWS deployment

Everything runs in `us-east-1` (N. Virginia).

| Part | Service |
| --- | --- |
| React website | Private S3 bucket, delivered by CloudFront |
| Express API | EC2 instances behind an Application Load Balancer |
| Scaling | Auto Scaling group with 1 to 3 instances, targeting about 600 requests per minute each |
| Database | RDS PostgreSQL in private subnets, reachable only from the backend |
| Email alerts | SNS, with one topic per educator |
| Passwords and keys | Secrets Manager, read by the servers through an IAM role |
| Monitoring | CloudWatch, which also triggers the scaling |
| Live video | Stream Video, an external provider |

How a request travels:

1. The browser always talks to CloudFront over HTTPS.
2. Website pages and files come from S3.
3. Paths under `/api` go to the load balancer, then to an EC2 instance on port 5000.
4. The instance reads and writes data in RDS on port 5432.

In a load test on 19 December 2026, the group scaled from one instance to three
and back to one by itself.

Setup details are in [`infrastructure/README.md`](infrastructure/README.md)
(network and database),
[`infrastructure/config/DEPLOYMENT-NOTES.md`](infrastructure/config/DEPLOYMENT-NOTES.md)
(backend), and
[`infrastructure/frontend/DEPLOYMENT-NOTES.md`](infrastructure/frontend/DEPLOYMENT-NOTES.md)
(website).

### Known limits

- The database has one copy, in one Availability Zone.
- CloudFront reaches the load balancer over plain HTTP, and the load balancer can
  still be opened directly.
- The interface has no button to cancel a stream and no per-educator email setting.

Environment files and local database data must stay out of Git. Removing a file
does not remove it from repository history, so any credential that was ever
committed must be replaced.
