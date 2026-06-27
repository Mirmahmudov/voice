#!/usr/bin/env bash
# Backend uchun uchidan-uchiga (end-to-end) smoke test.
# Talab: backend http://localhost:8000 da ishlab turishi kerak.
# Ishga tushirish:  bash scripts/smoke_test.sh
set -euo pipefail

BASE="http://localhost:8000/api/v1"
ADMIN_EMAIL="admin@voice.local"
ADMIN_PASS="admin12345"

say() { printf "\n\033[1;36m== %s ==\033[0m\n" "$1"; }

say "1) Health"
curl -s http://localhost:8000/health; echo

say "2) Super admin login"
SA_TOKEN=$(curl -s -X POST "$BASE/auth/login" \
  -d "username=$ADMIN_EMAIL&password=$ADMIN_PASS" | python -c "import sys,json;print(json.load(sys.stdin)['access_token'])")
echo "token: ${SA_TOKEN:0:20}..."

say "3) Kompaniya + admin yaratish"
curl -s -X POST "$BASE/companies" -H "Authorization: Bearer $SA_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Do'\''kon","admin_email":"dokon@test.uz","admin_password":"dokon123","admin_full_name":"Do'\''kon Egasi"}'
echo

say "4) Do'kon admin login"
CA_TOKEN=$(curl -s -X POST "$BASE/auth/login" \
  -d "username=dokon@test.uz&password=dokon123" | python -c "import sys,json;print(json.load(sys.stdin)['access_token'])")
echo "token: ${CA_TOKEN:0:20}..."

say "5) Qurilma yaratish (token qaytadi)"
DEV_JSON=$(curl -s -X POST "$BASE/devices" -H "Authorization: Bearer $CA_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Kassa-1","platform":"windows","schedule":{"timezone":"Asia/Tashkent","windows":[{"days":[1,2,3,4,5],"start":"09:00","end":"18:00"}]}}')
echo "$DEV_JSON"
DEV_TOKEN=$(echo "$DEV_JSON" | python -c "import sys,json;print(json.load(sys.stdin)['device_token'])")

say "6) Agent config olish (X-Device-Token)"
curl -s "$BASE/agent/config" -H "X-Device-Token: $DEV_TOKEN"; echo

say "7) Test audio yuklash"
# Eslatma: git-bash'da curl aslida Windows curl — POSIX /tmp yo'lini o'qiy olmaydi.
# Shu sabab test faylni joriy papkada yaratamiz.
TMP="./_smoke_test.opus"
head -c 2048 /dev/urandom > "$TMP"
curl -s -X POST "$BASE/agent/upload" -H "X-Device-Token: $DEV_TOKEN" \
  -F "file=@${TMP};type=audio/ogg" \
  -F "started_at=2026-06-26T14:00:00+05:00" \
  -F "ended_at=2026-06-26T14:30:00+05:00" \
  -F "duration_sec=1800" -F "fmt=opus"
echo
rm -f "$TMP"

say "8) Yozuvlar ro'yxati"
curl -s "$BASE/recordings" -H "Authorization: Bearer $CA_TOKEN"; echo

say "TUGADI ✅"
