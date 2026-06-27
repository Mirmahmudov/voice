# Voice Agent — Android (Kotlin)

Do'kon xodimi telefonidagi mikrofondan jadval bo'yicha audio yozib, markaziy serverga
yuboruvchi agent.

## Imkoniyatlar
- 🎙️ Mikrofon yozish (MediaRecorder, **AAC** mono ~32 kbps — ixcham, barcha qurilmalarda)
- 🛡️ **Foreground Service** + doimiy bildirishnoma (tizim o'chirmasligi uchun)
- 🗓️ **Jadval bo'yicha** yozish (serverdan keladigan ish soatlari)
- ✂️ Segmentlash (server `segment_seconds`, **paneldan sozlanadi**)
- 📦 **Offline navbat** — internet yo'q bo'lsa kesh saqlanadi, tiklanganda yuklanadi
- 💓 Heartbeat — online/offline holati panelда ko'rinadi
- 🔋 Batareya optimizatsiyasidan chiqish so'rovi (fonda uzluksiz ishlash)
- 🔄 Boot receiver — telefon qayta yoqilganda avtomatik ishga tushadi

## Build qilish
Bu loyiha **Android Studio**'da ochiladi (Gradle wrapper jar Studio tomonidan yaratiladi):

1. Android Studio → **Open** → `agents/android` papkasini tanlang.
2. Gradle sync tugashini kuting (kerakli SDK/komponentlar avtomatik yuklanadi).
3. Telefoningizni USB orqali ulang (USB debugging yoqilgan) yoki emulyator.
4. **Run ▶** tugmasini bosing.

APK yasash: **Build → Build Bundle(s)/APK(s) → Build APK(s)**.

> CLI orqali (SDK o'rnatilgan bo'lsa): `./gradlew assembleDebug` →
> `app/build/outputs/apk/debug/app-debug.apk`

## Sozlash (telefonda)
1. Panelда qurilma yarating (platforma: **android**), **device_token**ni oling.
2. Ilovani oching:
   - **Server manzili**: backend manzili (masalan `http://192.168.1.10:8000`).
     Emulyatordan lokal serverga: `http://10.0.2.2:8000`.
   - **Token**: paneldan olingan token.
   - **Saqlash** → **Boshlash**.
3. Mikrofon va bildirishnoma ruxsatlarini bering, batareya optimizatsiyasini o'chiring.

## Eslatma
- Format **AAC (.m4a)** — brauzerda ham bevosita tinglanadi. (Windows agent Opus ishlatadi;
  backend ikkalasini ham qabul qiladi.)
- iOS qo'llab-quvvatlanmaydi (Apple fonda mikrofonni uzluksiz yoqishga ruxsat bermaydi).
- ⚖️ Yozuv olib borilishidan xodimlar **xabardor qilinishi shart**.
