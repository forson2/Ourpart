// Small pieces shared by the teacher website's pages (lessons, learners, payments, live classes, progress).
import { dt } from "@/lib/teacher";

import { IC } from "./licons";
import { esc } from "./ui";

const TZ = "Africa/Nairobi";
const key = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);

/** "Today, 4:00 pm", "Tomorrow, 9:00 am", "Saturday 16, 10:00 am" (within a week) or "18 December, 4:00 pm". */
export function whenT(iso?: string | null, withTime = true): string {
  const d = dt(iso);
  if (!d) return "";
  const time = d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ });
  const days = Math.round((Date.parse(key(d)) - Date.parse(key(new Date()))) / 864e5);
  const day = days === 0 ? "Today" : days === 1 ? "Tomorrow" : days === -1 ? "Yesterday"
    : Math.abs(days) < 7 ? `${d.toLocaleDateString("en-GB", { weekday: "long", timeZone: TZ })} ${d.toLocaleDateString("en-GB", { day: "numeric", timeZone: TZ })}`
      : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: TZ });
  return withTime ? `${day}, ${time}` : day;
}
export const dayEAT = (d: Date) => key(d);
export const timeEAT = (iso?: string | null) => dt(iso)?.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ }) ?? "";

export type Calls = {
  start: (p: { id: number; name: string; avatar_url?: string | null }, kind: "audio" | "video") => void;
  startGroup: (p: { id: number; name: string; avatar_url?: string | null }[], kind: "audio" | "video", title: string) => void;
  supported: () => boolean; maxGroup: number;
};
export const calls = () => (window as unknown as { EschoolCalls?: Calls }).EschoolCalls;

/** Section buttons (the design's "tbs"), each with data-a="tab". */
export const tabs = (list: [string, string][], on: string, act = "tab") =>
  `<div class="tbs" role="group" aria-label="Sections">${list.map(([k, t]) => `<button type="button" class="tb" aria-pressed="${k === on}" data-a="${act}" data-v="${k}">${t}</button>`).join("")}</div>`;
/** Filter chips (the design's "chs"). */
export const chips = (list: [string, string][], on: string, act: string, label = "Show") =>
  `<div class="chs" role="group" aria-label="${esc(label)}">${list.map(([k, t]) => `<button type="button" class="ch" aria-pressed="${k === on}" data-a="${act}" data-v="${k}">${t}</button>`).join("")}</div>`;
export const tag = (t: string, tone: "" | "gt" | "rt" | "nt2" = "") => `<span class="tag${tone ? ` ${tone}` : ""}">${esc(t)}</span>`;
export const tile = (color: string, icon: string, px = 40) => `<i class="tile" style="width: ${px}px; height: ${px}px; background: ${color}; color: #FFFFFF; ">${icon}</i>`;
export const kpis = (xs: [string | number, string][]) => `<div class="kpi">${xs.map(([n, l]) => `<div><b>${esc(n)}</b><span class="mu">${esc(l)}</span></div>`).join("")}</div>`;
export const row = (l: string, r: string) => `<li style="min-height: 0; padding: 10px 0"><span class="gr mu">${l}</span><b>${r}</b></li>`;
export const lockNote = (what: string) => `<p class="mu" style="display: flex; gap: 8px; align-items: center">${IC("lock", 15)}<b style="color: #191E33">Hidden</b> ${esc(what)} isn't shared.</p>`;

/** A toast to show on the next page (after going to another address). */
export const later = (t: string) => { try { sessionStorage.setItem("esToast", t); } catch { /* private mode */ } };
export const takeLater = (): string => {
  try { const t = sessionStorage.getItem("esToast") || ""; if (t) sessionStorage.removeItem("esToast"); return t; } catch { return ""; }
};
/** Stored in this browser only (quick replies, private notes). */
export const local = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
};
/** A CSV file the browser downloads. */
export function downloadCsv(name: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv" }));
  a.download = name; document.body.append(a); a.click(); a.remove();
}
