"use client";

import { useEffect, useState } from "react";
import {
  Company,
  createCompany,
  getCompanies,
  updateCompany,
} from "@/lib/api";

export default function CompaniesPage() {
  const [items, setItems] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminName, setAdminName] = useState("");

  async function load() {
    setLoading(true);
    try {
      setItems(await getCompanies());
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

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      await createCompany({
        name,
        admin_email: adminEmail,
        admin_password: adminPassword,
        admin_full_name: adminName || undefined,
      });
      setShowForm(false);
      setName("");
      setAdminEmail("");
      setAdminPassword("");
      setAdminName("");
      await load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function onChangeSegment(c: Company, val: string) {
    const seconds = Math.max(60, Number(val) * 60);
    await updateCompany(c.id, { segment_seconds: seconds });
    await load();
  }

  return (
    <div className="max-w-5xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Kompaniyalar</h1>
        <button
          onClick={() => setShowForm((s) => !s)}
          className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
        >
          + Kompaniya qo'shish
        </button>
      </div>

      {err && (
        <div className="bg-red-50 text-red-700 text-sm rounded-lg px-3 py-2 mb-4">
          {err}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={onCreate}
          className="bg-white rounded-xl shadow p-6 mb-6 grid grid-cols-2 gap-4"
        >
          <div>
            <label className="text-sm font-medium">Kompaniya nomi</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 mt-1"
              placeholder="Do'kon nomi"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Admin ismi</label>
            <input
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 mt-1"
              placeholder="Egasi"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Admin email</label>
            <input
              required
              type="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 mt-1"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Admin parol</label>
            <input
              required
              type="text"
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 mt-1"
            />
          </div>
          <div className="col-span-2">
            <button className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg text-sm font-medium">
              Yaratish
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl shadow overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 text-left">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Nomi</th>
              <th className="px-4 py-3">Segment (daqiqa)</th>
              <th className="px-4 py-3">Saqlash (kun, 0=cheksiz)</th>
              <th className="px-4 py-3">Holat</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                  Yuklanmoqda…
                </td>
              </tr>
            ) : (
              items.map((c) => (
                <tr key={c.id} className="border-t">
                  <td className="px-4 py-3">{c.id}</td>
                  <td className="px-4 py-3 font-medium">{c.name}</td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min={1}
                      defaultValue={Math.round(c.segment_seconds / 60)}
                      onBlur={(e) => onChangeSegment(c, e.target.value)}
                      className="w-20 border rounded-lg px-2 py-1"
                    />
                  </td>
                  <td className="px-4 py-3">{c.retention_days}</td>
                  <td className="px-4 py-3">
                    {c.is_active ? (
                      <span className="text-green-600">faol</span>
                    ) : (
                      <span className="text-red-500">bloklangan</span>
                    )}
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
