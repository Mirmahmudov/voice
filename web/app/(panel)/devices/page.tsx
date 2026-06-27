"use client";

import { useEffect, useState } from "react";
import {
  createDevice,
  deleteDevice,
  Device,
  DeviceCreated,
  getDevices,
  Platform,
  rotateToken,
  updateDevice,
} from "@/lib/api";

const WEEKDAYS = [
  { v: 1, l: "Du" },
  { v: 2, l: "Se" },
  { v: 3, l: "Ch" },
  { v: 4, l: "Pa" },
  { v: 5, l: "Ju" },
  { v: 6, l: "Sh" },
  { v: 7, l: "Ya" },
];

function StatusBadge({ d }: { d: Device }) {
  const map: Record<string, string> = {
    online: "bg-green-100 text-green-700",
    offline: "bg-gray-100 text-gray-500",
    disabled: "bg-red-100 text-red-700",
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs ${map[d.status]}`}>
      {d.status}
    </span>
  );
}

export default function DevicesPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [created, setCreated] = useState<DeviceCreated | null>(null);

  // Forma holati
  const [name, setName] = useState("");
  const [platform, setPlatform] = useState<Platform>("android");
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("18:00");
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);

  async function load() {
    setLoading(true);
    try {
      setDevices(await getDevices());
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

  function toggleDay(v: number) {
    setDays((d) => (d.includes(v) ? d.filter((x) => x !== v) : [...d, v].sort()));
  }

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      const schedule = {
        timezone: "Asia/Tashkent",
        windows: [{ days, start, end }],
      };
      const dev = await createDevice({ name, platform, schedule });
      setCreated(dev);
      setShowForm(false);
      setName("");
      await load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function onToggleEnable(d: Device) {
    await updateDevice(d.id, { is_enabled: !d.is_enabled });
    await load();
  }
  async function onDelete(d: Device) {
    if (!confirm(`"${d.name}" qurilmasi o'chirilsinmi?`)) return;
    await deleteDevice(d.id);
    await load();
  }
  async function onRotate(d: Device) {
    const dev = await rotateToken(d.id);
    setCreated(dev);
  }

  return (
    <div className="max-w-5xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Qurilmalar</h1>
        <button
          onClick={() => setShowForm((s) => !s)}
          className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
        >
          + Qurilma qo'shish
        </button>
      </div>

      {err && (
        <div className="bg-red-50 text-red-700 text-sm rounded-lg px-3 py-2 mb-4">
          {err}
        </div>
      )}

      {created && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6">
          <div className="font-medium text-amber-800 mb-1">
            Qurilma tokeni (faqat bir marta ko'rsatiladi!)
          </div>
          <div className="text-sm text-gray-600 mb-2">
            "{created.name}" uchun tokenni agentga kiriting:
          </div>
          <code className="block bg-white border rounded-lg px-3 py-2 text-sm break-all select-all">
            {created.device_token}
          </code>
          <button
            onClick={() => setCreated(null)}
            className="text-amber-700 text-sm mt-2 hover:underline"
          >
            Yopish
          </button>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={onCreate}
          className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 mb-6 space-y-4"
        >
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium">Nomi</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Kassa-1"
                className="w-full border rounded-lg px-3 py-2 mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Platforma</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as Platform)}
                className="w-full border rounded-lg px-3 py-2 mt-1"
              >
                <option value="android">Android</option>
                <option value="windows">Windows</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-sm font-medium">Ish kunlari</label>
            <div className="flex gap-2 mt-1">
              {WEEKDAYS.map((d) => (
                <button
                  type="button"
                  key={d.v}
                  onClick={() => toggleDay(d.v)}
                  className={`px-3 py-1.5 rounded-lg text-sm border ${
                    days.includes(d.v)
                      ? "bg-brand-600 text-white border-brand-600"
                      : "bg-white text-gray-600"
                  }`}
                >
                  {d.l}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium">Boshlanish</label>
              <input
                type="time"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Tugash</label>
              <input
                type="time"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 mt-1"
              />
            </div>
          </div>
          <button className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg text-sm font-medium">
            Yaratish
          </button>
        </form>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left">
            <tr>
              <th className="px-4 py-3">Nomi</th>
              <th className="px-4 py-3">Platforma</th>
              <th className="px-4 py-3">Holat</th>
              <th className="px-4 py-3">Oxirgi faollik</th>
              <th className="px-4 py-3">Amallar</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                  Yuklanmoqda…
                </td>
              </tr>
            ) : devices.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                  Hali qurilma yo'q
                </td>
              </tr>
            ) : (
              devices.map((d) => (
                <tr key={d.id} className="border-t">
                  <td className="px-4 py-3 font-medium">{d.name}</td>
                  <td className="px-4 py-3">{d.platform}</td>
                  <td className="px-4 py-3">
                    <StatusBadge d={d} />
                    {!d.is_enabled && (
                      <span className="ml-2 text-xs text-red-500">o'chirilgan</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {d.last_seen
                      ? new Date(d.last_seen).toLocaleString("uz")
                      : "—"}
                  </td>
                  <td className="px-4 py-3 space-x-3">
                    <button
                      onClick={() => onToggleEnable(d)}
                      className="text-brand-600 hover:underline"
                    >
                      {d.is_enabled ? "O'chirish" : "Yoqish"}
                    </button>
                    <button
                      onClick={() => onRotate(d)}
                      className="text-amber-600 hover:underline"
                    >
                      Token yangilash
                    </button>
                    <button
                      onClick={() => onDelete(d)}
                      className="text-red-600 hover:underline"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
