"use client";

import { useEffect, useState } from "react";
import { API_BASE, getToken } from "@/lib/api";

/**
 * Audio tinglash.
 * - play_url http bilan boshlansa (MinIO presigned) → to'g'ridan-to'g'ri.
 * - aks holda (lokal stream endpointi) → auth header bilan yuklab, blob URL yaratamiz
 *   (brauzer <audio> Authorization header yubora olmaydi).
 */
export default function AudioPlayer({ playUrl }: { playUrl: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let revoke: string | null = null;
    async function load() {
      if (playUrl.startsWith("http")) {
        setSrc(playUrl);
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE}${playUrl}`, {
          headers: { Authorization: `Bearer ${getToken()}` },
        });
        if (!res.ok) throw new Error(`Xato ${res.status}`);
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        revoke = url;
        setSrc(url);
      } catch (e: any) {
        setErr(e.message);
      } finally {
        setLoading(false);
      }
    }
    load();
    return () => {
      if (revoke) URL.revokeObjectURL(revoke);
    };
  }, [playUrl]);

  if (err) return <span className="text-red-600 text-sm">{err}</span>;
  if (loading || !src)
    return <span className="text-gray-400 text-sm">Yuklanmoqda…</span>;
  return <audio controls src={src} className="h-9 w-64" />;
}
