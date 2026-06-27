"""
Voice Platform — Telegram bot (aiogram 3).

Vazifasi (faqat bildirishnoma + so'rov, audio yubormaydi):
  /start        — salom va ko'rsatma
  /link KOD     — chatni kompaniyaga bog'lash (kod panelда ko'rsatiladi)
  /status       — qurilmalar online/offline holati
  /today        — bugungi yozuvlar soni
  /help         — yordam
Fon: qurilma offline bo'lganda kompaniya chatiga ogohlantirish yuboradi.

Backend bilan bitta ma'lumotlar bazasini ulashadi (modellarni qayta ishlatadi).
"""
import asyncio
import logging
import os
import sys
from datetime import datetime, timedelta, timezone

# Backend modullarini import qilish uchun yo'lni qo'shamiz
BACKEND_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "backend")
sys.path.insert(0, BACKEND_DIR)

from aiogram import Bot, Dispatcher  # noqa: E402
from aiogram.filters import Command, CommandObject  # noqa: E402
from aiogram.types import Message  # noqa: E402
from sqlalchemy import func, select  # noqa: E402

from app.config import settings  # noqa: E402
from app.database import AsyncSessionLocal  # noqa: E402
from app.models.company import Company  # noqa: E402
from app.models.device import Device  # noqa: E402
from app.models.enums import DeviceStatus  # noqa: E402
from app.models.recording import Recording  # noqa: E402

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("bot")

dp = Dispatcher()

# Offline ogohlantirish yuborilgan qurilmalar (takror yubormaslik uchun)
_alerted: set[int] = set()


@dp.message(Command("start"))
async def cmd_start(message: Message):
    await message.answer(
        "👋 Salom! Bu — Voice Monitoring bildirishnoma boti.\n\n"
        "Chatni biznesingizga bog'lash uchun panelдаги kodni yuboring:\n"
        "<code>/link KOD</code>\n\n"
        "So'ng /status va /today buyruqlaridan foydalanishingiz mumkin.",
        parse_mode="HTML",
    )


@dp.message(Command("help"))
async def cmd_help(message: Message):
    await message.answer(
        "Buyruqlar:\n"
        "/link KOD — chatni biznesga bog'lash\n"
        "/status — qurilmalar holati\n"
        "/today — bugungi yozuvlar\n\n"
        "Bog'langach: yangi audio avtomatik shu chatga keladi, "
        "har kuni 20:00 da kunlik hisobot yuboriladi."
    )


@dp.message(Command("link"))
async def cmd_link(message: Message, command: CommandObject):
    code = (command.args or "").strip().upper()
    if not code:
        await message.answer("Kodni kiriting: <code>/link KOD</code>", parse_mode="HTML")
        return
    async with AsyncSessionLocal() as db:
        res = await db.execute(
            select(Company).where(Company.telegram_link_code == code)
        )
        company = res.scalar_one_or_none()
        if not company:
            await message.answer("❌ Bunday kod topilmadi. Panelдан tekshiring.")
            return
        company.telegram_chat_id = str(message.chat.id)
        await db.commit()
    await message.answer(
        f"✅ Chat \"{company.name}\" biznesiga bog'landi.\n"
        f"Endi qurilma offline bo'lsa shu yerga xabar keladi."
    )


async def _company_for_chat(db, chat_id: int) -> Company | None:
    res = await db.execute(
        select(Company).where(Company.telegram_chat_id == str(chat_id))
    )
    return res.scalar_one_or_none()


@dp.message(Command("status"))
async def cmd_status(message: Message):
    async with AsyncSessionLocal() as db:
        company = await _company_for_chat(db, message.chat.id)
        if not company:
            await message.answer("Chat bog'lanmagan. <code>/link KOD</code>", parse_mode="HTML")
            return
        res = await db.execute(
            select(Device).where(Device.company_id == company.id).order_by(Device.id)
        )
        devices = res.scalars().all()
        if not devices:
            await message.answer("Qurilma yo'q.")
            return
        lines = [f"📟 <b>{company.name}</b> — qurilmalar:"]
        for d in devices:
            icon = "🟢" if d.status == DeviceStatus.online else "🔴"
            seen = d.last_seen.strftime("%Y-%m-%d %H:%M") if d.last_seen else "—"
            lines.append(f"{icon} {d.name} ({d.platform.value}) · oxirgi: {seen}")
        await message.answer("\n".join(lines), parse_mode="HTML")


@dp.message(Command("today"))
async def cmd_today(message: Message):
    async with AsyncSessionLocal() as db:
        company = await _company_for_chat(db, message.chat.id)
        if not company:
            await message.answer("Chat bog'lanmagan. <code>/link KOD</code>", parse_mode="HTML")
            return
        start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
        total = await db.scalar(
            select(func.count())
            .select_from(Recording)
            .where(Recording.company_id == company.id, Recording.created_at >= start)
        )
        await message.answer(f"📊 Bugun yangi yozuvlar: <b>{total or 0}</b>", parse_mode="HTML")


async def offline_notifier(bot: Bot):
    """Har 2 daqiqada offline qurilmalarni tekshirib, kompaniya chatiga ogohlantiradi."""
    while True:
        try:
            async with AsyncSessionLocal() as db:
                res = await db.execute(
                    select(Device, Company)
                    .join(Company, Device.company_id == Company.id)
                    .where(
                        Device.status == DeviceStatus.offline,
                        Device.is_enabled.is_(True),
                        Company.telegram_chat_id.isnot(None),
                    )
                )
                offline_now = set()
                for device, company in res.all():
                    offline_now.add(device.id)
                    if device.id in _alerted:
                        continue
                    _alerted.add(device.id)
                    try:
                        await bot.send_message(
                            int(company.telegram_chat_id),
                            f"🔴 Qurilma <b>{device.name}</b> offline bo'ldi.",
                            parse_mode="HTML",
                        )
                    except Exception as exc:  # noqa: BLE001
                        logger.warning("xabar yuborilmadi: %s", exc)
                # Online bo'lganlarni alert ro'yxatidan tozalaymiz
                _alerted.intersection_update(offline_now)
        except Exception as exc:  # noqa: BLE001
            logger.warning("notifier xato: %s", exc)
        await asyncio.sleep(120)


TASHKENT = timezone(timedelta(hours=5))
_report_sent_date: str | None = None


async def daily_report_loop(bot: Bot):
    """Har kuni settings.DAILY_REPORT_HOUR (Toshkent) da kompaniyalarga hisobot yuboradi."""
    global _report_sent_date
    while True:
        try:
            now = datetime.now(TASHKENT)
            today = now.date().isoformat()
            if now.hour == settings.DAILY_REPORT_HOUR and _report_sent_date != today:
                _report_sent_date = today
                await _send_daily_reports(bot, now)
        except Exception as exc:  # noqa: BLE001
            logger.warning("daily_report xato: %s", exc)
        await asyncio.sleep(60)


async def _send_daily_reports(bot: Bot, now: datetime):
    day_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    async with AsyncSessionLocal() as db:
        companies = (
            await db.execute(select(Company).where(Company.telegram_chat_id.isnot(None)))
        ).scalars().all()
        for company in companies:
            devices = (
                await db.execute(select(Device).where(Device.company_id == company.id))
            ).scalars().all()
            online = sum(1 for d in devices if d.status == DeviceStatus.online)
            total_rec = await db.scalar(
                select(func.count()).select_from(Recording).where(
                    Recording.company_id == company.id,
                    Recording.created_at >= day_start.astimezone(timezone.utc),
                )
            )
            text = (
                f"📊 <b>Kunlik hisobot</b> — {company.name}\n"
                f"📅 {now.strftime('%Y-%m-%d')}\n\n"
                f"🎧 Bugungi yozuvlar: <b>{total_rec or 0}</b>\n"
                f"📟 Qurilmalar: {len(devices)} ta (🟢 {online} online, 🔴 {len(devices) - online} offline)"
            )
            try:
                await bot.send_message(int(company.telegram_chat_id), text, parse_mode="HTML")
            except Exception as exc:  # noqa: BLE001
                logger.warning("hisobot yuborilmadi: %s", exc)


async def main():
    token = settings.TELEGRAM_BOT_TOKEN
    if not token:
        logger.error("TELEGRAM_BOT_TOKEN belgilanmagan. .env'ga qo'shing.")
        return
    bot = Bot(token=token)
    asyncio.create_task(offline_notifier(bot))
    asyncio.create_task(daily_report_loop(bot))
    logger.info("Bot ishga tushdi")
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
