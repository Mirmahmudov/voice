# Voice Platform — Telegram bot

Bildirishnoma boti (audio yubormaydi — faqat holat va ogohlantirish).

## Sozlash
1. [@BotFather](https://t.me/BotFather) dan bot yarating va **token** oling.
2. Loyiha ildizidagi `.env`'ga qo'shing:
   ```
   TELEGRAM_BOT_TOKEN=123456:ABC...
   ```
3. Kutubxonalar:
   ```bash
   pip install -r bot/requirements.txt
   ```

## Ishga tushirish
Bot backend bilan **bitta ma'lumotlar bazasi**dan foydalanadi, shuning uchun bir xil
`DATABASE_URL` bilan ishga tushiriladi.

Dev (SQLite):
```bash
DATABASE_URL="sqlite+aiosqlite:///./data/dev.db" python bot/bot.py
```
Production (Postgres): `.env`'dagi POSTGRES_* ishlatiladi (DATABASE_URL bermasangiz).

## Buyruqlar
| Buyruq | Vazifa |
|---|---|
| `/start` | Salom + ko'rsatma |
| `/link KOD` | Chatni biznesga bog'lash (kod panelда) |
| `/status` | Qurilmalar online/offline |
| `/today` | Bugungi yozuvlar soni |

## Oqim
1. Biznes admini panelда **Telegram kod**ini ko'radi.
2. Telegram'da botga `/link KOD` yuboradi → chat biznesga bog'lanadi.
3. Qurilma offline bo'lsa — bot avtomatik ogohlantiradi.
