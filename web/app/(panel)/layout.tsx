"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clearToken, getMe, getToken, Me } from "@/lib/api";

const NAV = [
  { href: "/dashboard", label: "Bosh sahifa", icon: "🏠" },
  { href: "/devices", label: "Qurilmalar", icon: "📱" },
  { href: "/recordings", label: "Yozuvlar", icon: "🎧" },
  { href: "/settings", label: "Sozlamalar", icon: "⚙️" },
  { href: "/companies", label: "Kompaniyalar", icon: "🏢", superOnly: true },
];

export default function PanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    getMe()
      .then((u) => {
        setMe(u);
        setReady(true);
      })
      .catch(() => router.replace("/login"));
  }, [router]);

  function logout() {
    clearToken();
    router.replace("/login");
  }

  if (!ready)
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-400">
        Yuklanmoqda…
      </div>
    );

  const nav = NAV.filter((n) => !n.superOnly || me?.role === "super_admin");
  const initials = (me?.full_name || me?.email || "?").slice(0, 1).toUpperCase();

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col">
        <div className="p-5 border-b border-slate-100 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" y1="19" x2="12" y2="23" />
            </svg>
          </div>
          <div className="text-lg font-bold text-slate-800">Voice Panel</div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {nav.map((n) => {
            const active = pathname.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? "bg-indigo-50 text-indigo-700 shadow-sm"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <span className="text-base">{n.icon}</span>
                {n.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-semibold">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-slate-700 truncate">
                {me?.full_name || me?.email}
              </div>
              <div className="text-xs text-slate-400">{roleLabel(me?.role)}</div>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full mt-1 text-left text-sm text-red-600 hover:bg-red-50 rounded-lg px-2 py-2 transition"
          >
            Chiqish
          </button>
        </div>
      </aside>

      <main className="flex-1 p-8 overflow-auto">{children}</main>
    </div>
  );
}

function roleLabel(role?: string) {
  switch (role) {
    case "super_admin":
      return "Super admin";
    case "company_admin":
      return "Biznes admin";
    case "manager":
      return "Menejer";
    default:
      return "Ko'ruvchi";
  }
}
