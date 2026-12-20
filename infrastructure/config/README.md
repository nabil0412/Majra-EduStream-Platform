# Backend configuration delivery (Member 2, section 3)

Decision: all backend config lives in ONE Secrets Manager secret, `majra/backend` (us-east-1),
a JSON object (see `secret-template.json`). Every instance — the first and every ASG-launched one —
fetches it itself at service start using its instance role. No secret values appear in Git,
launch-template user data, logs, or AMIs.

Flow: systemd start -> `ExecStartPre` runs `fetch-config.sh` (root) -> secret written to
`/run/majra/backend.env` (tmpfs, mode 0640 root:majra, rebuilt each start/boot) ->
`EnvironmentFile=` loads it -> `node dist/index.js` runs as user `majra`.

Because JWT secrets are in the single shared secret, all instances get identical values.

## Files
- `fetch-config.sh` -> install at `/opt/majra/fetch-config.sh` (chmod 755, root-owned)
- `majra-backend.service` -> `/etc/systemd/system/` (backend deployed to `/opt/majra/backend`)
- `secret-policy.json` -> least-privilege IAM policy for the instance role (replace `<ACCOUNT_ID>`)
- `secret-template.json` -> shape of the secret (placeholders only)

## One-time setup
Create the secret (values typed/pasted locally, never committed):
```powershell
aws secretsmanager create-secret --region us-east-1 --name majra/backend --secret-string file://secret.json
```
Delete `secret.json` afterwards. Rotate later with `put-secret-value`, then restart the service.

## Open items
- **Lab restriction:** `LabRole` is fixed and may not allow editing; if Secrets Manager is denied,
  fallback is SSM Parameter Store SecureString (same script, `aws ssm get-parameter --with-decryption`).
  Check early with `aws secretsmanager list-secrets` from an instance.
- SNS settings: agree variable names with Sondos, then add them to the secret and the `required`/defaults list.
- Instance needs `aws` CLI and `python3` (both included in Amazon Linux 2023).
- DATABASE_URL must use certificate-verified TLS (section 5).
- Only the first Secrets Manager call needs outbound internet: instances have public IPs (no NAT), so fine.

## Verify on a fresh instance
```bash
sudo systemctl start majra-backend
sudo ls -l /run/majra/backend.env      # -rw-r----- root majra
curl http://localhost:5000/
```
