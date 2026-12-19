#!/usr/bin/env bash
# Runs as root via systemd ExecStartPre (prefix "+") on every service start.
# Reads the backend secret from Secrets Manager using the instance role and
# writes a protected env file on tmpfs (/run), so nothing is stored on disk/AMI.
set -euo pipefail

SECRET_ID="${MAJRA_SECRET_ID:-majra/backend}"
REGION="${AWS_REGION:-us-east-1}"
OUT_DIR=/run/majra
OUT_FILE="$OUT_DIR/backend.env"

install -d -m 0750 -o root -g majra "$OUT_DIR"
umask 0137

aws secretsmanager get-secret-value \
  --region "$REGION" --secret-id "$SECRET_ID" \
  --query SecretString --output text \
| python3 -c '
import json, sys
data = json.load(sys.stdin)
required = ["DATABASE_URL","JWT_SECRET","JWT_REFRESH_SECRET","STREAM_API_KEY","STREAM_API_SECRET"]
missing = [k for k in required if not data.get(k)]
if missing:
    sys.exit("missing keys in secret: " + ", ".join(missing))
data.setdefault("PORT", "5000")
for k, v in data.items():
    print(k + "=" + json.dumps(str(v)))
' > "$OUT_FILE.tmp"

chown root:majra "$OUT_FILE.tmp"
chmod 0640 "$OUT_FILE.tmp"
mv "$OUT_FILE.tmp" "$OUT_FILE"
