"use client";

import { useEffect, useState } from "react";
import AudioPlayer from "@/components/AudioPlayer";
import {
  deleteRecording,
  Device,
  getDevices,
  getRecording,
  getRecordings,
  Recording,
} from "@/lib/api";

function fmtBytes(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}
function fmtDur(s: number) {
  const m = Math.floor(s / 60);
  const sec = Math.round(s % 60);
  return `${m}:${String(sec).padStart(2, "0")}`;
}

export default function RecordingsPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [items, setItems] = useState<Recording[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  // Filtrlar
  const [deviceId, setDeviceId] = useState<string>("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Tinglanayotgan yozuv
  const [playUrl, setPlayUrl] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<number | null>(null);

  async function load() {
    setLoading(true);
    try {
      const data = await getRecordings({
        device_id: deviceId ? Number(deviceId) : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        limit: 100,
      });
      setItems(data.items);
      setTotal(data.total);
      setErr(null);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    getDevices().then(setDevices).catch(() => {});
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const deviceName = (id: number) =>
    devices.find((d) => d.id === id)?.name || `#${id}`;

  async function onPlay(r: Recording) {
    if (playingId === r.id) {
      setPlayingId(null);
      setPlayUrl(null);
      return;
    }
    const full = await getRecording(r.id);
    setPlayUrl(full.play_url);
    setPlayingId(r.id);
  }

  async function onDelete(r: Recording) {
    if (!confirm("Yozuv o'chirilsinmi?")) return;
    await deleteRecording(r.id);
    if (playingId === r.id) {
      setPlayingId(null);
      setPlayUrl(null);
    }
    await load();
  }

  return (
    <div className="max-w-6xl">
      <h1 className="text-2xl font-bold mb-6">Yozuvlar</h1>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 mb-6 flex flex-wrap items-end gap-4">
        <div>
          <label className="text-sm font-medium block mb-1">Qurilma</label>
          <select
            value={deviceId}
            onChange={(e) => setDeviceId(e.target.value)}
            className="border rounded-lg px-3 py-2 text-sm"
          >
            <option value="">Barchasi</option>
            {devices.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-sm font-medium block mb-1">Dan</label>
          <input
            type="datetime-local"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="border rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="text-sm font-medium block mb-1">Gacha</label>
          <input
            type="datetime-local"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="border rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <button
          onClick={load}
          className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
        >
          Filtrlash
        </button>
        <div className="text-sm text-gray-400 ml-auto">Jami: {total}</div>
      </div>

      {err && (
        <div className="bg-red-50 text-red-700 text-sm rounded-lg px-3 py-2 mb-4">
          {err}
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left">
            <tr>
              <th className="px-4 py-3">Qurilma</th>
              <th className="px-4 py-3">Boshlanish</th>
              <th className="px-4 py-3">Davomiyligi</th>
              <th className="px-4 py-3">Hajmi</th>
              <th className="px-4 py-3">Tinglash</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                  Yuklanmoqda…
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                  Yozuv topilmadi
                </td>
              </tr>
            ) : (
              items.map((r) => (
                <tr key={r.id} className="border-t align-middle">
                  <td className="px-4 py-3 font-medium">
                    {deviceName(r.device_id)}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {new Date(r.started_at).toLocaleString("uz")}
                  </td>
                  <td className="px-4 py-3">{fmtDur(r.duration_sec)}</td>
                  <td className="px-4 py-3">{fmtBytes(r.size_bytes)}</td>
                  <td className="px-4 py-3">
                    {playingId === r.id && playUrl ? (
                      <AudioPlayer playUrl={playUrl} />
                    ) : (
                      <button
                        onClick={() => onPlay(r)}
                        className="text-brand-600 hover:underline"
                      >
                        ▶ Tinglash
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => onDelete(r)}
                      className="text-red-600 hover:underline"
                    >
                      O'chirish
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
