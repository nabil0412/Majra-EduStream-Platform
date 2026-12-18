# Member 1 — finish the AWS setup

Use this checklist yourself. No further browser automation is needed.

## Current position

- [x] Backend migrated from MongoDB to PostgreSQL locally.
- [x] Local SQL migrations and backend checks completed earlier.
- [x] Environment files removed from tracking; secrets must stay out of Git.
- [x] AWS VPC, four subnets, routing, security groups, and RDS subnet group deployed.
- [x] RDS creation submitted after your approval.
- [x] RDS finished creating. Stack `majra-database` is `CREATE_COMPLETE` and
  instance `majra-postgres` is **Available** (verified in the console 2026-12-18).
- [ ] Run migrations on RDS and test a connection from EC2.
- [ ] Create a dedicated application database login and configure the backend.
- [ ] Record results and hand the infrastructure details to Member 2.

Removing environment files does not invalidate exposed credentials. If any
previously committed keys remain active, rotate them at their providers and
update your private configuration. Their rotation status has not been verified.

## 1. Verify the database finished — done

Every setting in the table below was checked in the console on 2026-12-18 and
matches. Details and the full observed values are in [HANDOFF.md](HANDOFF.md).
The steps are kept for reference.

1. Set the AWS console region to **US East (N. Virginia), `us-east-1`**.
2. Open **CloudFormation → Stacks → majra-database → Events**.
3. Wait for the **stack** to show `CREATE_COMPLETE`. A change set showing
   `CREATE_COMPLETE` only means its preview was prepared.
4. Open **RDS → Databases → majra-postgres**. Confirm status **Available**.
5. Check the settings below. Do not create a second database.

| Setting | Expected |
| --- | --- |
| Engine | PostgreSQL; record the actual deployed version |
| Instance class | `db.t4g.micro` |
| Availability | Single-AZ |
| Storage | 20 GiB gp3, encrypted |
| Publicly accessible | No |
| VPC | `vpc-04a6d8d948e365b4a` |
| Security group | `sg-0c9f8082268295d68` |
| Port | 5432 |
| Database name | `majra` |
| Master username | `majra_admin` |
| Automated backup retention | 1 day |
| Deletion protection | Enabled |

- [x] Endpoint, port, database name, and master secret ARN copied from
  **CloudFormation → majra-database → Outputs** into [HANDOFF.md](HANDOFF.md).
- [x] Actual engine version (PostgreSQL `18.3`) and completion date recorded there.
- [n/a] Creation did not fail, so no failed-resource **Status reason** to read.

## 2. Coordinate an EC2 host with Member 2

The RDS endpoint is private. Your laptop cannot connect directly over the
internet. Use the team's backend EC2 instance to initialize and test it.

Give Member 2 these existing resources:

| Resource | ID |
| --- | --- |
| VPC | `vpc-04a6d8d948e365b4a` |
| Public subnet A | `subnet-0cd2a387aff30bb60` |
| Public subnet B | `subnet-042e6614ad7c67aa8` |
| ALB security group | `sg-0579602cd8f9f8243` |
| Backend security group | `sg-01b8fd96d044dca67` |
| Database security group | `sg-0c9f8082268295d68` |
| Private DB subnet A | `subnet-07e9b17d127272e6d` |
| Private DB subnet B | `subnet-06f2e68e46f57903f` |

- [ ] Member 2 launches the backend host in this VPC with the **backend security
  group**, not the ALB security group.
- [ ] Arrange Session Manager access with an appropriate EC2 instance role and
  a working SSM agent. No SSH inbound rule currently exists.
- [ ] The host needs outbound connectivity for package installation and SSM.
  In the existing public subnets, that requires a public IP plus the internet
  gateway route. Public IPv4 and EC2 usage have their own costs.
- [ ] Install the project's supported Node.js version, Git, and a PostgreSQL
  client (`psql`) on that host.
- [ ] Clone the repository and run `npm ci` from `backend`.

The personal account has no course-provided `LabRole` or `LabInstanceProfile`.
Member 2 must arrange the EC2 role. Avoid generating long-lived AWS access keys
for the instance. If it retrieves a secret, scope permission to the required
secret ARN rather than all secrets.

## 3. Connect securely and apply the schema

Run these steps **on EC2**, not your Windows laptop or the browser CloudShell.

- [ ] Download the official RDS CA bundle to a persistent path on EC2, for example
  `/home/ec2-user/rds-ca.pem`:
  [RDS CA bundle](https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem).
- [ ] Find the master secret through **RDS → majra-postgres → Configuration →
  Master credentials ARN**, or the CloudFormation output. Retrieve its value
  privately in Secrets Manager. Never add the value to the handoff or Git.
- [ ] Connect with `psql` using the endpoint, `majra_admin`, database `majra`,
  port `5432`, `sslmode=verify-full`, and the CA bundle as `sslrootcert`.
  Let `psql` prompt for the password rather than writing it into a command.

Example connection command; replace the endpoint and certificate path:

```sh
psql "host=YOUR_RDS_ENDPOINT port=5432 dbname=majra user=majra_admin sslmode=verify-full sslrootcert=/home/ec2-user/rds-ca.pem" -W
```

Verify inside `psql`:

```sql
SELECT current_database(), current_user, version();
SELECT ssl, version, cipher FROM pg_stat_ssl WHERE pid = pg_backend_pid();
```

- [ ] Configure `DATABASE_URL` privately in the EC2 shell for the migration.
  Include the master login, actual endpoint, `majra`, and TLS verification.
  Password characters must be URL-encoded in a connection URL.
  A URL shape is shown below; it contains placeholders, not usable credentials:

```text
postgresql://majra_admin:URL_ENCODED_PASSWORD@YOUR_RDS_ENDPOINT:5432/majra?sslmode=verify-full&sslrootcert=/home/ec2-user/rds-ca.pem
```

Do not paste a real password into shell history. Use your private environment
configuration or a hidden shell prompt. Do not copy `.env.postgres.local` or
`.postgres/` from the laptop to EC2. Confirm the configured host is the RDS
endpoint before running the next commands.

From `backend` with that environment configured:

```sh
npm run db:migrate
npm run db:check
```

- [ ] Confirm both existing migrations applied successfully:
  `001_initial_schema.sql` and `002_profile_preferences.sql`.
- [ ] Confirm `db:check` passes. It runs schema checks in a transaction and
  rolls back its test data.
- [ ] In `psql`, check `SELECT name, applied_at FROM schema_migrations ORDER BY name;`.
- [ ] Do not run `db:seed` on RDS: that command intentionally allows local hosts
  only, and its demo passwords are for local use.

## 4. Create the backend's database login

Use `majra_admin` for migrations and administration. The running backend should
use its own login. After the migrations, run this once in the master `psql`
session connected to `majra`:

```sql
CREATE ROLE majra_app LOGIN;
\password majra_app
GRANT CONNECT ON DATABASE majra TO majra_app;
GRANT USAGE ON SCHEMA public TO majra_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  users, educator_profiles, streams, follows, stream_viewers, notifications
  TO majra_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO majra_app;
```

`\password` prompts for the new password without placing it in SQL history.
For future migrations, review and grant permissions on any newly added tables
or sequences. The app does not need access to `schema_migrations`.

- [ ] Store the app credential privately, for example in a dedicated Secrets
  Manager secret. A separate secret has its own cost.
- [ ] Configure Member 2's backend runtime to use a TLS-verified `DATABASE_URL`
  with `majra_app`, replacing the master credential used for migration.
- [ ] If using Secrets Manager, explicitly arrange how the backend loads the
  secret. The current code reads `DATABASE_URL`; it does not fetch AWS secrets
  automatically. Handle secret rotation in the deployment process too.
- [ ] Keep JWT and video-provider keys in private runtime configuration.

## 5. Test and finish the handoff

- [ ] Start the backend using Member 2's deployment process and confirm its
  PostgreSQL startup connection succeeds.
- [ ] Create fresh student and educator accounts through the app.
- [ ] Verify profiles, following, stream records, and dashboard data persist.
- [ ] Restart the backend and confirm the records remain.
- [ ] Confirm the database is still private and its only inbound rule is TCP
  5432 from `sg-01b8fd96d044dca67`. Do not open it to `0.0.0.0/0` for testing.
- [ ] Update [HANDOFF.md](HANDOFF.md) with migration and connection-test results.
- [ ] Share the handoff and endpoint with the team through the repo. Share
  credentials only through the agreed private access method.
- [x] Infrastructure templates, deployment handoff, and this checklist are
  included in the repository on `main`.

## Account and cost tasks

- [ ] Enable root MFA yourself and keep root credentials private.
- [ ] Arrange individual team access with suitable permissions; do not share
  the root login.
- [x] Billing checked 2026-12-18: $120.00 total available credit ($100 Free
  Tier plus a $20 "Explore AWS: Create an Aurora or RDS database" credit that
  appeared after the database was created), $0.00 estimated used. Estimates
  refresh about every 24 hours, so RDS usage is not reflected yet. This is a
  point-in-time reading.
- [ ] Set a budget alert you are comfortable with. An alert does not stop spend.
- [ ] Agree when to remove the project after assessment. RDS keeps consuming
  credits while running; EC2, ALB, public IPv4, secrets, and retained snapshots
  can add costs.

For cleanup later, database deletion protection must be disabled deliberately.
The template retains a final snapshot, which can continue to cost money. Remove
the database stack before the network stack because it imports network outputs.
Do not delete anything until the team no longer needs the project or its data.

## Work outside this Member 1 checklist

Member 2 handles the backend EC2 runtime, instance role, ALB, and Auto Scaling.
Coordinate frontend hosting, CloudFront, video, and email/notification work with
the relevant teammates and the original team plan. Creating RDS alone does not
deploy the application or finish the whole project.
