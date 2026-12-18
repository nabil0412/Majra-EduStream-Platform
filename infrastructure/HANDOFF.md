# Majra AWS handoff

## Verified deployment

- Region: `us-east-1` (N. Virginia)
- Network stack: `majra-network`
- Observed status: `CREATE_COMPLETE`
- Stack creation completed: 2026-12-18 01:41:13, Africa/Cairo (UTC+02:00)
- Template: [network.json](network.json)
- Account plan observed during deployment: Free plan, $100.00 credit balance.
  The balance is a point-in-time observation, not an ongoing spending guarantee.

| Output | Value |
| --- | --- |
| VPC | `vpc-04a6d8d948e365b4a` |
| Public subnets | `subnet-0cd2a387aff30bb60`, `subnet-042e6614ad7c67aa8` |
| Private database subnets | `subnet-07e9b17d127272e6d`, `subnet-06f2e68e46f57903f` |
| Load balancer security group | `sg-0579602cd8f9f8243` |
| Backend security group | `sg-01b8fd96d044dca67` |
| Database security group | `sg-0c9f8082268295d68` |
| RDS subnet group | `majra-network-databasesubnetgroup-6c2hoodquilt` |

The database subnet group has both private subnets. The backend security group
allows port 5000 from the load balancer security group. The database security
group allows port 5432 from the backend security group. Neither permits inbound
SSH or direct public access to the application's database port.

## RDS deployment (verified in console, 2026-12-18)

- Database stack: `majra-database` — observed status `CREATE_COMPLETE`
- Stack created: 2026-12-18 11:50:32 (UTC+02:00)
- DB instance created: 2026-12-18 12:09 (UTC+02:00)
- Template: [database.json](database.json)

Stack outputs:

| Output | Value |
| --- | --- |
| DatabaseEndpoint | `majra-postgres.cgde8k42ubyk.us-east-1.rds.amazonaws.com` |
| DatabasePort | `5432` |
| DatabaseName | `majra` |
| DatabaseUsername | `majra_admin` |
| MasterUserSecretArn | `arn:aws:secretsmanager:us-east-1:572878596170:secret:rds!db-a90fff88-975f-42aa-853a-f23f299b9e31-693` |

Instance settings observed in the RDS console:

| Setting | Expected | Observed |
| --- | --- | --- |
| Status | Available | Available |
| Engine | PostgreSQL | PostgreSQL `18.3` (parameter/option group `default.postgres18`) |
| Instance class | `db.t4g.micro` | `db.t4g.micro` (1 GB RAM) |
| Availability | Single-AZ | Single-AZ, `us-east-1a` |
| Storage | 20 GiB gp3, encrypted | 20 GiB gp3, 3000 IOPS, encrypted with `aws/rds` |
| Publicly accessible | No | No (internet access gateway disabled) |
| VPC | `vpc-04a6d8d948e365b4a` | `majra-vpc` (`vpc-04a6d8d948e365b4a`) |
| Security group | `sg-0c9f8082268295d68` | `majra-network-DatabaseSecurityGroup-CKpRBoWiTGW4` (`sg-0c9f8082268295d68`), Active |
| Port | 5432 | 5432 |
| Database name | `majra` | `majra` |
| Master username | `majra_admin` | `majra_admin` |
| Backup retention | 1 day | Enabled (1 Day), window 08:23-08:53 UTC |
| Deletion protection | Enabled | Enabled |

Other observations:

- Subnet group `majra-network-databasesubnetgroup-6c2hoodquilt` with the two
  private subnets `subnet-06f2e68e46f57903f` and `subnet-07e9b17d127272e6d`.
- Security group rules: one inbound rule only, from `sg-01b8fd96d044dca67`;
  outbound `0.0.0.0/0`. Nothing open to the internet on 5432.
- Certificate authority `rds-ca-rsa2048-g1`; instance certificate expires
  2027-12-18. Use `sslmode=verify-full` with the RDS global CA bundle.
- RDS Extended Support disabled; auto minor version upgrade enabled;
  maintenance window 2026-12-19 08:56-09:26 (UTC+02:00).
- One automated snapshot exists: `rds:majra-postgres-2026-12-18-10-11`.
- IAM database authentication is not enabled.
- The master password lives only in the Secrets Manager secret above. Its
  value has not been retrieved or recorded anywhere in this repository.

Credit balance read on 2026-12-18 (Billing → Credits), a point-in-time figure:
total available credit $120.00 across two active credits — AWS Free Tier
$100.00 (issued 12/17/2026, expires 12/17/2027) and
"Explore AWS: Create an Aurora or RDS database" $20.00 (issued 12/18/2026,
expires 12/17/2027). Estimated amount used $0.00; AWS refreshes estimates
roughly every 24 hours, so RDS usage since creation is not reflected yet.
No budget alert has been created.

Not yet done on the database: migrations have not been run against RDS, no
connection test has been made from inside the VPC, and the `majra_app`
application login does not exist yet. All three need an EC2 host in this VPC
with the backend security group, which is Member 2's task.

## Pending

- Schema migrations and a connection test from EC2. The RDS instance itself
  is deployed and Available (see above).
- EC2 instance role, application runtime, ALB, and Auto Scaling (Member 2).
- Frontend hosting, CloudFront routing, and application deployment changes.
- Team access and root MFA: no IAM users, permissions, or MFA settings were
  changed during this network deployment.

The personal account has no pre-created course `LabRole` or
`LabInstanceProfile`. Coordinate the EC2 role with Member 2 before deployment.
Do not commit database passwords, API secrets, or AWS credentials here.

## RDS preview findings

CloudFormation change set `majra-database-create` for stack `majra-database`
was prepared successfully (`CREATE_COMPLETE`, execution status `AVAILABLE`).
It proposes adding one `AWS::RDS::DBInstance` using [database.json](database.json).
The user approved recurring credit usage and managed credential creation.
Execution started at 2026-12-18 12:05:45 Africa/Cairo; the initial stack state
was `CREATE_IN_PROGRESS`. Estimated baseline is approximately $15/month,
excluding usage extras.

Change set ARN:
`arn:aws:cloudformation:us-east-1:572878596170:changeSet/majra-database-create/d60f6fb6-b395-4866-ac66-fcc63d774002`

The RDS console allows PostgreSQL and Full configuration on the observed Free
plan. Its current default PostgreSQL version is `18.3-R2`, and its Free tier
instance preset is `db.t4g.micro`. These were read from the creation form; the
preview was cancelled without creating a database. The database template leaves
the engine version unspecified so RDS chooses its default at deployment time.
