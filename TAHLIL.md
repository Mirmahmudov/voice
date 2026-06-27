# Voice Recorder Platform — Mukammal Texnik Tahlil

> Holat: Tahlil bosqichi (kod yozishdan oldin)
> Sana: 2026-06-26
> Team lead tahlili

---

## 1. Loyihaning yakuniy ko'lami (scope)

**Maqsad:** Do'kon egalari xodimlarining suhbatlarini sifat nazorati uchun yozib oladigan,
markaziy serverga yuboradigan va web panel orqali tinglashga imkon beradigan tizim.

**Hozircha KIRMAYDI:** AI transkript, tahlil, emotion, diarization. (Kelajakda qo'shish mumkin —
arxitektura buni hisobga olib quriladi.)

**Asosiy qaror jadvali (sizning javoblaringiz asosida):**

| Mavzu | Qaror |
|---|---|
| Platformalar | **Android + Windows** |
| Ma'lumot oqimi | **O'z serverim + Web panel + Telegram bildirishnoma** |
| Ko'lam | **SaaS (ko'p mijoz / multi-tenant)** |
| Yozish rejimi | **Jadval bo'yicha** (ish soatlari) |
| Hosting | **O'z serveringiz** (self-hosted) |
| Saqlash muddati | **Cheksiz** (sozlanadigan qilamiz) |
| Audio format | **Opus, mono, ~32–48 kbps** (~15–25 MB/soat) |
| Qurilma ulash | **Panelda qo'lda qo'shish** (token bilan) |

**Huquqiy poydevor:** Xodimlar yozuv olib borilishidan xabardor qilinishi shart (do'konda e'lon +
ish shartnomasida band). Bu mahsulotning qonuniy ishlashi uchun majburiy shart.

---

## 2. Umumiy arxitektura

```
┌─────────────────┐         ┌─────────────────┐
│  ANDROID AGENT  │         │  WINDOWS AGENT  │
│  (Kotlin)       │         │  (.NET / C#)    │
│  - Foreground   │         │  - System Tray  │
│    Service      │         │  - WASAPI yozish│
│  - Jadval       │         │  - Jadval       │
│  - Opus encode  │         │  - Opus encode  │
│  - Offline queue│         │  - Offline queue│
└────────┬────────┘         └────────┬────────┘
         │   HTTPS (TLS)             │
         │   token + audio upload    │
         └─────────────┬─────────────┘
                       ▼
         ┌──────────────────────────────┐
         │        BACKEND (FastAPI)      │
         │  - Auth (JWT + device token)  │
         │  - Upload (chunked/resumable) │
         │  - Multi-tenant REST API      │
         │  - Remote config / jadval     │
         └───┬─────────┬─────────┬───────┘
             ▼         ▼         ▼
      ┌──────────┐ ┌──────┐ ┌─────────┐
      │PostgreSQL│ │Redis │ │  MinIO  │
      │(metadata)│ │(cache│ │ (audio  │
      │          │ │ queue│ │  fayllar)│
      └──────────┘ └──────┘ └─────────┘
             │                   ▲
             ▼                   │
   ┌──────────────────┐   ┌──────────────┐
   │   WEB PANEL      │   │ TELEGRAM BOT │
   │   (Next.js)      │   │  (aiogram)   │
   │  - Login/rollar  │   │ - Bildirish  │
   │  - Qurilmalar    │   │ - Kunlik     │
   │  - Audio player  │   │   hisobot    │
   │  - Filtrlar      │   │ - Offline    │
   └──────────────────┘   │   ogohlantir │
                          └──────────────┘
```

Hammasi bitta serverda **Docker Compose** orqali ishlaydi, oldida **Nginx** (TLS terminatsiya).

---

## 3. Texnologiya stacki (tanlov va asoslash)

| Komponent | Tanlov | Nega |
|---|---|---|
| **Backend** | **FastAPI (Python)** | Async, tez yoziladi, fayl upload va REST uchun ideal. Kelajakdagi AI (Whisper/GPT) ham Python — bitta ekotizim. |
| **DB** | **PostgreSQL** | Multi-tenant ma'lumot, ishonchli, JSON ham qo'llaydi. |
| **Cache/Queue** | **Redis** | Sessiya, rate-limit, yengil navbat. |
| **Object storage** | **MinIO** | S3-mos, **self-hosted** — "o'z serverim" uchun aynan mos. Audio fayllar shu yerda. |
| **Web panel** | **Next.js + React + Tailwind** | Zamonaviy, SSR, auth qulay, audio player oson. |
| **Android agent** | **Native Kotlin** | Foreground Service ishonchliligi kritik. Flutter agressiv OEM'larda fonda beqaror — native to'g'ri tanlov. |
| **Windows agent** | **.NET 8 (C#) tray app** | Windows audio (WASAPI) birinchi darajali. Electron'dan ancha yengil va barqaror. |
| **Telegram bot** | **aiogram (Python)** | Backend bilan bir til. Faqat bildirishnoma uchun. |
| **Infra** | **Docker Compose + Nginx + Let's Encrypt/self-signed TLS** | Bitta serverda oson deploy. |

---

## 4. Ma'lumotlar bazasi modeli (multi-tenant)

Yagona DB, har jadvalda `company_id` orqali tenant ajratish (eng oddiy va ishonchli SaaS modeli).

- **companies** — `id, name, created_at` (tenant)
- **users** — `id, company_id, email, password_hash, role, created_at`
  - rollar: `super_admin` (siz), `company_admin`, `manager`, `viewer`
- **branches** — `id, company_id, name` (filiallar — kelajak uchun tayyor)
- **devices** — `id, company_id, branch_id, name, platform(android|windows), device_token,
  status(online|offline), last_seen, schedule(jsonb), config(jsonb), created_at`
- **recordings** — `id, device_id, company_id, storage_key, started_at, ended_at,
  duration_sec, size_bytes, format, status(uploaded|deleted), created_at`
- **audit_logs** — `id, company_id, user_id, action, ip, meta(jsonb), created_at`

---

## 5. Komponentlar batafsil

### 5.1 Android Agent (Kotlin)
- **Foreground Service** + doimiy notification (tizim o'ldirmasligi uchun)
- Battery optimization istisno so'rovi
- **Boot receiver** — telefon qayta yoqilganda avtomatik ishga tushadi
- **Jadval bo'yicha yozish** (server config: ish soatlari, masalan 09:00–18:00)
- **Opus encode** (mono, 32–48 kbps), 30 daqiqalik segmentlar
- **Offline queue** — internet yo'q bo'lsa kesh saqlanadi, tiklanganda navbat bilan yuklanadi
- **WorkManager** — upload va heartbeat (qurilma "tirik"ligini bildiradi)
- Muvaffaqiyatli upload (HTTP 200) → lokal fayl o'chiriladi

### 5.2 Windows Agent (.NET / C#)
- **System Tray** ilova (avtomatik startup, boot'da ishga tushadi)
- **WASAPI** orqali mikrofon yozish → Opus encode
- Android bilan bir xil mantiq: jadval, segment, offline queue, heartbeat, upload

### 5.3 Backend (FastAPI)
- **Auth:** panel foydalanuvchilari uchun JWT; agentlar uchun `device_token` (qaytarib olinadigan)
- **Upload endpoint:** chunked/resumable (katta fayl, beqaror internet uchun)
- **Multi-tenant REST API:** har so'rovda tenant izolyatsiyasi
- **Remote config:** qurilma jadvali va sozlamalarini serverdan boshqarish
- **Retention worker:** sozlangan muddatdan keyin avtomatik tozalash (default: cheksiz)

### 5.4 Web Panel (Next.js)
- Login + rollar
- Qurilmalar ro'yxati (online/offline, oxirgi faollik)
- Yozuvlar ro'yxati + **filtrlar** (sana, qurilma, filial)
- **Audio player** (to'g'ridan-to'g'ri tinglash, yuklab olish)
- Qurilma qo'shish (token generatsiya), jadval sozlash

### 5.5 Telegram Bot (aiogram)
- Yangi yozuv keldi / qurilma offline bo'lib qoldi — bildirishnoma
- Kunlik hisobot (nechta yozuv, qaysi qurilmalar faol)
- Admin buyruqlari (status)

---

## 6. Asosiy ish oqimi

1. Admin web panelda qurilma yaratadi → **device_token** chiqadi.
2. Token qurilmadagi agentga kiritiladi → agent serverga ro'yxatdan o'tadi.
3. Agent serverdan **jadval/config** oladi.
4. Ish soatida agent yozadi → 30 daq segment → **Opus** → lokal kesh.
5. Internet bor: segment serverga **yuklanadi** (chunked). Yo'q: navbatda kutadi.
6. Backend faylni **MinIO**'ga, metadatani **PostgreSQL**'ga yozadi.
7. **Telegram bot** bildirishnoma yuboradi.
8. Biznes egasi **web panelda** filtrlab tinglaydi.

---

## 7. Xavfsizlik

- **TLS (HTTPS)** — barcha trafik shifrlangan
- **JWT** — panel foydalanuvchilari
- **Device token** — har qurilmaga alohida, qaytarib olinadigan
- **Tenant izolyatsiya** — `company_id` hamma joyda
- **Role-based access** — super_admin / company_admin / manager / viewer
- **Audit log** — kim nima qildi
- **AES-256 at-rest** (MinIO SSE) — ixtiyoriy, audio shifrlangan saqlash

---

## 8. Xatarlar va yechimlar

| Xatar | Yechim |
|---|---|
| Android OEM (Xiaomi/Huawei) fondagi ilovani o'ldiradi | Foreground Service + notification + battery exemption + boot receiver + WorkManager qayta tiklash |
| **Cheksiz saqlash → disk to'ladi** | Disk monitoringi + sozlanadigan retention (default cheksiz, lekin ogohlantirish bilan) + Opus siqish |
| Self-hosted server: TLS, backup, uptime | Docker + Nginx + Let's Encrypt + avtomatik DB backup skripti |
| Mobil internetda katta upload | Chunked/resumable upload + "faqat WiFi" opsiyasi (sozlanadigan) |
| Vaqt zonasi / timestamp chalkashligi | Hamma joyda UTC saqlash + qurilma timezone alohida |
| Windows: boot'da ishga tushish, ruxsatlar | Startup regist. + tray, kerak bo'lsa Windows Service |

---

## 9. Bosqichli reja (roadmap)

- **Faza 0 — Poydevor:** Docker infra (Postgres, Redis, MinIO), FastAPI skeleton, DB schema, auth.
- **Faza 1 — Backend MVP:** qurilma ro'yxati, upload endpoint, recordings API, multi-tenant, JWT.
- **Faza 2 — Android agent:** foreground yozish, jadval, Opus, offline queue, upload, heartbeat.
- **Faza 3 — Web panel:** login, qurilmalar, yozuvlar, audio player, filtrlar.
- **Faza 4 — Windows agent:** tray ilova, yozish, upload.
- **Faza 5 — Telegram bot:** bildirishnoma, kunlik hisobot.
- **Faza 6 — Sayqal:** remote config, retention sozlamalari, audit log, xavfsizlik hardening.

---

## 10. Ochiq savollar (kod boshlashdan oldin)

1. **Segment uzunligi** 30 daqiqa to'g'rimi, yoki boshqa (masalan 15/60 daq)?
2. **Panel tili** — O'zbek? (Rus/Ingliz ham kerakmi?)
3. **Domen/IP** — server uchun domen bormi (TLS sertifikat uchun), yoki IP + self-signed?
4. **Boshlash nuqtasi** — Faza 0+1 (Backend poydevor) dan boshlaymizmi? (Tavsiyam: ha.)
