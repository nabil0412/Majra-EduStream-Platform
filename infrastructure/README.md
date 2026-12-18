# Member 1 AWS infrastructure

These CloudFormation templates target the team's deployment account in
`us-east-1`. They do not create IAM users, EC2 instances, an ALB, Auto Scaling,
CloudFront, SNS, or frontend hosting. Network and database deployment are separate
so the database's recurring cost can be reviewed before it is created.

## Network stack: majra-network

Upload `network.json` in CloudFormation, choose **Create new resources**, and name
the stack `majra-network`. Use the standard stack creation flow in `us-east-1`.
The template contains no passwords or access keys and needs no IAM capability.

| Resource | Configuration |
| --- | --- |
| VPC | `10.20.0.0/16`, DNS resolution and hostnames enabled |
| Public subnets | `10.20.0.0/24` and `10.20.1.0/24`, across two AZs |
| Database subnets | `10.20.10.0/24` and `10.20.11.0/24`, across the same AZs |
| Public routing | Internet gateway and a default route |
| Database routing | Local VPC route only; no internet or NAT route |
| ALB security group | HTTP 80 inbound; narrow to CloudFront origin traffic during frontend deployment |
| Backend security group | TCP 5000 only from the ALB security group; no inbound SSH |
| Database security group | TCP 5432 only from the backend security group |
| RDS subnet group | Both private database subnets |

This stack creates network configuration only. It has no compute instances,
load balancers, NAT gateways, interface endpoints, or allocated public IPs.
Creating resources in these subnets later can incur charges. Template uploads
may leave small objects in a CloudFormation S3 bucket.

Public subnet auto-assignment is enabled for the later EC2 deployment. Backend
instances remain reachable only through the ALB security group on port 5000.
Use Session Manager with a suitable EC2 instance role for administrative access.
Outbound traffic is allowed by the security groups; isolated subnet routing and
the RDS public-access setting keep the database off the internet.

After creation, record the **Outputs** and give Member 2 the VPC ID, public subnet
IDs, ALB security group ID, and backend security group ID. Do not attach the ALB
security group to arbitrary instances; it is trusted to reach the backend.

## Database stack: majra-database

Review the current regional RDS price and account credit balance first. Upload
`database.json` into a separate stack named `majra-database` after the network
stack is complete. Keep `NetworkStackName=majra-network` unless using another
network stack name. The subnet group and security group are imported from it.

The proposed database uses:

- PostgreSQL with RDS's current default engine version. Confirm class/version
  availability in the target Region before creation.
- One `db.t4g.micro` instance (the observed Free tier preset), Single-AZ,
  with 20 GiB encrypted gp3 storage.
- No public access; only the backend security group can connect on 5432.
- Database `majra`, master username `majra_admin`.
- An RDS-managed master password in AWS Secrets Manager, never embedded in Git.
- One day of automated backups, deletion protection, and a final snapshot policy.
- No enhanced monitoring or Performance Insights.

RDS compute, storage, backup overages, and Secrets Manager usage consume credits
or incur charges. This is not an assertion that the database is free. Deletion
protection must be deliberately disabled before cleanup; retained snapshots can
continue to incur storage charges. Network exports also prevent deleting the
network stack while the database stack imports them.

## Database initialization and handoff

The RDS endpoint is private; a laptop cannot connect directly over the internet.
Apply the existing backend migrations from an EC2 instance in this VPC with the
backend security group, or through an authorized private-network connection.
An EC2 execution host and its IAM role are part of Member 2's deployment work.

Use the RDS CA certificate bundle to verify TLS. Give the deployed application
its own database login with only its required schema permissions after running
migrations. Keep the master credential for administration. Store application
credentials privately, not in CloudFormation outputs or the repository.

Record the endpoint, engine version, database name, secret ARN, and infrastructure
IDs in the handoff once deployment has been verified. A secret ARN is an
identifier; access to retrieve its contents must be granted separately.

The course plan names `LabRole` and `LabInstanceProfile`. A personal AWS account
does not receive these lab-provided roles automatically. The team must create
appropriate scoped roles for EC2 and agree that this account satisfies the
instructor's deployment requirements.
