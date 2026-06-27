"use client";

import { useEffect, useState } from "react";
import {
  Company,
  getMe,
  getMyCompany,
  Me,
  telegramUnlink,
  updateCompany,
} from "@/lib/api";

export default function SettingsPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  // Forma
  const [name, setName] = useState("");
  const [segmentMin, setSegmentMin] = useState(30);
  const [retention, setRetention] = useState(0);

  async function load() {
    setLoading(true);
    try {
      const m = await getMe();
      setMe(m);
      if (m.company_id) {
        const c = await getMyCompany();
        setCompany(c);
        setName(c.name);
        setSegmentMin(Math.round(c.segment_seconds / 60));
        setRetention(c.retention_days);
      }
      setErr(null);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);

  async function onSave() {
    if (!company || saving) return;
    setErr(null);
    // Bo'sh/NaN qiymatlarni xavfsiz qiymatga keltiramiz
    const cleanName = name.trim();
    if (!cleanName) {
      setErr("Biznes nomi bo'sh bo'lmasligi kerak");
      return;
    }
    const seg = Number.isFinite(segmentMin) ? Math.round(segmentMin) : 30;
    const ret = Number.isFinite(retention) ? Math.round(retention) : 0;
    setSaving(true);
    try {
      const updated = await updateCompany(company.id, {
        name: cleanName,
        segment_seconds: Math.max(60, seg * 60),
        retention_days: Math.max(0, ret),
      });
      setCompany(updated);
      // Formani serverdan kelgan tasdiqlangan qiymatlar bilan moslaymiz
      setName(updated.name);
      setSegmentMin(Math.round(updated.segment_seconds / 60));
      setRetention(updated.retention_days);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function onUnlink() {
    if (!confirm("Telegram ulanishini uzasizmi? Yangi kod beriladi.")) return;
    try {
      setCompany(await telegramUnlink());
    } catch (e: any) {
      setErr(e.message);
    }
  }

  if (loading) return <div className="text-gray-400">Yuklanmoqda…</div>;

  if (me?.role === "super_admin")
    return (
      <div className="max-w-2xl">
        <h1 className="text-2xl font-bold mb-4">Sozlamalar</h1>
        <div className="bg-white rounded-xl shadow p-6 text-gray-600">
          Siz <b>super admin</b>siz. Kompaniyalar va ularning sozlamalarini
          <b> Kompaniyalar</b> bo'limidan boshqaring.
        </div>
      </div>
    );

  // Faqat yuklash xatosi (forma hali yo'q) butun sahifani egallaydi.
  // Saqlash/unlink xatolari forma ichida ko'rsatiladi.
  if (err && !company)
    return <div className="bg-red-50 text-red-700 rounded-lg px-3 py-2">{err}</div>;
  if (!company)
    return <div className="text-gray-400">Kompaniya topilmadi</div>;

  const connected = !!company.telegram_chat_id;

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Sozlamalar</h1>
        {saved && (
          <span className="text-sm text-green-600 bg-green-50 px-3 py-1 rounded-full">
            ✓ Saqlandi
          </span>
        )}
      </div>

      {/* Biznes sozlamalari */}
      <section className="bg-white rounded-xl shadow p-6 space-y-4">
        <h2 className="font-semibold text-lg">Biznes sozlamalari</h2>

        <div>
          <label className="text-sm font-medium block mb-1">Biznes nomi</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border rounded-lg px-3 py-2"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium block mb-1">
              Yozuv bo'lagi uzunligi (daqiqa)
            </label>
            <input
              type="number"
              min={1}
              value={Number.isNaN(segmentMin) ? "" : segmentMin}
              onChange={(e) =>
                setSegmentMin(e.target.value === "" ? NaN : Number(e.target.value))
              }
              className="w-full border rounded-lg px-3 py-2"
            />
            <p className="text-xs text-gray-400 mt-1">
              Har necha daqiqada bitta audio fayl yaratiladi (default 30).
            </p>
          </div>
          <div>
            <label className="text-sm font-medium block mb-1">
              Saqlash muddati (kun)
            </label>
            <input
              type="number"
              min={0}
              value={Number.isNaN(retention) ? "" : retention}
              onChange={(e) =>
                setRetention(e.target.value === "" ? NaN : Number(e.target.value))
              }
              className="w-full border rounded-lg px-3 py-2"
            />
            <p className="text-xs text-gray-400 mt-1">
              0 = cheksiz. Aks holda shu kundan eski yozuvlar o'chadi.
            </p>
          </div>
        </div>

        {err && (
          <div className="bg-red-50 text-red-700 rounded-lg px-3 py-2 text-sm">
            {err}
          </div>
        )}

        <button
          onClick={onSave}
          disabled={saving}
          className="bg-brand-600 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-5 py-2 rounded-lg text-sm font-medium"
        >
          {saving ? "Saqlanmoqda…" : "Saqlash"}
        </button>
      </section>

      {/* Telegram */}
      <section className="bg-white rounded-xl shadow p-6 space-y-3">
        <h2 className="font-semibold text-lg flex items-center gap-2">
          Telegram bildirishnoma
          {connected ? (
            <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
              ulangan
            </span>
          ) : (
            <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">
              ulanmagan
            </span>
          )}
        </h2>

        {connected ? (
          <>
            <p className="text-sm text-gray-600">
              Telegram chati ulangan. Yangi yozuvlar va kunlik hisobot shu chatga keladi.
            </p>
            <button onClick={onUnlink} className="text-red-600 hover:underline text-sm">
              Ulanishni uzish
            </button>
          </>
        ) : (
          <>
            <p className="text-sm text-gray-600">
              Telegram botni oching va quyidagi buyruqni yuboring:
            </p>
            <code className="block bg-gray-50 border rounded-lg px-3 py-2 text-sm select-all">
              /link {company.telegram_link_code}
            </code>
            <p className="text-xs text-gray-400">
              Kod maxfiy — faqat o'zingiz uchun.
            </p>
          </>
        )}
      </section>

      <p className="text-xs text-gray-400">
        ⚖️ Yozuv olib borilishidan xodimlar xabardor qilinishi shart.
      </p>
    </div>
  );
}
