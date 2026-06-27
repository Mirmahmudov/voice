# Voice Agent — Windows (.NET 8 / C#)

Do'kon kompyuteridagi mikrofondan jadval bo'yicha audio yozib, markaziy serverga yuboruvchi agent.

## Imkoniyatlar
- 🎙️ Mikrofon yozish (NAudio / WASAPI), mono
- 🗜️ **Opus siqish** (Ogg, ~24 kbps) — WAV'dan ~10x kichik
- 🗓️ **Jadval bo'yicha** yozish (serverdan keladigan ish soatlari)
- ✂️ Segmentlash (server `segment_seconds`, default 30 daq, **paneldan sozlanadi**)
- 📦 **Offline navbat** — internet yo'q bo'lsa kesh saqlanadi, tiklanganda yuklanadi
- 💓 Heartbeat — qurilma online/offline holati panelда ko'rinadi
- 🔄 Remote config — server sozlamasi har 5 daqiqada yangilanadi
- 🖥️ **System tray** rejimi (`--tray`) — yashirin ishlaydi, tepsi ikonasi bilan
- 🚀 **Avtostart** (`--install-startup`) — Windows yoqilganda o'zi ishga tushadi

## Sozlash va ishga tushirish

1. Panelда qurilma yarating (platforma: **windows**) va **device_token**ni oling.
2. `agent.example.json`'dan `agent.json` nusxasini yarating va tokenni kiriting:
   ```json
   {
     "serverBaseUrl": "http://SERVER_IP:8000",
     "deviceToken": "PANELDAN_OLINGAN_TOKEN",
     "cacheDir": "./cache",
     "heartbeatSeconds": 120,
     "sampleRate": 16000
   }
   ```
3. Build va ishga tushirish:
   ```bash
   cd VoiceAgent
   dotnet run
   ```
   Yoki release exe:
   ```bash
   dotnet publish -c Release -r win-x64 --self-contained -o ../dist
   ../dist/VoiceAgent.exe
   ```

## Ishlash rejimlari
| Buyruq | Vazifa |
|---|---|
| `VoiceAgent.exe` | Konsol rejimi (log ko'rinadi — debug/sinov) |
| `VoiceAgent.exe --tray` | System tray rejimi (yashirin, doimiy ishlash) |
| `VoiceAgent.exe --install-startup` | Avtostart yoqish (Windows yoqilganda --tray bilan) |
| `VoiceAgent.exe --uninstall-startup` | Avtostart o'chirish |
| `VoiceAgent.exe --config <yo'l>` | Boshqa konfiguratsiya fayli |

## Test (qisqa segment bilan)
Panelда qurilma jadvalini bo'sh qoldiring (doimo yozadi) va kompaniya segmentini kichik
qiymatga (masalan 1 daqiqa) qo'yib tez sinang.

## Keyingi qadamlar (ixtiyoriy)
- VAD (faqat ovoz bo'lganda yozish — batareya/joy tejaш)
- Windows Service sifatida o'rnatish (foydalanuvchi kirmasdan ishlash)
