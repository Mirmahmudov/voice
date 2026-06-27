// Backend API mijozi. Token localStorage'da saqlanadi.

// "" (bo'sh) = same-origin (production, nginx orqali). Aniqlanmagan bo'lsa — lokal dev.
export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";
const PREFIX = "/api/v1";

const TOKEN_KEY = "voice_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(t: string) {
  localStorage.setItem(TOKEN_KEY, t);
}
export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

type Options = {
  method?: string;
  body?: unknown;
  form?: URLSearchParams;
  auth?: boolean;
};

export async function api<T = any>(path: string, opts: Options = {}): Promise<T> {
  const { method = "GET", body, form, auth = true } = opts;
  const headers: Record<string, string> = {};
  if (auth) {
    const t = getToken();
    if (t) headers["Authorization"] = `Bearer ${t}`;
  }
  let payload: BodyInit | undefined;
  if (form) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    payload = form.toString();
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  const res = await fetch(`${API_BASE}${PREFIX}${path}`, {
    method,
    headers,
    body: payload,
  });

  if (res.status === 401) {
    clearToken();
    if (typeof window !== "undefined") window.location.href = "/login";
    throw new Error("Avtorizatsiya kerak");
  }
  if (!res.ok) {
    let detail = `Xato ${res.status}`;
    try {
      const j = await res.json();
      detail = j.detail || detail;
    } catch {}
    throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

// --- Domen turlari ---
export type Role = "super_admin" | "company_admin" | "manager" | "viewer";
export type Platform = "android" | "windows";

export interface Me {
  id: number;
  email: string;
  full_name: string | null;
  role: Role;
  company_id: number | null;
  is_active: boolean;
}

export interface Device {
  id: number;
  company_id: number;
  branch_id: number | null;
  name: string;
  platform: Platform;
  status: "online" | "offline" | "disabled";
  is_enabled: boolean;
  last_seen: string | null;
  schedule: any;
  config: any;
}
export interface DeviceCreated extends Device {
  device_token: string;
}

export interface Recording {
  id: number;
  company_id: number;
  device_id: number;
  format: string;
  size_bytes: number;
  duration_sec: number;
  started_at: string;
  ended_at: string | null;
  status: string;
  created_at: string;
}

export interface Company {
  id: number;
  name: string;
  is_active: boolean;
  segment_seconds: number;
  retention_days: number;
  telegram_chat_id: string | null;
  telegram_link_code: string | null;
}

// --- Endpoint yordamchilari ---
export async function login(email: string, password: string) {
  const form = new URLSearchParams({ username: email, password });
  const data = await api<{ access_token: string }>("/auth/login", {
    method: "POST",
    form,
    auth: false,
  });
  setToken(data.access_token);
  return data;
}

export const getMe = () => api<Me>("/auth/me");

export const getDevices = () => api<Device[]>("/devices");
export const createDevice = (b: {
  name: string;
  platform: Platform;
  schedule?: any;
  config?: any;
}) => api<DeviceCreated>("/devices", { method: "POST", body: b });
export const updateDevice = (id: number, b: any) =>
  api<Device>(`/devices/${id}`, { method: "PATCH", body: b });
export const rotateToken = (id: number) =>
  api<DeviceCreated>(`/devices/${id}/rotate-token`, { method: "POST" });
export const deleteDevice = (id: number) =>
  api(`/devices/${id}`, { method: "DELETE" });

export const getRecordings = (params: {
  device_id?: number;
  date_from?: string;
  date_to?: string;
  limit?: number;
  offset?: number;
}) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== "") q.set(k, String(v));
  });
  return api<{ total: number; items: Recording[] }>(`/recordings?${q.toString()}`);
};
export const getRecording = (id: number) =>
  api<Recording & { play_url: string }>(`/recordings/${id}`);
export const deleteRecording = (id: number) =>
  api(`/recordings/${id}`, { method: "DELETE" });

export const getCompanies = () => api<Company[]>("/companies");
export const getMyCompany = () => api<Company>("/companies/me");
export const createCompany = (b: {
  name: string;
  admin_email: string;
  admin_password: string;
  admin_full_name?: string;
}) => api<Company>("/companies", { method: "POST", body: b });
export const updateCompany = (id: number, b: any) =>
  api<Company>(`/companies/${id}`, { method: "PATCH", body: b });
export const telegramUnlink = () =>
  api<Company>("/companies/me/telegram/unlink", { method: "POST" });
