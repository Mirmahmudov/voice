# Voice Recorder Platform

Do'kon xodimlari suhbatlarini sifat nazorati uchun yozib oluvchi, markaziy serverga
yuboruvchi va web panel orqali tinglashga imkon beruvchi **multi-tenant** platforma.

> ⚖️ **Huquqiy eslatma:** Audio yozuv olib borilishi haqida xodimlar (va kerak bo'lsa
> mijozlar) **xabardor qilinishi shart**. Tizim faqat shu shartda qonuniy ishlatiladi.

## Tarkib

| Papka | Tavsif | Texnologiya | Holat |
|---|---|---|---|
| `backend/` | REST API, auth, upload, multi-tenant | FastAPI + PostgreSQL + Redis + MinIO | ✅ |
| `web/` | Boshqaruv paneli | Next.js + React + Tailwind | ✅ |
| `agents/windows/` | Kompyuter agenti (Opus, tray, avtostart) | .NET 8 / C# | ✅ |
| `agents/android/` | Telefon agenti (Foreground Service, AAC) | Kotlin | ✅ kod tayyor |
| `bot/` | Telegram bildirishnoma | aiogram | ✅ |
| `nginx/` | Reverse proxy + TLS | Nginx | ✅ |

To'liq serverga joylashtirish: [`DEPLOY.md`](./DEPLOY.md)

## Tezkor ishga tushirish (lokal)

```bash
cp .env.example .env      # qiymatlarni tahrirlang
docker compose up --build
```

So'ng:
- API hujjatlari (Swagger): http://localhost:8000/docs
- Health: http://localhost:8000/health
- MinIO konsoli: http://localhost:9001  (login: .env'dagi MINIO_ACCESS_KEY/SECRET_KEY)

Birinchi super admin `.env`'dagi `FIRST_SUPERADMIN_*` qiymatlari bilan avtomatik yaratiladi.

## Asosiy oqim

1. Super admin `POST /companies` orqali biznes va uning adminini yaratadi.
2. Company admin `POST /devices` orqali qurilma qo'shadi → **device_token** chiqadi.
3. Token agentga kiritiladi → agent `GET /agent/config` bilan jadval/sozlamani oladi.
4. Agent ish soatida yozadi → `POST /agent/upload` orqali segmentlarni yuklaydi.
5. Biznes egasi panelda `GET /recordings` orqali filtrlab tinglaydi.

## API qisqacha (prefix: `/api/v1`)

| Metod | Yo'l | Kim |
|---|---|---|
| POST | `/auth/login` | hamma |
| GET | `/auth/me` | foydalanuvchi |
| POST/GET | `/companies` | super_admin |
| POST/GET/PATCH/DELETE | `/devices` | admin/manager |
| GET | `/recordings` | foydalanuvchi |
| GET | `/agent/config` | qurilma (X-Device-Token) |
| POST | `/agent/upload` | qurilma (X-Device-Token) |
| POST | `/agent/heartbeat` | qurilma (X-Device-Token) |

To'liq texnik tahlil: [`TAHLIL.md`](./TAHLIL.md)
