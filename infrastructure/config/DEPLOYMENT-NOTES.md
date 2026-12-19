# Member 2 deployment record (us-east-1)

No secret values are recorded here.

| Resource | Value |
| --- | --- |
| Secret | `majra/backend` (keys: PORT, DATABASE_URL, JWT_SECRET, JWT_REFRESH_SECRET, STREAM_API_KEY, STREAM_API_SECRET) |
| Instance profile | `LabInstanceProfile` |
| Target group | `majra-backend-tg` (HTTP 5000, health check `/`, success 200) |
| ALB | `majra-alb`, DNS `majra-alb-1869530095.us-east-1.elb.amazonaws.com`, HTTP 80 -> `majra-backend-tg` |
| Launch template | `majra-backend-lt` (`lt-03494b7edc11e5e24`), t3.small, AL2023, backend SG `sg-01b8fd96d044dca67`, public IP on |
| Auto Scaling group | `majra-backend-asg`, min 1 / desired 1 / max 3, public subnets a+b, ELB health checks, grace 300 s, warmup 300 s |
| Scaling policy | Target tracking, ALBRequestCountPerTarget, target 600 (demo value) |
| Backend commit | `091b16f` (pinned in launch template user data) |

## How a fresh instance configures itself

User data installs Node 22 / git / psql, downloads the RDS CA to `/etc/majra/rds-ca.pem`, clones the repo at the pinned commit,
builds it, writes `/opt/majra/fetch-config.sh` and `majra-backend.service`, and starts the service. On every start the service
runs `fetch-config.sh` (reads `majra/backend` via the instance role into `/run/majra/backend.env`).
`EnvironmentFile=-` (leading dash) is required because the file is created by ExecStartPre.

## Findings

- The deployed backend serves routes under `/api` (for example `/api/auth/login`), matching CloudFront's `/api/*` path.
  Health check stays at `/`.
- A fresh ASG instance took about 9 minutes from launch to healthy (npm ci + build), so keep grace period >= 300 s.
- The instance role (LabRole) could create the ALB, target group and launch template, but could NOT create the Auto Scaling group
  (AccessDenied on the launch template); the ASG was created in the console with the user's own login.
- The health check `/` only proves the HTTP server is up, not database connectivity.
- Remember to rotate the `majra_app` database password (it was shared in chat) and update `majra/backend`.

## Update 19 Dec 2026 (evening): backend commit bump
- Launch template `majra-backend-lt` version 2 (now default) checks out commit `4c838da` (includes `/api` routes and SNS email alerts) instead of `091b16f`.
- Rolled out with an instance refresh (launch-before-terminating, min healthy 100%); old instance replaced with a version-2 instance.
- Check: `GET /api/streams/feed` through the ALB returns `{"message":"No token provided"}` on every request.
- Email alerts need `SNS_ALERTS_ENABLED=true` (and optionally `AWS_REGION`, `SNS_TOPIC_PREFIX`) as keys in the `majra/backend` secret; they are optional and off by default.
- Load-test and scaling screenshots are in `evidence/` (outside the repo, in the team's project folder).
