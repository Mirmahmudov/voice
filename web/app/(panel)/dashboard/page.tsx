"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Device, getDevices, getRecordings } from "@/lib/api";

function StatCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string | number;
  icon: string;
  color: string;
}) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 card-hover">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-3xl font-bold text-slate-800">{value}</div>
          <div className="text-sm text-slate-500 mt-1">{label}</div>
        </div>
        <div
          className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl ${color}`}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [recToday, setRecToday] = useState(0);
  const [recTotal, setRecTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const devs = await getDevices();
        setDevices(devs);
        const total = await getRecordings({ limit: 1 });
        setRecTotal(total.total);
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const today = await getRecordings({
          date_from: todayStart.toISOString(),
          limit: 1,
        });
        setRecToday(today.total);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const online = devices.filter((d) => d.status === "online").length;

  return (
    <div className="max-w-6xl">
      <h1 className="text-2xl font-bold mb-1">Bosh sahifa</h1>
      <p className="text-slate-500 mb-6">Tizim umumiy holati</p>

      {loading ? (
        <div className="text-slate-400">Yuklanmoqda…</div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <StatCard
              label="Qurilmalar"
              value={devices.length}
              icon="📱"
              color="bg-indigo-50"
            />
            <StatCard
              label="Online"
              value={online}
              icon="🟢"
              color="bg-green-50"
            />
            <StatCard
              label="Bugungi yozuvlar"
              value={recToday}
              icon="🎙"
              color="bg-amber-50"
            />
            <StatCard
              label="Jami yozuvlar"
              value={recTotal}
              icon="🎧"
              color="bg-purple-50"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
              <h2 className="font-semibold mb-3">Tezkor amallar</h2>
              <div className="space-y-2">
                <Link
                  href="/devices"
                  className="block px-4 py-3 rounded-xl bg-slate-50 hover:bg-indigo-50 hover:text-indigo-700 transition text-sm font-medium"
                >
                  📱 Qurilma qo'shish va boshqarish
                </Link>
                <Link
                  href="/recordings"
                  className="block px-4 py-3 rounded-xl bg-slate-50 hover:bg-indigo-50 hover:text-indigo-700 transition text-sm font-medium"
                >
                  🎧 Yozuvlarni tinglash
                </Link>
                <Link
                  href="/settings"
                  className="block px-4 py-3 rounded-xl bg-slate-50 hover:bg-indigo-50 hover:text-indigo-700 transition text-sm font-medium"
                >
                  ⚙️ Telegram va sozlamalar
                </Link>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
              <h2 className="font-semibold mb-3">Qurilmalar holati</h2>
              {devices.length === 0 ? (
                <p className="text-sm text-slate-400">
                  Hali qurilma yo'q. Qurilmalar bo'limidan qo'shing.
                </p>
              ) : (
                <div className="space-y-2">
                  {devices.slice(0, 5).map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between text-sm"
                    >
                      <span className="font-medium text-slate-700">{d.name}</span>
                      <span
                        className={
                          d.status === "online"
                            ? "text-green-600"
                            : "text-slate-400"
                        }
                      >
                        {d.status === "online" ? "🟢 online" : "🔴 offline"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
