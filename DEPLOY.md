# Serverга Joylashtirish (Deploy)

To'liq tizimni o'z serveringizga bitta buyruq bilan ko'tarish.

## Talablar
- Linux server (Ubuntu 22.04+ tavsiya)
- Docker + Docker Compose
- (Ixtiyoriy) domen va TLS sertifikati

## 1. Kodni serverга ko'chiring
```bash
git clone <repo>  # yoki fayllarni yuklang
cd voice
```

## 2. `.env` ni sozlang
```bash
cp .env.example .env
nano .env
```
Albatta o'zgartiring:
- `SECRET_KEY` — uzun tasodifiy satr (`openssl rand -hex 32`)
- `POSTGRES_PASSWORD`, `MINIO_SECRET_KEY` — kuchli parollar
- `FIRST_SUPERADMIN_EMAIL`, `FIRST_SUPERADMIN_PASSWORD`
- `TELEGRAM_BOT_TOKEN` — BotFather'dan (ixtiyoriy)

## 3. Ishga tushiring
```bash
docker compose -f docker-compose.prod.yml up --build -d
```
Bu ko'taradi: PostgreSQL, Redis, MinIO, backend, web panel, Telegram bot, Nginx.

Tekshirish:
```bash
curl http://localhost/health
```
Panel: `http://SERVER_IP/` · super admin `.env`'dagi ma'lumot bilan kiradi.

## 4. (Tavsiya) HTTPS / TLS
1. Domeningizni server IP'ga yo'naltiring.
2. Sertifikat oling (Let's Encrypt):
   ```bash
   certbot certonly --standalone -d sizning-domeningiz.uz
   ```
3. Sertifikatlarni `nginx/certs/` ga qo'ying (`fullchain.pem`, `privkey.pem`).
4. `nginx/nginx.conf` dagi 443 blokini yoqing va `server_name`'ni kiriting.
5. `docker compose -f docker-compose.prod.yml restart nginx`

## 5. Agentlarni ulang
- **Windows:** `agents/windows` — `agent.json`'da `serverBaseUrl`'ni `http(s)://domeningiz`,
  tokenni paneldan oling. `VoiceAgent.exe --install-startup`.
- **Android:** `agents/android` — Android Studio'da build qilib telefonga o'rnating,
  ilovada server manzili + tokenni kiriting.

## Boshqaruv
```bash
docker compose -f docker-compose.prod.yml ps        # holat
docker compose -f docker-compose.prod.yml logs -f backend
docker compose -f docker-compose.prod.yml down       # to'xtatish
```

## Zaxira (backup)
Muhim ma'lumot `./data/` ichida (postgres, minio). Muntazam zaxiralang:
```bash
tar czf backup-$(date +%F).tar.gz data/
```

## Xavfsizlik eslatmasi
- `.env` hech qachon git'ga kirmasin (allaqachon `.gitignore`'da).
- TLS'ni yoqing (audio maxfiy ma'lumot).
- ⚖️ Xodimlarni audio yozuv haqida **xabardor qiling** (huquqiy talab).
