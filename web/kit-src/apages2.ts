// The rest of the admin website, drawn from the admin design's website screens: Activity log (Web-Activity-log),
// Live classes and the class or lesson report (Web-Live, Web-Lesson-report), Learning planner (Web-Planner),
// Resources (Web-Resources), Reviews and community (Web-Posts), Announcements and writing one (Web-Announcements,
// Web-New-announcement), Settings (Web-Settings) and Messages (Web-Messages). Each uses the same /api/admin/...
// addresses as the admin app. Nothing opens a pop-up: a second tap or a short form in the page confirms.
import { setThemeMode, themeMode } from "./theme";
import { skLines, skeleton, type SkelKind } from "../src/lib/skeleton";
import { api, type Shell } from "./api";
import { adminFrame, ICON, put, setCount, toast, when } from "./aframe";
import { esc } from "./ui";

export const n0 = (n: number) => Math.round(Number(n) || 0).toLocaleString("en-GB");
export const plural = (n: number, w: string, ws = `${w}s`) => `${n0(n)} ${n === 1 ? w : ws}`;
export const initials = (n: string) => String(n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase();
export const head = (h: string, p: string, right = "") => `<div class="ph"><div><h1>${h}</h1><p class="mu">${p}</p></div>${right ? `<div class="phr">${right}</div>` : ""}</div>`;
export const kpi = (rows: [string | number, string][]) => `<div class="kpi">${rows.map(([b, l]) => `<div><b>${b}</b><span class="mu">${l}</span></div>`).join("")}</div>`;
export const bytes = (b: number) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : b >= 1e3 ? `${Math.round(b / 1e3)} KB` : `${b || 0} B`);
export const errText = (e: unknown, what: string) => (e instanceof Error && e.message ? e.message : `Couldn't ${what}. Try again.`);
export const loading = (main: HTMLElement, _h: string, _what: string, kind: SkelKind = "split") => { main.innerHTML = skeleton(kind); };
export const fail = (main: HTMLElement, e: unknown) => main.insertAdjacentHTML("beforeend", `<p role="alert" class="err" style="margin-top: 12px">Couldn't load this page. ${esc(e instanceof Error ? e.message : "")} Refresh to try again.</p>`);
export const tag = (t: string, tone: "" | "gt" | "rt" | "ot" | "bt2" = "") => `<span class="tag ${tone}">${esc(t)}</span>`;
export const chips = (items: [string, string][], cur: string, a: string) => `<div class="chs" role="group">${items.map(([k, l]) => `<button type="button" class="ch" aria-pressed="${cur === k}" data-a="${a}" data-v="${esc(k)}">${l}</button>`).join("")}</div>`;
export const sel = (id: string, label: string, items: [string, string][], cur: string) => `<select class="inp" id="${id}" aria-label="${label}">${items.map(([k, l]) => `<option value="${esc(k)}"${k === cur ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
export const toggle = (label: string, on: boolean, a: string, v = "") => `<button type="button" role="switch" class="togl" aria-label="${esc(label)}" aria-checked="${on}" data-a="${a}" data-v="${esc(v)}"></button>`;
export const dayLong = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
export const dayShort = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const ROLE: Record<string, string> = { student: "Learner", parent: "Parent", teacher: "Teacher", admin: "Admin" };
const SUBJ: Record<string, string> = { math: "Mathematics", mathematics: "Mathematics", english: "English", kiswahili: "Kiswahili", science: "Science", biology: "Biology", chemistry: "Chemistry", physics: "Physics", history: "History", geography: "Geography" };
export const subj = (s: string) => SUBJ[s] ?? (s ? s[0].toUpperCase() + s.slice(1) : "");

/** Settings > Appearance: light, dark or like the device, the same choice as the app and the old pages. */
export function themeCard() {
  const m = themeMode();
  const opt = (v: string, l: string, bg: string) => `<button type="button" class="thc" data-a="theme" data-v="${v}" aria-pressed="${m === v}"><span data-nodark style="background: ${bg}"></span><b class="bl">${l}</b></button>`;
  return `<section class="card" aria-labelledby="thH"><h2 id="thH">Appearance</h2><p class="mu" style="margin: 6px 0 14px">Light or dark. Saved on this device and with your account, so the app and other computers use it too.</p><div class="thg" role="group" aria-label="Light or dark">${opt("light", "Light", "#F4F6FB")}${opt("dark", "Dark", "#131A2E")}${opt("auto", "Like my device", "linear-gradient(90deg, #F4F6FB 50%, #131A2E 50%)")}</div></section>`;
}
export function onClick(main: HTMLElement, fn: (a: string, v: string, el: HTMLElement) => void | Promise<void>) {
  main.addEventListener("click", (ev) => {
    const el = (ev.target as HTMLElement).closest<HTMLElement>("[data-a]");
    if (!el || !main.contains(el) || (el as HTMLButtonElement).disabled) return;
    void fn(el.dataset.a!, el.dataset.v ?? "", el);
  });
}
export const val = (id: string) => (document.getElementById(id) as HTMLInputElement | null)?.value ?? "";

// ================================================================== Activity log
type LogItem = { id: number; action: string; admin: string; admin_id: number; at: string; detail: string; target_id: number | null; type: string };
type Log = { log: LogItem[]; total: number; more: boolean; counts: Record<string, number>; admins: { id: number; name: string }[] };

export async function renderAdminActivityWeb(root: HTMLElement, s: Shell) {
  const main = adminFrame(root, s, "activity", "/admin-activity", "Activity log");
  const st = { admin: "", type: "", days: "30", views: false, q: "", items: [] as LogItem[], d: null as Log | null };
  const params = (offset: number) => { const p = new URLSearchParams({ offset: String(offset) }); if (st.type) p.set("type", st.type); if (st.admin) p.set("admin", st.admin); if (st.days) p.set("days", st.days); if (st.views) p.set("views", "1"); if (st.q) p.set("q", st.q); return p; };
  const open = (x: LogItem) => {
    if (x.type === "user" && x.target_id) return `/admin-users?id=${x.target_id}`;
    if ((x.type === "ticket" || x.type === "support") && x.target_id) return `/admin_support?t=${x.target_id}`;
    return ({ payment: "/admin-payments", live: "/admin-live", lesson: "/admin-live", resource: "/admin_resources", content: "/admin_resources", review: "/admin-reviews", opinion: "/admin-reviews", community: "/admin-reviews", announcement: "/admin-announcements", planner: "/admin-planner", message: "/admin_messages" } as Record<string, string>)[x.type] ?? "";
  };
  const rows = () => {
    const d = st.d!;
    const cols = "grid-template-columns: 120px minmax(170px,1.2fr) minmax(170px,1.3fr) minmax(170px,1.6fr) 64px";
    return `<span class="mu" id="alShown" style="display: none">${n0(st.items.length)} shown</span><section class="card" aria-label="What admins did"><div class="tbw"><div class="dtb" role="table"><div class="dr dh" role="row" style="${cols}"><span role="columnheader">When</span><span role="columnheader">Admin</span><span role="columnheader">What</span><span role="columnheader">About</span><span role="columnheader"></span></div>
${st.items.map((x) => { const w = when(x.at); const [d1, t1] = w.includes(", ") ? w.split(", ") : [w, ""]; const href = open(x); return `<div class="dr" role="row" style="${cols}"><span role="cell"><span class="bl">${esc(d1)}</span><span class="mu">${esc(t1)}</span></span><span role="cell"><span class="who"><span class="av">${esc(initials(x.admin))}</span><span>${esc(x.admin)}</span></span></span><span role="cell"><b>${esc(x.action)}</b></span><span role="cell">${esc(x.detail || "")}</span><span role="cell">${href ? `<a class="pill" href="${href}">Open</a>` : ""}</span></div>`; }).join("")}</div></div>
${st.items.length ? "" : `<p class="mu" style="padding: 14px 0 0">${st.q || st.type || st.admin ? "Nothing matches." : "Nothing yet. Confirming payments, suspending accounts, removing content and answering tickets show up here."}</p>`}
${d.more ? `<div style="text-align: center; margin-top: 14px"><button type="button" class="bt q" data-a="more">Show more (${n0(st.items.length)} of ${n0(d.total)})</button></div>` : ""}</section>`;
  };
  const draw = () => {
    const d = st.d!, c = d.counts;
    const all = Object.entries(c).filter(([k]) => k).reduce((a, [, n]) => a + n, 0);
    main.innerHTML = head("Activity log", "Everything admins did, newest first. Nobody can turn it off.", `<button type="button" class="bt q" data-a="save">Save as a file</button>`)
      + `<div class="fbar"><label class="fld">${ICON("search")}<input type="search" id="alQ" aria-label="Search the log" placeholder="What was done, or to whom" value="${esc(st.q)}"></label>
${sel("alAdmin", "Admin", [["", "Every admin"], ...d.admins.map((a) => [String(a.id), a.name] as [string, string])], st.admin)}
${sel("alType", "Kind", [["", `Everything (${n0(all)})`], ["user", `Accounts (${n0(c.user ?? 0)})`], ["payment", `Payments (${n0(c.payment ?? 0)})`], ["live", `Live classes (${n0(c.live ?? 0)})`], ["content", `Content (${n0(c.content ?? 0)})`], ["community", `Reviews and community (${n0(c.community ?? 0)})`], ["support", `Support (${n0(c.support ?? 0)})`]], st.type)}
${sel("alDays", "Period", [["1", "Today"], ["7", "This week"], ["30", "This month"], ["90", "Last 90 days"], ["", "All time"]], st.days)}<span class="mu" style="margin-left: auto" id="alCount">${n0(d.total)} found</span></div>
<div id="alRows">${rows()}</div>
<section class="card" style="margin-top: 16px; display: flex; flex-direction: row; align-items: center; gap: 16px"><div style="flex: 1"><b class="bl">Show opened files too</b><span class="mu">Each time an admin only looked at a person's file. Hidden at first, because there are many.</span></div>${toggle("Show opened files too", st.views, "views")}</section>`;
  };
  const load = async (full = false) => { st.d = await api.old<Log>(`/api/admin/log?${params(0)}`); st.items = st.d.log; if (full) draw(); else { put("alRows", rows()); put("alCount", `${n0(st.d.total)} found`); } };
  loading(main, "Activity log", "the log", "table");
  try { await load(true); } catch (e) { fail(main, e); return; }
  onClick(main, async (a, _v, el) => {
    if (a === "more") { el.setAttribute("disabled", ""); try { const r = await api.old<Log>(`/api/admin/log?${params(st.items.length)}`); st.items = [...st.items, ...r.log]; st.d!.more = r.more; put("alRows", rows()); } catch (e) { toast(errText(e, "load more")); el.removeAttribute("disabled"); } }
    if (a === "views") { st.views = !st.views; el.setAttribute("aria-checked", String(st.views)); await load().catch(() => toast("Couldn't load the log.")); }
    if (a === "save") {
      const csv = [["When", "Admin", "What", "About"], ...st.items.map((x) => [x.at, x.admin, x.action, x.detail || ""])].map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(",")).join("\n");
      const link = document.createElement("a"); link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); link.download = "eschool-activity-log.csv"; link.click();
      toast(`Saved ${plural(st.items.length, "entry", "entries")}`);
    }
  });
  main.addEventListener("change", async (ev) => {
    const id = (ev.target as HTMLElement).id;
    if (id === "alAdmin") st.admin = val(id); else if (id === "alType") st.type = val(id); else if (id === "alDays") st.days = val(id); else return;
    await load().catch(() => toast("Couldn't load the log."));
  });
  let t = 0;
  main.addEventListener("input", (ev) => { if ((ev.target as HTMLElement).id !== "alQ") return; st.q = val("alQ").trim(); clearTimeout(t); t = window.setTimeout(() => void load().catch(() => {}), 300); });
}

// ================================================================== Live classes
type Flag = [string, string, string];
type LiveClass = { id: number; kind: "class"; title: string; subject: string; grade: string; teacher: string; teacher_id: number; start: string; minutes: number; state: string; actual: number | null; joined: number; peak: number; rating: number | null; recording: { id: number; bytes: number } | null; flags: Flag[] };
type Lesson = { id: number; kind: "lesson"; subject: string; topic: string; teacher: string; learner: string; parent: string; starts_at: string; minutes: number; outcome: string; outcome_text: string; together_minutes: number; flags: Flag[] };
type LiveOv = { days: number; keep_days: number; recording_on: boolean; classes: LiveClass[]; lessons: Lesson[]; review_ids: { class: number[]; lesson: number[] }; kpis: { live_now: number; viewers_now: number; held: number; upcoming: number; upcoming_today: number; minutes_taught: number; minutes_planned: number; avg_learners: number; recorded: number; rec_bytes: number; review: number } };

export async function renderAdminLiveWeb(root: HTMLElement, s: Shell) {
  const q0 = new URLSearchParams(location.search);
  if (q0.get("report")) return renderReport(root, s, Number(q0.get("report")), q0.get("kind") === "lesson");
  const main = adminFrame(root, s, "live", "/admin-live", "Live classes");
  const st = { days: "30", tab: "", q: "", d: null as LiveOv | null };
  const hm = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60}` : `${m} min`);
  const flags = (f: Flag[]) => f.map((x) => tag(x[1], x[2] === "bad" ? "rt" : "ot")).join(" ");
  const list = () => {
    const d = st.d!, q = st.q.toLowerCase();
    const match = (x: { title?: string; subject: string; teacher: string; learner?: string; parent?: string }) => !q || [x.title, x.subject, x.teacher, x.learner, x.parent].filter(Boolean).some((v) => String(v).toLowerCase().includes(q));
    const rc = new Set(d.review_ids.class), rl = new Set(d.review_ids.lesson);
    const cls = d.classes.filter(match), les = d.lessons.filter(match);
    const shown: (LiveClass | Lesson)[] = st.tab === "lessons" ? les : st.tab === "review" ? [...cls.filter((c) => rc.has(c.id)), ...les.filter((l) => rl.has(l.id))] : cls.filter((c) => c.state === st.tab);
    const cols = "grid-template-columns: minmax(200px,2.2fr) minmax(110px,1fr) minmax(120px,1.2fr) 70px";
    const rows = shown.map((x) => x.kind === "lesson"
      ? `<div class="dr" role="row" style="${cols}"><span role="cell"><b class="bl">${esc(subj(x.subject))}${x.topic ? `: ${esc(x.topic)}` : ""}</b><span class="mu">${esc(x.teacher)} with ${esc(x.learner)}, ${esc(when(x.starts_at))}</span></span><span role="cell">${x.together_minutes} of ${x.minutes} min together</span><span role="cell">${tag(x.outcome_text, x.outcome === "taught" ? "gt" : x.outcome === "scheduled" ? "bt2" : "ot")} ${flags(x.flags)}</span><span role="cell"><a class="pill" href="/admin-live?report=${x.id}&kind=lesson">Report</a></span></div>`
      : `<div class="dr" role="row" style="${cols}"><span role="cell"><b class="bl">${esc(x.title)}</b><span class="mu">${esc(x.teacher)}, ${esc(subj(x.subject))}, ${esc(x.grade)}. ${esc(when(x.start))}</span></span><span role="cell">${x.state === "scheduled" ? `${x.minutes} min planned` : `${x.actual ?? 0} of ${x.minutes} min, ${plural(x.joined, "learner")}`}</span><span role="cell">${x.state === "live" ? `<span class="tag gt live">Live</span>` : x.state === "scheduled" ? tag("Coming up", "bt2") : tag("Finished")} ${x.recording ? tag("Recorded") : ""} ${flags(x.flags)}</span><span role="cell"><a class="pill" href="/admin-live?report=${x.id}&kind=class">Report</a></span></div>`).join("");
    return `<section class="card" aria-label="Classes"><div class="hb" style="margin-bottom: 8px"><label class="fld" style="flex: 1; max-width: 420px">${ICON("search")}<input type="search" id="lvQ" aria-label="Search classes" placeholder="Class, teacher, learner or parent" value="${esc(st.q)}"></label>${sel("lvDays", "Period", [["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"]], st.days)}</div>
<div class="tbw"><div class="dtb" role="table"><div class="dr dh" role="row" style="${cols}"><span role="columnheader">Class</span><span role="columnheader">Time</span><span role="columnheader">Status</span><span role="columnheader"></span></div>${rows}</div></div>
${shown.length ? "" : `<div class="none" style="padding: 30px 0">${ICON("live")}<p>${st.tab === "live" ? "No class is live right now." : st.tab === "review" ? "Nothing needs a review." : "No classes here in this period."}</p></div>`}</section>`;
  };
  const draw = () => {
    const d = st.d!, k = d.kpis;
    const n = (t: string) => t === "lessons" ? d.lessons.length : t === "review" ? d.review_ids.class.length + d.review_ids.lesson.length : d.classes.filter((c) => c.state === t).length;
    const tabs: [string, string][] = [["live", "Now"], ["scheduled", "Coming up"], ["review", "Needs review"], ["ended", "Finished"], ["lessons", "Paid lessons"]];
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(new Date());
    const next = d.classes.filter((c) => c.state === "scheduled" && new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(new Date(c.start)) === today).sort((a, b) => a.start.localeCompare(b.start))[0];
    const rc = new Set(d.review_ids.class), rl = new Set(d.review_ids.lesson);
    const rev = [...d.classes.filter((c) => rc.has(c.id)).map((c) => ({ t: c.title, s: c.flags[0]?.[1] ?? "Needs a look", h: `/admin-live?report=${c.id}&kind=class` })), ...d.lessons.filter((l) => rl.has(l.id)).map((l) => ({ t: `${subj(l.subject)} lesson`, s: l.flags[0]?.[1] ?? l.outcome_text, h: `/admin-live?report=${l.id}&kind=lesson` }))].slice(0, 4);
    main.innerHTML = head("Live classes", "Watch how classes go, review finished ones, and step in when you need to.")
      + `<nav class="tbs" role="group" aria-label="Sections">${tabs.map(([key, l]) => `<button type="button" class="tb" aria-pressed="${st.tab === key}" data-a="tab" data-v="${key}">${l}${key !== "live" && n(key) ? ` (${n(key)})` : ""}</button>`).join("")}</nav>`
      + kpi([[n0(k.live_now), k.live_now ? `Live now, ${plural(k.viewers_now, "learner")} watching` : "Live now"], [n0(n("scheduled")), "Coming up"], [n0(k.held), `Held in ${d.days} days`], [hm(k.minutes_taught), "Time taught"], [n0(k.recorded), "Recorded"]])
      + `<div class="lvTop"><section class="card" aria-labelledby="lvNext"><h2 id="lvNext">Next today</h2>${next ? `<div class="fx1" style="border: 0"><span class="av" style="width: 40px; height: 40px; border-radius: 10px">${esc(initials(subj(next.subject)))}</span><span class="gr"><b class="bl">${esc(next.title)}</b><span class="mu">${esc(next.teacher)}, ${esc(when(next.start).replace("Today, ", ""))}</span></span></div>` : `<p class="mu" style="margin: 8px 0">Nothing else planned today.</p>`}<button type="button" class="bt q" data-a="tab" data-v="scheduled">See what's coming</button></section>
<section class="card" aria-labelledby="lvRev"><h2 id="lvRev">Needs review</h2>${rev.length ? `<ul class="rl">${rev.map((r) => `<li><span class="gr"><b class="bl">${esc(r.t)}</b><span class="mu">${esc(r.s)}</span></span><a class="pill" href="${r.h}">Review</a></li>`).join("")}</ul>` : `<p class="mu" style="margin-top: 8px">Nothing needs a look.</p>`}</section></div><div class="st1" id="lvList">${list()}${d.recording_on ? `<p class="mu" style="background: #EEF1FD; border-radius: 12px; padding: 12px 14px">${ICON("eyeOff")} Recordings show only what the teacher shows and says. Learners' cameras and voices are never recorded. They are deleted after ${d.keep_days} days, and every time one is opened it goes in the activity log.</p>` : ""}</div>`;
    setCount("live", k.live_now);
  };
  const load = async () => { st.d = await api.old<LiveOv>(`/api/admin/live/overview?days=${st.days}`); if (!st.tab) st.tab = st.d.kpis.live_now ? "live" : st.d.kpis.review ? "review" : "ended"; };
  loading(main, "Live classes", "classes");
  try { await load(); draw(); } catch (e) { fail(main, e); return; }
  onClick(main, (a, v) => { if (a === "tab") { st.tab = v; draw(); } });
  main.addEventListener("change", async (ev) => { if ((ev.target as HTMLElement).id === "lvDays") { st.days = val("lvDays"); try { await load(); draw(); } catch { toast("Couldn't load classes."); } } });
  let t = 0;
  main.addEventListener("input", (ev) => {
    if ((ev.target as HTMLElement).id !== "lvQ") return;
    st.q = val("lvQ").trim(); clearTimeout(t);
    t = window.setTimeout(() => { const pos = (document.getElementById("lvQ") as HTMLInputElement | null)?.selectionStart ?? 0; const box = document.getElementById("lvList"); if (box) box.firstElementChild!.outerHTML = list(); const q = document.getElementById("lvQ") as HTMLInputElement | null; q?.focus(); q?.setSelectionRange(pos, pos); }, 250);
  });
}

type Rec = { id: number; bytes: number; seconds: number; started: string; status: string; url: string; delete_on: string };
type Report = {
  finding: { level: string; text: string }; recordings: Rec[];
  class?: { id: number; title: string; subject: string; grade: string; teacher: string; teacher_id: number; start: string; minutes: number; state: string; went_live_at: string | null; ended_at: string | null; peak: number; audience: string; description?: string; flags: Flag[] };
  people?: { id: number; name: string; role: string; device: string; minutes: number; segments: unknown[] }[]; absent?: { id: number; name: string }[]; removed?: { name: string; at: string }[];
  chat?: { at: string; who: string; text: string; teacher: boolean; deleted: boolean }[]; events?: { at: string; who: string; text: string; detail: string }[];
  ratings?: { at: string; who: string; stars: number; comment: string }[]; review?: { status: string; note: string; by?: string; at?: string } | null; teacher_month?: { classes?: number; lessons?: number; flagged: number }; keep_days?: number;
  lesson?: { id: number; subject: string; topic: string; teacher: string; teacher_id: number; learner: string; parent: string; parent_id: number; starts_at: string; minutes: number; mode: string; outcome: string; outcome_text: string; together_minutes: number; teacher_notes: string; homework: string; parent_report: string; parent_rating: number | null; parent_comment: string | null; evidence: string; decision_note: string; decided_at: string | null; flags: Flag[] };
  calls?: { at: string; minutes: number }[]; payment?: { currency: string; paid: number; rate: number; sessions: number } | null;
};

async function renderReport(root: HTMLElement, s: Shell, id: number, lesson: boolean) {
  const main = adminFrame(root, s, "live", "/admin-live", lesson ? "Lesson report" : "Class report");
  const url = lesson ? `/api/admin/lessons/${id}/report` : `/api/admin/live/${id}/report`;
  const st = { open: "", busy: false };
  let d: Report;
  const back = `<a class="bk" href="/admin-live">${ICON("chevRight").replace("<svg", '<svg style="transform: rotate(180deg)"')}Live classes</a>`;
  const lv: Record<string, [string, string]> = { bad: ["#FDE9E9", "#A82424"], warn: ["#FFF4DC", "#8A5A00"], ok: ["#E3F6EE", "#17694F"], info: ["#EEF1FD", "#2F49C9"] };
  const card = (id2: string, h: string, body: string) => `<section class="card" aria-labelledby="${id2}"><div class="hb"><h2 id="${id2}">${h}</h2></div>${body}</section>`;
  const recs = () => card("rpRec", "Recording", d.recordings.length ? `<ul class="rl">${d.recordings.map((r) => `<li><span class="gr"><b class="bl">${Math.floor(r.seconds / 60)} min ${r.seconds % 60} s, ${bytes(r.bytes)}</b><span class="mu">${esc(when(r.started))}, deleted on ${esc(dayShort(String(r.delete_on).slice(0, 10)))}${r.status !== "done" ? `, ${esc(r.status)}` : ""}</span></span><a class="pill" href="${esc(r.url)}" target="_blank" rel="noopener">Watch</a></li>`).join("")}</ul>` : `<p class="mu">No recording.</p>`);
  const reasonForm = (go: string, label: string, btn: string) => `<div style="display: flex; flex-direction: column; gap: 8px; width: 100%; margin-top: 10px"><label class="lab">${label}<input class="tin" id="rpReason" placeholder="The teacher sees it"></label><div style="display: flex; gap: 8px"><button type="button" class="bt" style="background: #C42B2B" data-a="${go}"${st.busy ? " disabled" : ""}>${btn}</button><button type="button" class="bt q" data-a="close">Keep</button></div></div>`;
  const draw = () => {
    const f = lv[d.finding?.level] ?? lv.info;
    const finding = d.finding ? `<p role="status" style="display: flex; gap: 10px; align-items: flex-start; background: ${f[0]}; color: ${f[1]}; border-radius: 12px; padding: 12px 14px; font-weight: 600; margin-bottom: 16px">${ICON(d.finding.level === "ok" ? "check" : "alarm")}<span>${esc(d.finding.text)}</span></p>` : "";
    if (lesson && d.lesson) {
      const l = d.lesson;
      const decide = st.open === "taught" || st.open === "not_taught"
        ? `<div style="display: flex; flex-direction: column; gap: 8px; margin-top: 12px"><label class="lab">${st.open === "taught" ? "Count it as taught: the teacher is paid for it." : "Count it as not taught: the lesson goes back to the parent and the teacher isn't paid for it."}<textarea class="tin" id="rpNote" style="height: 70px; padding-top: 8px" placeholder="A note the teacher and the parent see (optional)"></textarea></label><div style="display: flex; gap: 8px"><button type="button" class="bt"${st.open === "not_taught" ? ' style="background: #C42B2B"' : ""} data-a="decideGo" data-v="${st.open}"${st.busy ? " disabled" : ""}>${st.open === "taught" ? "Count as taught" : "Count as not taught"}</button><button type="button" class="bt q" data-a="close">Keep</button></div></div>`
        : `<div style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px"><button type="button" class="bt" data-a="open" data-v="taught">It was taught</button><button type="button" class="bt q" data-a="open" data-v="not_taught">Not taught</button><a class="bt q" href="/admin_messages?u=${l.parent_id}">Ask the parent</a><a class="bt q" href="/admin_messages?u=${l.teacher_id}">Ask the teacher</a></div>`;
      main.innerHTML = back + head(`${esc(subj(l.subject))}${l.topic ? `: ${esc(l.topic)}` : ""}`, `${esc(l.teacher)} with ${esc(l.learner)}, paid by ${esc(l.parent)}.`) + finding
        + `<div class="gm" style="display: grid"><div class="st1">${card("rpL", "The lesson", `<p class="mu">${esc(when(l.starts_at))}, ${l.minutes} min, ${esc(l.mode)}. ${l.together_minutes} min together in Eschool calls.</p><p style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px">${tag(l.outcome_text, l.outcome === "taught" ? "gt" : l.outcome === "scheduled" ? "bt2" : "ot")}${l.flags.map((x) => tag(x[1], x[2] === "bad" ? "rt" : "ot")).join("")}</p>${d.payment ? `<p class="mu" style="margin-top: 8px">Paid ${esc(d.payment.currency)} ${n0(d.payment.paid)} for ${plural(d.payment.sessions, "lesson")} at ${esc(d.payment.currency)} ${n0(d.payment.rate)} each.</p>` : ""}${l.decided_at ? `<p class="mu" style="margin-top: 8px">Decided ${esc(when(l.decided_at))}${l.decision_note ? `: ${esc(l.decision_note)}` : ""}.</p>` : ""}${decide}`)}
${card("rpSaid", "What each side said", `<ul class="rl"><li><span class="gr"><b class="bl">The teacher's notes</b><span class="mu">${esc(l.teacher_notes || "Nothing yet.")}</span></span></li><li><span class="gr"><b class="bl">Homework</b><span class="mu">${esc(l.homework || "None")}</span></span></li><li><span class="gr"><b class="bl">The parent's report</b><span class="mu">${esc([l.parent_report, l.parent_rating ? `${l.parent_rating} of 5 stars` : "", l.parent_comment].filter(Boolean).join(". ") || "Nothing yet.")}</span></span></li>${l.evidence ? `<li><span class="gr"><b class="bl">Proof sent</b><span class="mu">${esc(l.evidence)}</span></span></li>` : ""}</ul>`)}</div>
<aside class="st1">${card("rpCalls", "Eschool calls", (d.calls ?? []).length ? `<ul class="rl">${d.calls!.map((c) => `<li><span class="gr"><b class="bl">${c.minutes} min</b><span class="mu">${esc(when(c.at))}</span></span></li>`).join("")}</ul>` : `<p class="mu">No calls in Eschool for this lesson.</p>`)}${recs()}${d.teacher_month ? card("rpTm", "This teacher this month", `<p class="mu">${plural(d.teacher_month.lessons ?? 0, "lesson")}, ${d.teacher_month.flagged} with a problem.</p>`) : ""}</aside></div>`;
      return;
    }
    const c = d.class!;
    const rv = d.review;
    const rvTag = rv ? tag(rv.status === "ok" ? "Reviewed: fine" : rv.status === "warned" ? "Teacher warned" : rv.status === "resolved" ? "Resolved" : "Open", rv.status === "warned" ? "rt" : rv.status === "open" ? "ot" : "gt") : "";
    const actions = st.open === "decide"
      ? `<div style="display: flex; flex-direction: column; gap: 8px; margin-top: 12px"><label class="lab">Your decision${sel("rpStatus", "Decision", [["ok", "It was fine"], ["warned", "Warn the teacher"], ["resolved", "Resolved"]], rv?.status && rv.status !== "open" ? rv.status : "ok")}</label><label class="lab">Note<textarea class="tin" id="rpNote" style="height: 70px; padding-top: 8px" placeholder="The teacher sees it if you tell them">${esc(rv?.note ?? "")}</textarea></label><label style="display: flex; gap: 8px; align-items: center"><input type="checkbox" id="rpTell" checked> Tell the teacher</label><div style="display: flex; gap: 8px"><button type="button" class="bt" data-a="reviewGo"${st.busy ? " disabled" : ""}>Save decision</button><button type="button" class="bt q" data-a="close">Cancel</button></div></div>`
      : st.open === "end" ? reasonForm("endGo", "Why you end the class", "End the class now")
        : st.open === "remove" ? reasonForm("removeGo", "Why you remove the class", "Remove the class")
          : `<div style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px">${c.state === "ended" ? `<button type="button" class="bt" data-a="open" data-v="decide">Decide</button>` : ""}${c.state === "live" ? `<button type="button" class="bt q" data-a="open" data-v="end">End class</button>` : ""}${c.state === "scheduled" ? `<button type="button" class="bt q" data-a="open" data-v="remove">Remove class</button>` : ""}<a class="bt q" href="/admin_messages?u=${c.teacher_id}">Message the teacher</a></div>`;
    const people = d.people ?? [];
    main.innerHTML = back + head(esc(c.title), `${esc(c.teacher)}, ${esc(subj(c.subject))}, ${esc(c.grade)}, for ${esc(c.audience)}.`) + finding
      + `<div class="gm" style="display: grid"><div class="st1">${card("rpC", "The class", `<p class="mu">Planned ${esc(when(c.start))} for ${c.minutes} min${c.went_live_at ? `. Went live ${esc(when(c.went_live_at))}` : ""}${c.ended_at ? `. Ended ${esc(when(c.ended_at))}` : ""}.</p>${c.description ? `<p style="margin-top: 8px">${esc(c.description)}</p>` : ""}<p style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px">${c.state === "live" ? `<span class="tag gt live">Live now</span>` : c.state === "scheduled" ? tag("Coming up", "bt2") : tag("Finished")}${c.flags.map((x) => tag(x[1], x[2] === "bad" ? "rt" : "ot")).join("")}${rvTag}</p>${rv?.note ? `<p class="mu" style="margin-top: 8px">Note: ${esc(rv.note)}</p>` : ""}${actions}`)}
${card("rpWho", `Who was there: ${people.filter((p) => p.role !== "teacher").length}, at most ${c.peak} at once`, people.length ? `<ul class="rl">${people.map((p) => `<li><span class="av" style="width: 34px; height: 34px">${esc(initials(p.name))}</span><span class="gr"><b class="bl">${esc(p.name)}</b><span class="mu">${ROLE[p.role] ?? esc(p.role)}, ${esc(p.device)}, ${p.minutes} min, ${plural(p.segments.length, "visit")}</span></span></li>`).join("")}</ul>${(d.absent ?? []).length ? `<p class="mu" style="margin-top: 8px">Invited but didn't come: ${d.absent!.map((x) => esc(x.name)).join(", ")}.</p>` : ""}` : `<p class="mu">No one joined.</p>`)}
${card("rpEv", "What happened", (d.events ?? []).length ? `<ul class="rl">${d.events!.map((e) => `<li><span class="gr"><b class="bl">${esc(`${e.who ? `${e.who} ` : ""}${e.text}`)}</b><span class="mu">${esc([e.detail, when(e.at)].filter(Boolean).join(", "))}</span></span></li>`).join("")}</ul>` : `<p class="mu">Nothing happened yet.</p>`)}</div>
<aside class="st1">${recs()}${card("rpChat", "Chat", (d.chat ?? []).length ? `<ul class="rl" style="max-height: 360px; overflow: auto">${d.chat!.map((m) => `<li><span class="gr"><b class="bl">${m.deleted ? "Removed message" : esc(m.text)}</b><span class="mu">${esc(m.who)}${m.teacher ? " (teacher)" : ""}, ${esc(when(m.at))}</span></span></li>`).join("")}</ul>` : `<p class="mu">No messages.</p>`)}
${(d.ratings ?? []).length ? card("rpRate", "Ratings", `<ul class="rl">${d.ratings!.map((r) => `<li><span class="gr"><b class="bl">${r.stars} of 5 stars${r.comment ? `: ${esc(r.comment)}` : ""}</b><span class="mu">${esc(r.who)}, ${esc(when(r.at))}</span></span></li>`).join("")}</ul>`) : ""}
${d.teacher_month ? card("rpTm", "This teacher this month", `<p class="mu">${plural(d.teacher_month.classes ?? 0, "class", "classes")}, ${d.teacher_month.flagged} with a problem.</p>`) : ""}</aside></div>`;
  };
  main.innerHTML = back + skeleton("profile");
  try { d = await api.old<Report>(url); draw(); } catch (e) { fail(main, e); return; }
  const send = async (path: string, body: unknown, ok: string, method: "POST" | "DELETE" = "POST") => {
    st.busy = true; draw();
    try { await api.old(path, { method, body }); d = await api.old<Report>(url); st.open = ""; toast(ok); } catch (e) { toast(errText(e, "save that")); }
    st.busy = false; draw();
  };
  onClick(main, async (a, v) => {
    if (a === "open") { st.open = v; draw(); (document.getElementById("rpReason") ?? document.getElementById("rpNote"))?.focus(); }
    if (a === "close") { st.open = ""; draw(); }
    if (a === "decideGo") await send(`/api/admin/lessons/${id}/decide`, { outcome: v, note: val("rpNote").trim() }, "Decision saved. The teacher and the parent are told.");
    if (a === "reviewGo") await send(`/api/admin/live/${id}/review`, { status: val("rpStatus"), note: val("rpNote").trim(), tell_teacher: (document.getElementById("rpTell") as HTMLInputElement | null)?.checked ?? true }, "Decision saved.");
    if (a === "endGo" || a === "removeGo") {
      const reason = val("rpReason").trim();
      if (reason.length < 3) { toast("Write the reason first. The teacher sees it."); document.getElementById("rpReason")?.focus(); return; }
      if (a === "endGo") await send(`/api/admin/live/${id}`, { action: "end", reason }, "The class has ended.");
      else { try { await api.old(`/api/admin/live/${id}`, { method: "DELETE", body: { reason } }); location.href = "/admin-live"; } catch (e) { toast(errText(e, "remove the class")); } }
    }
  });
}

// ================================================================== Learning planner
type PDay = { day: string; in_month: boolean; past: boolean; today: boolean; takers: number; avg: number | null; quiz: { title: string; status: string; n: number } | null };
type PWeek = { week: string; career: { key: string; name: string; area_label: string }; planned: boolean; note: string };
type PSet = { on: boolean; at?: string; days?: number };
type POv = { month: string; today: string; days: PDay[]; careers: { key: string; name: string }[]; queue: PWeek[]; kpis: { learners: number; yesterday_takers: number; yesterday_pct: number; yesterday_avg: number | null; planned_30: number; gaps_30: number; next_gap: string | null; drafts_30: number; admin_questions: number; career_now?: { name: string } | null }; settings: Record<"remind_ready" | "remind_evening" | "remind_last" | "remind_parents", PSet> };
type Q = { id?: number; question: string; options: string[]; correct: number; why: string; course?: string; module?: string; source?: string };
type PDayD = { day: string; quiz: { title: string; status: string; pass_pct: number; questions: Q[] } | null; results: { takers: number; passed: number; avg: number | null; per_question: { right: number | null }[] } | null; all_takers: number; locked: boolean };

export async function renderAdminPlannerWeb(root: HTMLElement, s: Shell) {
  const main = adminFrame(root, s, "planner", "/admin-planner", "Learning planner");
  const st = { month: "", pick: "", panel: "" as "" | "reminders" | "career" | "bank", sure: "", plan: null as null | { title: string; pass: string; chosen: Q[]; writing: boolean; nq: { question: string; options: string[]; correct: number; why: string } }, bank: [] as Q[], busy: false, editWeek: "" };
  let d: POv, dd: PDayD | null = null;
  const addMonth = (m: string, n: number) => { const [y, mo] = m.split("-").map(Number); const x = new Date(Date.UTC(y, mo - 1 + n, 1)); return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, "0")}`; };
  const monthName = (m: string) => new Date(`${m}-01T12:00:00Z`).toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const loadDay = async () => { dd = st.pick ? await api.old<PDayD>(`/api/admin/planner/day/${st.pick}`).catch(() => null) : null; };
  const load = async () => { d = await api.old<POv>(`/api/admin/planner/overview${st.month ? `?month=${st.month}` : ""}`); st.month = d.month; if (!st.pick) st.pick = d.today; await loadDay(); };
  const dayCard = () => {
    if (!st.pick) return "";
    const q = dd && dd.day === st.pick ? dd.quiz : null;
    const future = st.pick >= d.today;
    const isToday = st.pick === d.today;
    return `<section class="card" aria-labelledby="plDay"><p class="mu" id="plDay">${isToday ? "Today, " : ""}${esc(dayLong(st.pick))}</p>${!dd || dd.day !== st.pick ? skLines(3) : q
      ? `<div class="fx1" style="border: 0; padding-bottom: 4px"><span class="av" style="width: 42px; height: 42px; border-radius: 10px; background: ${q.status === "draft" ? "#FFF1D6; color: #8A5A00" : "#E3F6EE; color: #17694F"}">${q.status === "draft" ? "D" : "Q"}</span><span class="gr"><b class="bl">${esc(q.title)}</b><span class="mu">${plural(q.questions.length, "question")}, pass mark ${q.pass_pct}%.${dd.results ? ` ${plural(dd.results.takers, "learner")} took it${dd.results.avg !== null ? `, ${dd.results.avg}% average` : ""}.` : ""}</span></span></div>
<ol style="margin: 6px 0 0 18px; padding: 0">${q.questions.slice(0, 5).map((x, i) => `<li style="margin: 4px 0">${esc(x.question)}<span class="mu bl">Answer: ${esc(x.options[x.correct] ?? "")}${dd!.results?.per_question?.[i]?.right != null ? `, ${dd!.results!.per_question[i].right}% got it right` : ""}</span></li>`).join("")}</ol>`
      : `<p style="margin: 8px 0">Not planned. Each learner gets an automatic quiz from their own courses.${dd.all_takers ? ` ${plural(dd.all_takers, "learner")} took it.` : ""}</p>`}
${future ? `<div style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px"><button type="button" class="bt" data-a="plan">${q ? "Change it" : "Plan this day"}</button>${q?.status === "draft" ? `<button type="button" class="bt q" data-a="pubDay">Publish</button>` : ""}${q ? (st.sure === "auto" ? `<button type="button" class="bt" style="background: #C42B2B" data-a="autoGo">Yes, make it automatic</button><button type="button" class="tx" data-a="keep">Keep</button>` : `<button type="button" class="bt q" data-a="sure" data-v="auto">Back to automatic</button>`) : ""}</div>` : ""}</section>`;
  };
  const side = () => {
    const k = d.kpis, set = d.settings;
    const rem = [set.remind_evening?.on ? "Evening" : "", set.remind_last?.on ? "last chance" : "", set.remind_parents?.on ? "parents" : ""].filter(Boolean).join(", ") || "All off";
    const more = (ic: string, t: string, sub: string, a: string) => `<li><button type="button" class="rw" style="width: 100%; border: 0; background: none; text-align: left; display: flex; gap: 11px; align-items: center; padding: 8px 0; cursor: pointer" data-a="${a}" aria-expanded="${st.panel === a.slice(1)}"><span class="av" style="width: 34px; height: 34px; border-radius: 9px; background: #EEF1FD; color: #2F49C9">${ICON(ic)}</span><span class="gr" style="flex: 1"><b class="bl">${t}</b><span class="mu">${esc(sub)}</span></span>${ICON("chevRight")}</button></li>`;
    return `${dayCard()}<section class="card" aria-labelledby="plMore"><h2 id="plMore">More</h2><ul class="rl" style="list-style: none; padding: 0; margin: 6px 0 0">
${more("addFile", plural(k.drafts_30, "draft"), k.drafts_30 ? "In the next 30 days" : "Nothing waiting", "pdrafts")}${more("book", "Question bank", plural(k.admin_questions, "question") + " written by admins", "pbank")}${more("alarm", "Reminders", rem, "preminders")}${more("career", "Career of the week", `${k.career_now?.name ?? "Automatic"}, until Sunday`, "pcareer")}</ul></section>
<section class="card" aria-labelledby="plY"><div class="hb"><h2 id="plY">Yesterday's quiz</h2></div><div class="hb" style="margin: 8px 0 6px"><b>${k.yesterday_pct}% took it</b><span class="mu">${n0(k.yesterday_takers)} of ${n0(k.learners)}</span></div><div style="height: 8px; border-radius: 4px; background: #E6E9F0; overflow: hidden"><i style="display: block; height: 100%; width: ${Math.min(100, k.yesterday_pct)}%; background: #4361EE"></i></div>${k.yesterday_avg !== null ? `<p class="mu" style="margin-top: 8px">${k.yesterday_avg}% average score.</p>` : ""}</section>`;
  };
  const panel = () => {
    if (st.panel === "reminders") {
      const rows: [keyof POv["settings"], string, (x: PSet) => string][] = [["remind_ready", "Today's quiz is ready", (x) => `In the morning at ${x.at ?? ""}`], ["remind_evening", "Evening reminder", (x) => `At ${x.at ?? ""} to learners who haven't taken it`], ["remind_last", "Last chance", (x) => `At ${x.at ?? ""}, before the quiz closes`], ["remind_parents", "Tell parents", (x) => `When their child missed ${x.days ?? 3} days in a row`]];
      return `<section class="card" aria-labelledby="plRem" style="margin-top: 16px"><div class="hb"><h2 id="plRem">Daily quiz reminders</h2><button type="button" class="tx" data-a="pnone">Close</button></div><ul class="rl">${rows.map(([key, t, sub]) => `<li><span class="gr"><b class="bl">${t}</b><span class="mu">${esc(sub(d.settings[key] ?? { on: false }))}</span></span>${toggle(t, !!d.settings[key]?.on, "rem", key)}</li>`).join("")}</ul></section>`;
    }
    if (st.panel === "career") {
      return `<section class="card" aria-labelledby="plCar" style="margin-top: 16px"><div class="hb"><h2 id="plCar">Career of the week</h2><button type="button" class="tx" data-a="pnone">Close</button></div><p class="mu">Learners see it on their Career page all week.</p><ul class="rl">${d.queue.map((w) => st.editWeek === w.week
        ? `<li style="flex-wrap: wrap; gap: 8px"><b class="bl" style="width: 100%">Week of ${esc(dayShort(w.week))}</b>${sel("plCareer", "Career", d.careers.map((c) => [c.key, c.name] as [string, string]), w.career.key)}<input class="inp" id="plNote" style="flex: 1; min-width: 200px" placeholder="A note for learners (optional)" value="${esc(w.note || "")}"><button type="button" class="bt" data-a="weekGo" data-v="${w.week}">Save</button><button type="button" class="tx" data-a="weekNo">Cancel</button></li>`
        : `<li><span class="gr"><b class="bl">${esc(w.career.name)}</b><span class="mu">Week of ${esc(dayShort(w.week))}, ${esc(w.career.area_label)}${w.note ? `. ${esc(w.note)}` : ""}</span></span>${tag(w.planned ? "Chosen" : "Automatic", w.planned ? "gt" : "")}<button type="button" class="pill" data-a="week" data-v="${w.week}">Change</button></li>`).join("")}</ul></section>`;
    }
    if (st.panel === "bank") {
      return `<section class="card" aria-labelledby="plBank" style="margin-top: 16px"><div class="hb"><h2 id="plBank">Question bank</h2><button type="button" class="tx" data-a="pnone">Close</button></div>${st.bank.length ? `<ol style="margin: 6px 0 0 18px; padding: 0">${st.bank.map((x) => `<li style="margin: 6px 0">${esc(x.question)}<span class="mu bl">Answer: ${esc(x.options[x.correct] ?? "")}</span></li>`).join("")}</ol>` : `<p class="mu">No questions yet. Write them while you plan a day.</p>`}</section>`;
    }
    return "";
  };
  const planner = () => {
    const p = st.plan!;
    const has = (x: Q) => p.chosen.some((c) => c.question === x.question);
    const left = p.writing
      ? `<section class="card" aria-labelledby="pqW"><h2 id="pqW">Write a question</h2><label class="lab" style="margin-top: 12px">Question<textarea class="tin" id="pqQ" style="height: 70px; padding-top: 8px" maxlength="500">${esc(p.nq.question)}</textarea></label>
${p.nq.options.map((o, i) => `<div style="display: flex; gap: 10px; align-items: flex-end; margin-top: 10px"><label style="display: flex; gap: 6px; align-items: center; height: 40px; white-space: nowrap"><input type="radio" name="pqC" value="${i}"${p.nq.correct === i ? " checked" : ""}> Correct</label><label class="lab" style="flex: 1; margin: 0">Answer ${i + 1}<input class="tin" data-opt="${i}" maxlength="200" value="${esc(o)}"></label></div>`).join("")}
<label class="lab" style="margin-top: 10px">Why it's right (optional)<input class="tin" id="pqWhy" maxlength="300" value="${esc(p.nq.why)}"></label><div class="act2"><button type="button" class="bt" data-a="qSave">Save question</button><button type="button" class="bt q" data-a="qBack">Back</button></div></section>`
      : `<section class="card" aria-labelledby="pqT"><h2 id="pqT">The quiz</h2><div style="display: grid; grid-template-columns: 2fr 1fr; gap: 12px; margin-top: 10px"><label class="lab">Title<input class="tin" id="pqTitle" maxlength="80" value="${esc(p.title)}"></label><label class="lab">Pass mark (%)<input class="tin" id="pqPass" inputmode="numeric" value="${esc(p.pass)}"></label></div>
<p class="lab" style="margin-top: 16px">Questions in this quiz: ${p.chosen.length}</p>${p.chosen.length ? `<ol style="margin: 6px 0 0 18px; padding: 0">${p.chosen.map((x, i) => `<li style="margin: 6px 0; display: list-item"><span style="display: flex; gap: 8px; align-items: center"><span style="flex: 1">${esc(x.question)}</span><button type="button" class="tx" data-a="qOut" data-v="${i}" aria-label="Take question ${i + 1} out">Take out</button></span></li>`).join("")}</ol>` : `<p class="mu">Choose questions from the bank, or write a new one.</p>`}</section>
<section class="card" aria-labelledby="pqB"><div class="hb"><h2 id="pqB">Questions admins wrote</h2><button type="button" class="bt q" data-a="qWrite">Write one</button></div>${st.bank.length ? `<ul class="rl">${st.bank.map((x, i) => `<li><label style="display: flex; gap: 10px; align-items: center; width: 100%; cursor: pointer"><input type="checkbox" data-a="qPick" data-v="${i}"${has(x) ? " checked" : ""}><span class="gr"><b class="bl" style="font-weight: 500">${esc(x.question)}</b><span class="mu">Answer: ${esc(x.options[x.correct] ?? "")}</span></span></label></li>`).join("")}</ul>` : `<p class="mu">No questions yet.</p>`}</section>`;
    return `<a class="bk" href="/admin-planner" data-a="planClose">${ICON("chevRight").replace("<svg", '<svg style="transform: rotate(180deg)"')}Learning planner</a>${head(`Plan ${esc(dayLong(st.pick))}`, "One quiz for every learner that day.", `<button type="button" class="bt q" data-a="planSave" data-v="draft"${st.busy ? " disabled" : ""}>Save as draft</button><button type="button" class="bt" data-a="planSave" data-v="ready"${st.busy ? " disabled" : ""}>Plan it</button>`)}<div class="gm" style="display: grid"><div class="st1">${left}</div><aside class="st1"><section class="card"><h2>Good to know</h2><p class="mu" style="margin-top: 8px">A planned quiz goes to every learner on its day. A draft waits until you publish it. A day with no plan runs automatically from each learner's courses.</p></section></aside></div>`;
  };
  const draw = () => {
    if (st.plan) { main.innerHTML = planner(); return; }
    const k = d.kpis;
    const cell = (x: PDay) => {
      const tone = x.quiz ? (x.quiz.status === "draft" ? "pd" : "pp") : "pa";
      const word = x.quiz ? (x.quiz.status === "draft" ? "Draft" : "Planned") : x.past ? (x.takers ? `${x.takers} took it` : "Auto") : "Auto";
      return `<button type="button" class="pc ${tone}${x.in_month ? "" : " out"}${x.day === st.pick ? " on" : ""}" data-a="day" data-v="${x.day}" aria-pressed="${x.day === st.pick}" aria-label="${esc(dayLong(x.day))}: ${x.quiz ? `${esc(x.quiz.title)}, ${word}` : "automatic quiz"}${x.takers ? `, ${x.takers} took it` : ""}"><span class="${x.today ? "td" : ""}">${Number(x.day.slice(8))}</span><small>${word}</small></button>`;
    };
    main.innerHTML = head("Learning planner", "One quiz for each day. The career of the week. Reminders.", `${k.drafts_30 ? (st.sure === "pub" ? `<button type="button" class="bt" data-a="pubGo">Yes, publish ${plural(k.drafts_30, "draft")}</button><button type="button" class="tx" data-a="keep">Keep</button>` : `<button type="button" class="bt q" data-a="sure" data-v="pub">Publish every draft</button>`) : ""}<button type="button" class="bt" data-a="planNext">${ICON("plus") || "+"}Plan a day</button>`)
      + `<div class="gm" style="display: grid"><div class="st1"><section class="card" aria-labelledby="plCal"><div class="hb"><div style="display: flex; align-items: center; gap: 6px"><button type="button" class="ib" aria-label="Month before" data-a="mon" data-v="-1">${ICON("chevRight").replace("<svg", '<svg style="transform: rotate(180deg)"')}</button><h2 id="plCal" style="min-width: 150px; text-align: center">${esc(monthName(d.month))}</h2><button type="button" class="ib" aria-label="Next month" data-a="mon" data-v="1">${ICON("chevRight")}</button></div><span class="mu plg"><i class="lp"></i>Planned <i class="ld"></i>Draft <i class="la"></i>Automatic</span></div>
<div class="pcal" role="grid" aria-label="${esc(monthName(d.month))}">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((w) => `<span class="mu" role="columnheader">${w}</span>`).join("")}${d.days.map(cell).join("")}</div>
<p class="mu" style="margin-top: 12px">A day with no plan runs automatically. Eschool picks the quiz from each learner's courses. ${n0(k.planned_30)} planned in the next 30 days.</p></section>${panel()}</div><aside class="st1" id="plSide">${side()}</aside></div>`;
  };
  loading(main, "Learning planner", "the planner");
  try { await load(); draw(); } catch (e) { fail(main, e); return; }
  const done = async (t: string) => { toast(t); st.sure = ""; await load().catch(() => {}); draw(); };
  const readPlan = () => { const p = st.plan; if (!p) return; if (document.getElementById("pqTitle")) { p.title = val("pqTitle"); p.pass = val("pqPass").replace(/[^0-9]/g, ""); } if (document.getElementById("pqQ")) { p.nq.question = val("pqQ"); p.nq.why = val("pqWhy"); document.querySelectorAll<HTMLInputElement>("[data-opt]").forEach((el) => { p.nq.options[Number(el.dataset.opt)] = el.value; }); const c = document.querySelector<HTMLInputElement>('input[name="pqC"]:checked'); if (c) p.nq.correct = Number(c.value); } };
  const openPlan = async () => {
    st.bank = (await api.old<{ questions: Q[] }>("/api/admin/planner/questions").catch(() => ({ questions: [] as Q[] }))).questions ?? [];
    const q = dd && dd.day === st.pick ? dd.quiz : null;
    st.plan = { title: q?.title ?? "Daily Quiz", pass: String(q?.pass_pct ?? 60), chosen: q?.questions?.slice() ?? [], writing: false, nq: { question: "", options: ["", "", "", ""], correct: 0, why: "" } };
    draw(); window.scrollTo(0, 0);
  };
  onClick(main, async (a, v, el) => {
    switch (a) {
      case "day": st.pick = v; st.sure = ""; dd = null; put("plSide", side()); document.querySelectorAll(".pc").forEach((b) => { b.classList.toggle("on", (b as HTMLElement).dataset.v === v); b.setAttribute("aria-pressed", String((b as HTMLElement).dataset.v === v)); }); await loadDay(); put("plSide", side()); return;
      case "mon": st.month = addMonth(st.month, Number(v)); try { d = await api.old<POv>(`/api/admin/planner/overview?month=${st.month}`); draw(); } catch { toast("Couldn't load that month."); } return;
      case "sure": st.sure = v; draw(); return;
      case "keep": st.sure = ""; draw(); return;
      case "pubGo": try { await api.old("/api/admin/planner/publish", { method: "POST", body: {} }); await done("Every draft is published."); } catch (e) { toast(errText(e, "publish")); } return;
      case "pubDay": try { await api.old("/api/admin/planner/publish", { method: "POST", body: { days: [st.pick] } }); await done("Published."); } catch (e) { toast(errText(e, "publish it")); } return;
      case "autoGo": try { await api.old(`/api/admin/planner/day/${st.pick}`, { method: "DELETE" }); await done("This day is automatic again."); } catch (e) { toast(errText(e, "change it")); } return;
      case "planNext": st.pick = d.kpis.next_gap && d.kpis.next_gap >= d.today ? d.kpis.next_gap : d.today; await loadDay(); await openPlan(); return;
      case "plan": await openPlan(); return;
      case "planClose": st.plan = null; draw(); return;
      case "pdrafts": { const first = d.days.find((x) => x.quiz?.status === "draft" && x.day >= d.today); if (first) { st.pick = first.day; await loadDay(); draw(); } else toast("No drafts this month."); return; }
      case "pbank": st.bank = (await api.old<{ questions: Q[] }>("/api/admin/planner/questions").catch(() => ({ questions: [] as Q[] }))).questions ?? []; st.panel = st.panel === "bank" ? "" : "bank"; draw(); return;
      case "preminders": st.panel = st.panel === "reminders" ? "" : "reminders"; draw(); return;
      case "pcareer": st.panel = st.panel === "career" ? "" : "career"; draw(); return;
      case "pnone": st.panel = ""; draw(); return;
      case "rem": { const key = v as keyof POv["settings"]; const on = !d.settings[key]?.on; try { await api.old("/api/admin/planner/settings", { method: "PUT", body: { [key]: { ...d.settings[key], on } } }); d.settings[key] = { ...d.settings[key], on }; el.setAttribute("aria-checked", String(on)); toast("Reminders saved."); put("plSide", side()); } catch (e) { toast(errText(e, "save the reminders")); } return; }
      case "week": st.editWeek = v; draw(); return;
      case "weekNo": st.editWeek = ""; draw(); return;
      case "weekGo": try { await api.old(`/api/admin/planner/week/${v}`, { method: "PUT", body: { career_key: val("plCareer"), note: val("plNote").trim() } }); st.editWeek = ""; await done("Career saved."); } catch (e) { toast(errText(e, "save the career")); } return;
      case "qWrite": readPlan(); st.plan!.writing = true; draw(); document.getElementById("pqQ")?.focus(); return;
      case "qBack": readPlan(); st.plan!.writing = false; draw(); return;
      case "qOut": readPlan(); st.plan!.chosen.splice(Number(v), 1); draw(); return;
      case "qPick": { readPlan(); const x = st.bank[Number(v)]; const p = st.plan!; p.chosen = p.chosen.some((c) => c.question === x.question) ? p.chosen.filter((c) => c.question !== x.question) : [...p.chosen, x]; draw(); return; }
      case "qSave": {
        readPlan(); const nq = st.plan!.nq; const options = nq.options.map((o) => o.trim()).filter(Boolean);
        if (nq.question.trim().length < 3 || options.length < 2) { toast("Write the question and at least two answers."); return; }
        const q: Q = { question: nq.question.trim(), options, correct: Math.min(nq.correct, options.length - 1), why: nq.why.trim(), source: "admin" };
        try { await api.old("/api/admin/planner/questions", { method: "POST", body: q }); st.plan!.chosen.push(q); st.plan!.nq = { question: "", options: ["", "", "", ""], correct: 0, why: "" }; st.plan!.writing = false; st.bank = (await api.old<{ questions: Q[] }>("/api/admin/planner/questions")).questions ?? st.bank; draw(); toast("Question saved and added."); } catch (e) { toast(errText(e, "save the question")); }
        return;
      }
      case "planSave": {
        readPlan(); const p = st.plan!;
        if (!p.chosen.length) { toast("Add at least one question."); return; }
        const pass = Math.min(100, Math.max(20, Number(p.pass) || 60));
        st.busy = true; draw();
        try {
          await api.old(`/api/admin/planner/day/${st.pick}`, { method: "PUT", body: { title: p.title.trim() || "Daily Quiz", pass_pct: pass, status: v, courses: [], grades: [], countries: [], questions: p.chosen.map((x) => ({ question: x.question, options: x.options, correct: x.correct, why: x.why ?? "", course: x.course ?? "", module: x.module ?? "", source: x.source ?? "admin" })) } });
          st.plan = null; st.busy = false; await done(v === "draft" ? "Saved as a draft." : "Planned.");
        } catch (e) { st.busy = false; draw(); toast(errText(e, "save the quiz")); }
        return;
      }
    }
  });
  main.addEventListener("click", (ev) => { if ((ev.target as HTMLElement).closest('[data-a="planClose"]')) ev.preventDefault(); }, true);
}

// ================================================================== Resources
type Res = { id: number; title: string; description: string; category: string; subject: string; grade: string; file_category: string; ext: string; size: number; privacy: string; views: number; downloads: number; likes: number; saves: number; uploaded: string; by: string; announced: boolean; url: string };
type ResList = { items: Res[]; total: number; page: number; pages: number };
type ResOv = { totals: { resources: number; public: number; private: number; views: number; downloads: number; likes: number; saves: number; storage: number; video_storage: number }; attention: { missing: number; nocover: number; nodesc: number; private: number; unseen: number } };
const RSUBJ: [string, string][] = [["mathematics", "Mathematics"], ["science", "Science"], ["programming", "Physics"], ["arts", "Chemistry"], ["business", "Business"], ["languages", "Languages"], ["general", "General"]];
const GRADES: [string, string][] = Array.from({ length: 11 }, (_, i) => [`grade-${i + 1}`, `Grade ${i + 1}`]);
const KCOL: Record<string, string> = { video: "#2E7D32", pdf: "#C2410C", audio: "#0F766E", doc: "#B4235C", image: "#6D28D9", presentation: "#A16207", spreadsheet: "#15803D" };

export async function renderAdminResourcesWeb(root: HTMLElement, s: Shell) {
  const main = adminFrame(root, s, "resources", "/admin_resources", "Resources");
  const st = { q: "", subject: "", show: "", page: 1, open: 0, sure: "", picked: new Set<number>(), adding: false, busy: false };
  let ov: ResOv, list: ResList;
  const query = () => { const p = new URLSearchParams({ page: String(st.page) }); if (st.q) p.set("q", st.q); if (st.subject) p.set("category", st.subject); if (st.show === "public" || st.show === "private") p.set("privacy", st.show); else if (st.show) p.set("attention", st.show); return `/api/admin/resources/list?${p}`; };
  const form = (r?: Res) => `<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px"><label class="lab" style="grid-column: 1 / -1">Title<input class="tin" id="rsTitle" maxlength="150" value="${esc(r?.title ?? "")}"></label><label class="lab" style="grid-column: 1 / -1">Description<textarea class="tin" id="rsDesc" style="height: 70px; padding-top: 8px" maxlength="2000">${esc(r?.description ?? "")}</textarea></label>
<label class="lab">Subject${sel("rsSubj", "Subject", RSUBJ, r?.category ?? "general").replace('class="inp"', 'class="tin"')}</label><label class="lab">Class${sel("rsGrade", "Class", GRADES, r?.grade || "grade-1").replace('class="inp"', 'class="tin"')}</label><label class="lab">Who sees it${sel("rsPriv", "Who sees it", [["public", "Learners"], ["private", "Only admins"]], r?.privacy ?? "public").replace('class="inp"', 'class="tin"')}</label></div>`;
  const table = () => {
    const cols = "grid-template-columns: 28px minmax(230px,2.4fr) 1.1fr .9fr 1fr .6fr .6fr .6fr 70px";
    const rows = list.items.map((r) => {
      const row = `<div class="dr" role="row" style="${cols}"><span role="cell"><input type="checkbox" aria-label="Choose ${esc(r.title)}" data-a="pick" data-v="${r.id}"${st.picked.has(r.id) ? " checked" : ""}></span><span role="cell"><span class="who"><span class="av" style="border-radius: 9px; background: ${KCOL[r.file_category] ?? "#4361EE"}; color: #fff">${esc(initials(r.subject || r.title).slice(0, 1))}</span><span style="min-width: 0"><b class="bl">${esc(r.title)}</b><span class="mu">${esc((r.ext || r.file_category).toUpperCase())}, ${bytes(r.size)}</span></span></span></span><span role="cell">${esc(r.subject)}</span><span role="cell">${esc(r.grade ? r.grade.replace("grade-", "Grade ") : "")}</span><span role="cell">${r.privacy === "public" ? tag("Public", "gt") : tag("Private")}</span><span role="cell">${n0(r.views)}</span><span role="cell">${n0(r.likes)}</span><span role="cell">${n0(r.saves)}</span><span role="cell"><button type="button" class="pill" data-a="open" data-v="${r.id}" aria-expanded="${st.open === r.id}">${st.open === r.id ? "Close" : "Open"}</button></span></div>`;
      if (st.open !== r.id) return row;
      return `${row}<div class="dr" style="display: block; background: #F7F8FC; padding: 16px; border-radius: 10px; margin: 4px 0 8px">${form(r)}<p class="mu" style="margin-top: 10px">${n0(r.downloads)} downloads. Added ${esc(when(r.uploaded))} by ${esc(r.by)}.${r.announced ? " Learners were told about it." : ""} <a class="tx" href="${esc(r.url)}" target="_blank" rel="noopener">Open the file</a></p>
<div class="act2"><button type="button" class="bt" data-a="save" data-v="${r.id}"${st.busy ? " disabled" : ""}>Save</button>${st.sure === `del${r.id}` ? `<button type="button" class="bt" style="background: #C42B2B" data-a="delGo" data-v="${r.id}">Yes, delete it for good</button><button type="button" class="tx" data-a="keep">Keep</button>` : `<button type="button" class="bt q" data-a="sure" data-v="del${r.id}">Delete</button>`}</div></div>`;
    }).join("");
    const n = st.picked.size;
    const bulk = n ? `<div class="hb" style="background: #EEF1FD; border-radius: 12px; padding: 10px 14px; margin-bottom: 12px; flex-wrap: wrap; gap: 8px"><b>${n} chosen</b><span style="display: flex; flex-wrap: wrap; gap: 8px">${st.sure === "bulkdel" ? `<button type="button" class="bt" style="background: #C42B2B" data-a="bulk" data-v="delete">Yes, delete ${n}</button><button type="button" class="tx" data-a="keep">Keep</button>` : `<button type="button" class="bt" data-a="tell">Tell learners</button><button type="button" class="bt q" data-a="bulk" data-v="public">Make public</button><button type="button" class="bt q" data-a="bulk" data-v="private">Make private</button><button type="button" class="bt q" data-a="sure" data-v="bulkdel">Delete</button><button type="button" class="tx" data-a="clear">Clear</button>`}</span></div>` : "";
    return `<div class="hb" style="margin: 14px 0 12px; flex-wrap: wrap; gap: 10px">${chips([["", "All"], ["public", "Public"], ["private", "Private"], ["nodesc", "No description"], ["unseen", "Not opened"], ["missing", "File missing"]], st.show, "show")}<span class="mu">${n0(list.items.length)} of ${n0(list.total)}</span></div>${bulk}
<section class="card" aria-label="Resources"><div class="tbw"><div class="dtb" role="table"><div class="dr dh" role="row" style="${cols}"><span role="columnheader"></span><span role="columnheader">File</span><span role="columnheader">Subject</span><span role="columnheader">Class</span><span role="columnheader">Who sees it</span><span role="columnheader">Views</span><span role="columnheader">Likes</span><span role="columnheader">Saves</span><span role="columnheader"></span></div>${rows}</div></div>
${list.items.length ? "" : `<p class="mu" style="padding: 14px 0 0">No resource matches.</p>`}
${list.pages > 1 ? `<div class="hb" style="margin-top: 12px"><button type="button" class="bt q" data-a="page" data-v="-1"${st.page <= 1 ? " disabled" : ""}>Back</button><span class="mu">Page ${st.page} of ${list.pages}</span><button type="button" class="bt q" data-a="page" data-v="1"${st.page >= list.pages ? " disabled" : ""}>Next</button></div>` : ""}</section>`;
  };
  const draw = () => {
    const t = ov.totals, at = ov.attention;
    const need = at.missing + at.nodesc + at.nocover + at.unseen;
    const parts = [at.missing ? `${at.missing} missing` : "", at.nodesc ? `${at.nodesc} with no description` : "", at.nocover ? `${at.nocover} videos with no cover` : "", at.unseen ? `${at.unseen} never opened` : ""].filter(Boolean).join(", ");
    const add = st.adding ? `<section class="card" aria-labelledby="rsAdd" style="margin-bottom: 16px"><div class="hb"><h2 id="rsAdd">Add a resource</h2><button type="button" class="tx" data-a="addNo">Cancel</button></div><label class="lab" style="margin: 10px 0 12px">File<input class="tin" type="file" id="rsFile" style="padding-top: 8px"></label>${form()}<label style="display: flex; gap: 8px; align-items: center; margin-top: 12px"><input type="checkbox" id="rsTell"> Tell learners about it</label><div class="act2"><button type="button" class="bt" data-a="upload"${st.busy ? " disabled" : ""}>${st.busy ? "Uploading…" : "Upload"}</button></div></section>` : "";
    main.innerHTML = head("Resources", `${n0(t.resources)} files for learners: ${n0(t.public)} public, ${n0(t.private)} only admins.`, st.adding ? "" : `<button type="button" class="bt" data-a="add">${ICON("plus") || "+"}Add a resource</button>`) + add
      + `<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; margin-bottom: 16px"><section class="card" aria-labelledby="rsSt"><div class="hb"><h2 id="rsSt">${bytes(t.storage)} used</h2><span class="mu">${bytes(t.video_storage)} of it videos</span></div><p class="mu" style="margin-top: 8px">${n0(t.views)} views, ${n0(t.downloads)} downloads, ${n0(t.likes)} likes and ${n0(t.saves)} saves so far.</p></section>
<section class="card" style="display: flex; flex-direction: row; align-items: center; gap: 14px"><span class="av" style="width: 44px; height: 44px; border-radius: 11px; background: ${need ? "#FFF1D6; color: #8A5A00" : "#E3F6EE; color: #17694F"}">${ICON(need ? "alarm" : "check")}</span><div style="flex: 1"><b class="bl">${need ? `${plural(need, "file needs", "files need")} attention` : "Nothing needs attention"}</b><span class="mu">${esc(parts || "Every file has what it needs.")}</span></div>${need ? `<button type="button" class="bt q" data-a="show" data-v="${at.missing ? "missing" : at.nodesc ? "nodesc" : "unseen"}">Fix them</button>` : ""}</section></div>
<div class="fbar"><label class="fld">${ICON("search")}<input type="search" id="rsQ" aria-label="Search resources" placeholder="Title, description or file name" value="${esc(st.q)}"></label>${sel("rsSubject", "Subject", [["", "Every subject"], ...RSUBJ], st.subject)}</div><div id="rsTable">${table()}</div>`;
  };
  const loadList = async () => { list = await api.old<ResList>(query()); };
  const loadAll = async () => { [ov, list] = await Promise.all([api.old<ResOv>("/api/admin/resources/overview?days=30"), api.old<ResList>(query())]); };
  loading(main, "Resources", "resources", "table");
  try { await loadAll(); draw(); } catch (e) { fail(main, e); return; }
  const refresh = async (t: string) => { toast(t); st.sure = ""; st.picked.clear(); await loadAll().catch(() => {}); draw(); };
  const fields = () => ({ title: val("rsTitle").trim(), description: val("rsDesc").trim(), category: val("rsSubj"), difficulty: val("rsGrade"), privacy: val("rsPriv") });
  onClick(main, async (a, v, el) => {
    switch (a) {
      case "show": st.show = v; st.page = 1; await loadList().catch(() => toast("Couldn't load resources.")); put("rsTable", table()); return;
      case "page": st.page += Number(v); await loadList().catch(() => toast("Couldn't load the page.")); put("rsTable", table()); return;
      case "open": st.open = st.open === Number(v) ? 0 : Number(v); st.sure = ""; put("rsTable", table()); return;
      case "sure": st.sure = v; put("rsTable", table()); return;
      case "keep": st.sure = ""; put("rsTable", table()); return;
      case "pick": { const id = Number(v); if ((el as HTMLInputElement).checked) st.picked.add(id); else st.picked.delete(id); st.sure = ""; put("rsTable", table()); return; }
      case "clear": st.picked.clear(); put("rsTable", table()); return;
      case "save": { const f = fields(); if (!f.title) { toast("Write a title."); return; } try { await api.old(`/api/resources/${v}`, { method: "PATCH", body: f }); st.open = 0; await refresh("Saved."); } catch (e) { toast(errText(e, "save it")); } return; }
      case "delGo": try { await api.old(`/api/resources/${v}`, { method: "DELETE" }); st.open = 0; await refresh("Deleted."); } catch (e) { toast(errText(e, "delete it")); } return;
      case "bulk": try { await api.old("/api/admin/resources/bulk", { method: "POST", body: { ids: [...st.picked], action: v } }); await refresh(v === "delete" ? "Deleted." : `Now ${v}.`); } catch (e) { toast(errText(e, "change them")); } return;
      case "tell": try { await api.old("/api/admin/resources/announce", { method: "POST", body: { ids: [...st.picked], notify: true } }); await refresh("Learners have been told."); } catch (e) { toast(errText(e, "tell learners")); } return;
      case "add": st.adding = true; draw(); return;
      case "addNo": st.adding = false; draw(); return;
      case "upload": {
        const file = (document.getElementById("rsFile") as HTMLInputElement | null)?.files?.[0];
        const f = fields();
        if (!file) { toast("Choose a file first."); return; }
        const tell = (document.getElementById("rsTell") as HTMLInputElement | null)?.checked;
        const fd = new FormData(); fd.append("file", file, file.name); fd.append("title", f.title || file.name.replace(/\.[^.]+$/, "")); fd.append("description", f.description); fd.append("category", f.category); fd.append("difficulty", f.difficulty); fd.append("privacy", f.privacy);
        st.busy = true; draw();
        try {
          const r = await fetch("/api/upload", { method: "POST", body: fd, credentials: "same-origin", headers: { "X-Requested-With": "XMLHttpRequest" } });
          const j = (await r.json().catch(() => ({}))) as { success?: boolean; message?: string; resource?: { id: number } };
          if (!r.ok || !j.success) throw new Error(j.message || "The file could not be uploaded.");
          if (tell && j.resource?.id) await api.old("/api/admin/resources/announce", { method: "POST", body: { ids: [j.resource.id], notify: true } });
          st.busy = false; st.adding = false; await refresh(tell ? "Uploaded, and learners have been told." : "Uploaded.");
        } catch (e) { st.busy = false; draw(); toast(errText(e, "upload it")); }
        return;
      }
    }
  });
  main.addEventListener("change", async (ev) => { if ((ev.target as HTMLElement).id === "rsSubject") { st.subject = val("rsSubject"); st.page = 1; await loadList().catch(() => {}); put("rsTable", table()); } });
  let t = 0;
  main.addEventListener("input", (ev) => { if ((ev.target as HTMLElement).id !== "rsQ") return; st.q = val("rsQ").trim(); st.page = 1; clearTimeout(t); t = window.setTimeout(async () => { await loadList().catch(() => {}); put("rsTable", table()); }, 300); });
}

// ================================================================== Reviews and community
type MItem = { kind: "review" | "opinion"; id: number; text: string; created_at: string; author: string; author_id: number; author_role: string; stars?: number; target?: string; reply?: string | null; reply_harsh?: string[] | null; tag?: string; anonymous?: boolean; likes?: number; report_reasons?: string[]; harsh: string[] | null; reports: number; hidden: boolean; status: string; new: boolean };
type Mod = { items: MItem[]; total: number; counts: Record<string, number>; reasons: Record<string, string>; kpis: { needs: number; new: number; reviews: number; opinions: number; avg: number | null; low: number; reported: number; hidden: number; warnings_30: number; repeat: number } };
type Warns = { warnings: { id: number; name: string; user_id: number; level: string; reason_label: string; note: string; removed: boolean; told_parent: boolean; created_at: string; by: string; read: boolean }[]; repeat: { name: string; user_id: number; total: number }[] };

export async function renderAdminReviewsWeb(root: HTMLElement, s: Shell) {
  const main = adminFrame(root, s, "reviews", "/admin-reviews", "Reviews and posts");
  const st = { view: "needs", filter: "all", q: "", open: "", side: "" as "" | "warnings" | "words", busy: false };
  let d: Mod, w: Warns | null = null, words: { words: string[]; default: string[] } | null = null;
  const load = async () => { d = await api.old<Mod>(`/api/admin/moderation?${new URLSearchParams({ view: st.view, filter: st.filter, sort: "new", ...(st.q ? { q: st.q } : {}) })}`); };
  const item = (x: MItem) => {
    const k = `${x.kind}-${x.id}`;
    const sub = x.kind === "review" ? `Review of ${esc(x.target ?? "a teacher")}` : `Study tip${x.tag ? `, ${esc(x.tag)}` : ""}`;
    const tags = [x.new ? tag("New", "bt2") : "", x.harsh?.length ? tag(`Harsh: ${x.harsh.slice(0, 3).join(", ")}`, "rt") : "", x.reports ? tag(`${plural(x.reports, "report")}${x.report_reasons?.length ? `: ${x.report_reasons.slice(0, 2).join(", ")}` : ""}`, "rt") : "", x.hidden ? tag("Hidden") : "", x.status === "fine" ? tag("Marked fine", "gt") : x.status === "warned" ? tag("Warned", "ot") : ""].join(" ");
    let form = "";
    if (st.open === `rm:${k}` || st.open === `rr:${k}`) form = `<div style="display: flex; flex-direction: column; gap: 8px; margin-top: 12px"><label class="lab">${st.open.startsWith("rr") ? "Why you remove the teacher's reply. The teacher sees it." : "Why you remove it. The writer sees it."}<textarea class="tin" id="mdReason" style="height: 64px; padding-top: 8px" maxlength="300"></textarea></label><div style="display: flex; gap: 8px"><button type="button" class="bt" style="background: #C42B2B" data-a="${st.open.startsWith("rr") ? "rmReplyGo" : "rmGo"}" data-v="${k}"${st.busy ? " disabled" : ""}>Remove</button><button type="button" class="bt q" data-a="close">Keep</button></div></div>`;
    if (st.open === `wa:${k}` || st.open === `wt:${k}`) {
      const teacher = st.open.startsWith("wt");
      form = `<div style="display: flex; flex-direction: column; gap: 8px; margin-top: 12px"><p class="mu">${teacher ? esc(x.target ?? "The teacher") : esc(x.author)} gets a warning in their notifications. A second warning is their final one.</p><label class="lab">Because it${sel("mdWhy", "Because it", Object.entries(d.reasons).map(([kk, l]) => [kk, l] as [string, string]), "harsh").replace('class="inp"', 'class="tin"')}</label><label class="lab">A note for them (optional)<textarea class="tin" id="mdNote" style="height: 60px; padding-top: 8px" maxlength="300"></textarea></label>${teacher ? "" : `<label style="display: flex; gap: 8px; align-items: center"><input type="checkbox" id="mdRemove" checked> Remove the post too</label>${x.author_role === "student" ? `<label style="display: flex; gap: 8px; align-items: center"><input type="checkbox" id="mdParent"> Tell their parent</label>` : ""}`}<div style="display: flex; gap: 8px"><button type="button" class="bt" style="background: #C42B2B" data-a="warnGo" data-v="${k}:${teacher ? "teacher" : "author"}"${st.busy ? " disabled" : ""}>Send warning</button><button type="button" class="bt q" data-a="close">Cancel</button></div></div>`;
    }
    return `<section class="card" aria-label="${x.kind === "review" ? "Review" : "Tip"} by ${esc(x.author)}" style="margin-bottom: 14px"><div class="hb" style="align-items: flex-start"><span class="who"><span class="av">${esc(initials(x.author))}</span><span><a href="/admin-users?id=${x.author_id}" style="color: inherit; text-decoration: none"><b class="bl">${esc(x.author)}</b></a><span class="mu">${sub}, ${esc(when(x.created_at))}${x.anonymous ? ", shown as anonymous" : ""}${x.kind === "opinion" ? `, ${plural(x.likes ?? 0, "like")}` : ""}</span></span></span>${tag(x.kind === "review" ? `Review, ${x.stars} ${x.stars === 1 ? "star" : "stars"}` : "Study tip", x.kind === "review" ? "bt2" : "")}</div>
<blockquote style="margin: 14px 0 10px; padding: 2px 0 2px 14px; border-left: 3px solid #C9D2F6; font-size: 16px">${x.text ? `“${esc(x.text)}”` : `<span class="mu">No words, only stars.</span>`}</blockquote>${tags.trim() ? `<p style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px">${tags}</p>` : ""}
${x.kind === "review" && x.reply ? `<div style="background: #F7F8FC; border-radius: 10px; padding: 10px 12px; margin-bottom: 10px"><b class="bl" style="font-size: 12.5px">${esc(x.target ?? "The teacher")}'s reply</b><span>${esc(x.reply)}</span>${x.reply_harsh?.length ? ` ${tag(`Harsh: ${x.reply_harsh.slice(0, 3).join(", ")}`, "rt")}` : ""}</div>` : ""}
${form || `<div style="display: flex; flex-wrap: wrap; gap: 8px">${x.status === "fine" ? `<button type="button" class="bt q" data-a="quick" data-v="${k}:unfine">Undo fine</button>` : `<button type="button" class="bt" data-a="quick" data-v="${k}:fine">It's fine</button>`}${x.hidden ? `<button type="button" class="bt q" data-a="quick" data-v="${k}:show">Show it again</button>` : ""}<button type="button" class="bt q" data-a="open" data-v="rm:${k}">Remove</button><button type="button" class="bt q" data-a="open" data-v="wa:${k}">Warn the writer</button>${x.kind === "review" && x.reply ? `<button type="button" class="bt q" data-a="open" data-v="wt:${k}">Warn the teacher</button><button type="button" class="bt q" data-a="open" data-v="rr:${k}">Remove the reply</button>` : ""}</div>`}</section>`;
  };
  const sidePanel = () => {
    if (st.side === "warnings") return `<section class="card" aria-labelledby="mdW" style="margin-bottom: 16px"><div class="hb"><h2 id="mdW">Warnings sent</h2><button type="button" class="tx" data-a="side" data-v="">Close</button></div>${w?.warnings.length ? `<ul class="rl">${w.warnings.slice(0, 20).map((x) => `<li><span class="gr"><a href="/admin-users?id=${x.user_id}" style="color: inherit; text-decoration: none"><b class="bl">${esc(x.name)}, ${esc(x.level)} warning</b></a><span class="mu">It ${esc(x.reason_label)}.${x.note ? ` ${esc(x.note)}` : ""}${x.removed ? " Post removed." : ""}${x.told_parent ? " Parent told." : ""} By ${esc(x.by)}, ${esc(when(x.created_at))}, ${x.read ? "seen" : "not seen yet"}.</span></span></li>`).join("")}</ul>` : `<p class="mu">No warnings sent.</p>`}${w?.repeat.length ? `<p class="mu" style="margin-top: 10px">Warned twice or more: ${w.repeat.map((r) => `<a class="tx" href="/admin-users?id=${r.user_id}">${esc(r.name)}</a> (${r.total})`).join(", ")}. Think about suspending them under Users.</p>` : ""}</section>`;
    if (st.side === "words") return `<section class="card" aria-labelledby="mdHw" style="margin-bottom: 16px"><div class="hb"><h2 id="mdHw">Harsh words list</h2><button type="button" class="tx" data-a="side" data-v="">Close</button></div><p class="mu" style="margin: 6px 0 10px">A review or tip with one of these words is flagged for a look. Press a word to take it off.</p><div class="chs" style="flex-wrap: wrap">${(words?.words ?? []).map((x) => `<button type="button" class="ch" data-a="wordOff" data-v="${esc(x)}" aria-label="Take ${esc(x)} off the list">${esc(x)} ×</button>`).join("")}</div><div style="display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap"><input class="inp" id="mdWord" placeholder="Add a word" style="flex: 1; min-width: 160px"><button type="button" class="bt" data-a="wordAdd">Add</button><button type="button" class="bt q" data-a="wordReset">Back to the starting list</button></div></section>`;
    return "";
  };
  const listHtml = () => d.items.length ? d.items.map(item).join("") : `<section class="card"><div class="none" style="padding: 30px 0">${ICON("reviews")}<p>${st.view === "needs" && st.filter === "all" ? "Nothing needs a look. New reviews and tips with harsh words or reports show here." : "Nothing here."}</p></div></section>`;
  const draw = () => {
    const k = d.kpis, c = d.counts;
    main.innerHTML = head("Reviews and community", "Check teacher reviews and community tips, warn or hide.", `<button type="button" class="bt q" data-a="side" data-v="warnings" aria-expanded="${st.side === "warnings"}">Warnings</button><button type="button" class="bt q" data-a="side" data-v="words" aria-expanded="${st.side === "words"}">Harsh words list</button>`)
      + sidePanel()
      + `<nav class="tbs" role="group" aria-label="Show">${([["needs", `Need a look${k.needs ? ` (${k.needs})` : ""}`], ["reviews", `Teacher reviews (${n0(k.reviews)})`], ["opinions", `Community tips (${n0(k.opinions)})`]] as [string, string][]).map(([key, l]) => `<button type="button" class="tb" aria-pressed="${st.view === key}" data-a="view" data-v="${key}">${l}</button>`).join("")}</nav>`
      + kpi([[n0(k.needs), "Need a look"], [n0(k.new), "New since you last looked"], [k.avg === null ? "No stars" : `${k.avg}`, "Average stars"], [n0(k.reported), "Reported"], [n0(k.warnings_30), "Warnings in 30 days"]])
      + `<div class="fbar"><label class="fld">${ICON("search")}<input type="search" id="mdQ" aria-label="Search posts" placeholder="Words, writer or teacher" value="${esc(st.q)}"></label>${k.new ? `<button type="button" class="bt q" data-a="seen">Mark all as seen</button>` : ""}</div>
<div style="margin: 4px 0 14px">${chips([["all", `All (${n0(c.all ?? 0)})`], ["new", `New (${n0(c.new ?? 0)})`], ["harsh", `Harsh words (${n0(c.harsh ?? 0)})`], ["reported", `Reported (${n0(c.reported ?? 0)})`], ["low", `Low stars (${n0(c.low ?? 0)})`], ["hidden", `Hidden (${n0(c.hidden ?? 0)})`], ["warned", `Warned (${n0(c.warned ?? 0)})`], ["fine", `Marked fine (${n0(c.fine ?? 0)})`]], st.filter, "filter")}</div>
<div id="mdList">${listHtml()}</div>`;
    setCount("reviews", k.needs);
  };
  loading(main, "Reviews and community", "posts", "list");
  try { await load(); draw(); } catch (e) { fail(main, e); return; }
  const done = async (t: string) => { toast(t); st.open = ""; st.busy = false; await load().catch(() => {}); if (st.side === "warnings") w = await api.old<Warns>("/api/admin/moderation/warnings").catch(() => w); draw(); };
  const find = (k: string) => { const [kind, id] = k.split("-"); return d.items.find((x) => x.kind === kind && String(x.id) === id); };
  const saveWords = async (body: { words?: string[]; reset?: boolean }, ok: string) => { try { const r = await api.old<{ words: string[] }>("/api/admin/moderation/words", { method: "PUT", body }); words = { default: words?.default ?? [], words: r.words ?? body.words ?? words?.default ?? [] }; toast(ok); draw(); } catch (e) { toast(errText(e, "save the list")); } };
  onClick(main, async (a, v) => {
    switch (a) {
      case "view": st.view = v; st.filter = "all"; await load().catch(() => toast("Couldn't load posts.")); draw(); return;
      case "filter": st.filter = v; await load().catch(() => toast("Couldn't load posts.")); draw(); return;
      case "open": st.open = v; put("mdList", listHtml()); (document.getElementById("mdReason") ?? document.getElementById("mdWhy"))?.focus(); return;
      case "close": st.open = ""; put("mdList", listHtml()); return;
      case "seen": try { await api.old("/api/admin/moderation/seen", { method: "POST" }); await done("Marked as seen."); } catch (e) { toast(errText(e, "save that")); } return;
      case "quick": { const [k, action] = v.split(":"); const x = find(k); if (!x) return; try { await api.old(`/api/admin/moderation/${x.kind}/${x.id}`, { method: "POST", body: { action } }); await done(action === "fine" ? "Marked as fine." : action === "show" ? "Shown again." : "Marked as needing a look again."); } catch (e) { toast(errText(e, "save that")); } return; }
      case "rmGo": case "rmReplyGo": {
        const x = find(v); if (!x) return; const reason = val("mdReason").trim();
        if (reason.length < 5) { toast("Write the reason first. They see it."); document.getElementById("mdReason")?.focus(); return; }
        st.busy = true;
        try { await api.old(`/api/admin/moderation/${x.kind}/${x.id}`, { method: "POST", body: { action: a === "rmGo" ? "remove" : "remove_reply", reason } }); await done("Removed."); } catch (e) { st.busy = false; toast(errText(e, "remove it")); }
        return;
      }
      case "warnGo": {
        const [k, who] = v.split(":"); const x = find(k); if (!x) return;
        st.busy = true;
        try {
          const r = await api.old<{ label?: string; parents_told?: boolean; suggest_suspend?: boolean }>(`/api/admin/moderation/${x.kind}/${x.id}`, { method: "POST", body: { action: "warn", who, reason: val("mdWhy"), note: val("mdNote").trim(), remove: who === "author" && !!(document.getElementById("mdRemove") as HTMLInputElement | null)?.checked, tell_parent: !!(document.getElementById("mdParent") as HTMLInputElement | null)?.checked } });
          await done(`${r.label ?? "A"} warning sent.${r.parents_told ? " Their parent was told." : ""}${r.suggest_suspend ? " That was their final warning." : ""}`);
        } catch (e) { st.busy = false; toast(errText(e, "send the warning")); }
        return;
      }
      case "side":
        st.side = st.side === v ? "" : (v as typeof st.side);
        if (st.side === "warnings") w = await api.old<Warns>("/api/admin/moderation/warnings").catch(() => null);
        if (st.side === "words") words = await api.old<{ words: string[]; default: string[] }>("/api/admin/moderation/words").catch(() => null);
        draw(); return;
      case "wordOff": await saveWords({ words: (words?.words ?? []).filter((x) => x !== v) }, `“${v}” taken off the list.`); return;
      case "wordAdd": { const x = val("mdWord").trim().toLowerCase(); if (!x) return; await saveWords({ words: [...(words?.words ?? []), x] }, `“${x}” added.`); return; }
      case "wordReset": await saveWords({ reset: true }, "Back to the starting list."); return;
    }
  });
  let t = 0;
  main.addEventListener("input", (ev) => { if ((ev.target as HTMLElement).id !== "mdQ") return; st.q = val("mdQ").trim(); clearTimeout(t); t = window.setTimeout(async () => { await load().catch(() => {}); put("mdList", listHtml()); }, 300); });
}

// ================================================================== Announcements
type Ann = { id: number; audience: string; audience_label: string; by: string; created_at: string; kind: string; link: string | null; link_label: string | null; message: string; recipients: number; seen: number; target_name: string | null; title: string; withdrawn_at: string | null };
type AnnData = { announcements: Ann[]; pages: { label: string; path: string }[]; sizes: Record<string, number>; off: Record<string, number> };
type Who = { id: number; name: string; role: string };
const AKIND: [string, string][] = [["news", "News"], ["content", "New content"], ["reminder", "Reminder"], ["important", "Important"], ["warning", "Warning"]];
const AUD: [string, string][] = [["all", "Everyone"], ["student", "Learners"], ["parent", "Parents"], ["teacher", "Teachers"], ["person", "One person"]];

export async function renderAdminAnnouncementsWeb(root: HTMLElement, s: Shell) {
  const q0 = new URLSearchParams(location.search);
  const main = adminFrame(root, s, "announce", "/admin-announcements", "Announcements");
  let d: AnnData;
  const st = { show: "", sure: "", write: q0.has("new") || q0.has("to"), aud: q0.has("to") ? "person" : "all", person: null as Who | null, found: [] as Who[], find: "", kind: "news", title: "", msg: "", btn: false, link: "", label: "", review: false, busy: false };
  const load = async () => { d = await api.old<AnnData>("/api/admin/announcements"); };
  const reach = () => (st.aud === "person" ? (st.person ? 1 : 0) : (d.sizes[st.aud] ?? 0) - (d.off?.[st.aud] ?? 0));
  const listView = () => {
    const shown = d.announcements.filter((x) => !st.show || (st.show === "person" ? !!x.target_name : x.audience === st.show && !x.target_name));
    return head("Announcements", "Everyone you choose sees them in their notification bell.", `<a class="bt" href="/admin-announcements?new=1">${ICON("plus") || "+"}Write an announcement</a>`)
      + `<div style="margin-bottom: 14px">${chips([["", "All"], ["all", "Everyone"], ["student", "Learners"], ["parent", "Parents"], ["teacher", "Teachers"], ["person", "One person"]], st.show, "show")}</div>`
      + (shown.length ? `<div class="angrid">${shown.map((x) => {
        const pct = x.recipients ? Math.round((x.seen / x.recipients) * 100) : 0;
        return `<section class="card" aria-label="${esc(x.title)}" style="display: flex; flex-direction: column; gap: 8px"><div class="hb">${tag(x.target_name ? `To ${x.target_name}` : x.audience_label, "bt2")}${x.withdrawn_at ? tag("Withdrawn") : tag(AKIND.find((k) => k[0] === x.kind)?.[1] ?? "Sent", x.kind === "important" || x.kind === "warning" ? "rt" : "gt")}</div>
<h2${x.withdrawn_at ? ' style="text-decoration: line-through; color: #8A91A5"' : ""}>${esc(x.title)}</h2><p>${esc(x.message)}</p>${x.withdrawn_at ? "" : `<div class="hb" style="margin-top: 4px"><span class="mu">Opened by</span><b>${n0(x.seen)} of ${n0(x.recipients)}</b></div><div style="height: 6px; border-radius: 3px; background: #E6E9F0; overflow: hidden"><i style="display: block; height: 100%; width: ${pct}%; background: #4361EE"></i></div>`}
<div class="hb" style="margin-top: auto; padding-top: 6px"><span class="mu">${esc(when(x.created_at))}, by ${esc(x.by)}</span>${x.withdrawn_at ? "" : st.sure === `w${x.id}` ? `<span style="display: flex; gap: 6px"><button type="button" class="pill rd" data-a="wdGo" data-v="${x.id}">Yes, withdraw</button><button type="button" class="tx" data-a="keep">Keep</button></span>` : `<button type="button" class="pill" data-a="sure" data-v="w${x.id}">Withdraw</button>`}</div></section>`;
      }).join("")}</div>` : `<section class="card"><div class="none" style="padding: 30px 0">${ICON("announce")}<p>No announcements here yet.</p></div></section>`);
  };
  const writeView = () => {
    const kinds = AKIND.filter(([k]) => k !== "warning" || st.aud === "person");
    const ready = st.title.trim() && st.msg.trim().length >= 10 && (st.aud !== "person" || st.person) && (!st.btn || (st.link && st.label.trim()));
    const audWord = AUD.find((a) => a[0] === st.aud)?.[1] ?? "";
    return `<a class="bk" href="/admin-announcements">${ICON("chevRight").replace("<svg", '<svg style="transform: rotate(180deg)"')}Announcements</a>${head("New announcement", "Short messages get read.", st.review ? "" : `<button type="button" class="bt" data-a="review">Review it</button>`)}
<div class="gm" style="display: grid"><div class="st1"><section class="card" aria-label="Write">
<p class="lab">Who is it for?</p><div style="margin: 8px 0 0">${chips(AUD.map(([k, l]) => [k, k === "person" ? l : `${l} (${n0(d.sizes[k] ?? 0)})`] as [string, string]), st.aud, "aud")}</div>
${st.aud === "person" ? (st.person ? `<p style="display: flex; align-items: center; gap: 8px; background: #EEF1FD; border-radius: 10px; padding: 10px 12px; margin-top: 10px"><b style="flex: 1">${esc(st.person.name)}, ${ROLE[st.person.role] ?? esc(st.person.role)}</b><button type="button" class="tx" data-a="unperson">Choose someone else</button></p>` : `<label class="fld" style="margin-top: 10px">${ICON("search")}<input type="search" id="anFind" aria-label="Find the person" placeholder="Search a name or email" value="${esc(st.find)}" autocomplete="off"></label><div id="anFound">${foundHtml()}</div>`) : ""}
<p class="lab" style="margin-top: 16px">Kind</p><div style="margin-top: 8px">${chips(kinds, st.kind, "kind")}</div>
<label class="lab" style="margin-top: 16px"><span class="hb">Title<span class="mu" id="anTc">${st.title.length} of 100 letters</span></span><input class="tin" id="anTitle" maxlength="100" value="${esc(st.title)}" placeholder="New Grade 10 Chemistry course is live"></label>
<label class="lab" style="margin-top: 14px">Message<textarea class="tin" id="anMsg" maxlength="500" style="height: 96px; padding-top: 8px" placeholder="Say what changed and what people should do.">${esc(st.msg)}</textarea></label>
<div class="hb" style="margin-top: 16px"><span><b class="bl">Add a button</b><span class="mu">Opens a page in Eschool</span></span>${toggle("Add a button", st.btn, "btn")}</div>
${st.btn ? `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 10px"><label class="lab">Button says<input class="tin" id="anLabel" maxlength="30" value="${esc(st.label)}" placeholder="Start the course"></label><label class="lab">It opens${sel("anLink", "It opens", [["", "Choose a page"], ...d.pages.map((p) => [p.path, p.label] as [string, string])], st.link).replace('class="inp"', 'class="tin"')}</label></div>` : ""}
${st.review ? `<div role="region" aria-label="Check and send" style="margin-top: 18px; background: #EEF1FD; border-radius: 12px; padding: 14px"><b class="bl">${st.aud === "person" ? `Send to ${esc(st.person?.name ?? "")}?` : `Send to ${plural(reach(), "person", "people")}?`}</b><p class="mu" style="margin: 4px 0 10px">It shows in their notification bell straight away. You can withdraw it later.</p><div style="display: flex; gap: 8px"><button type="button" class="bt" data-a="send"${st.busy ? " disabled" : ""}>Send it</button><button type="button" class="bt q" data-a="unreview">Change it</button></div></div>` : `<p class="err" id="anErr" role="alert" style="margin-top: 10px">${ready ? "" : ""}</p>`}
</section></div>
<aside class="st1"><section class="card" aria-labelledby="anLook"><h2 id="anLook">How it looks</h2><div style="display: flex; gap: 12px; border: 1px solid #E6E9F0; border-radius: 12px; padding: 14px; margin-top: 12px"><span class="av" style="width: 36px; height: 36px; border-radius: 10px; background: #EEF1FD; color: #2F49C9">${ICON("announce")}</span><span style="flex: 1; min-width: 0"><b class="bl" id="anPT">${esc(st.title || "Your title")}</b><span class="mu bl">Eschool, now</span><span class="bl" id="anPM" style="margin-top: 4px">${esc(st.msg || "Your message shows here, in their notification bell.")}</span>${st.btn ? `<span class="pill" style="margin-top: 10px" id="anPB">${esc(st.label || "Open")}</span>` : ""}</span></div></section>
<section class="card" aria-labelledby="anGo"><h2 id="anGo">Goes to</h2><p style="margin-top: 8px"><b class="n">${n0(reach())}</b> <span class="mu">${reach() === 1 ? "person" : "people"}</span></p><p class="mu">${st.aud === "person" ? (st.person ? esc(st.person.name) : "Choose the person") : st.aud === "all" ? "Everyone on Eschool" : `Every ${esc(audWord.toLowerCase().replace(/s$/, ""))}`}${st.aud !== "person" && d.off?.[st.aud] ? `. ${n0(d.off[st.aud])} turned announcements off.` : ""}</p></section></aside></div>`;
  };
  const foundHtml = () => (st.find.trim().length >= 2 ? (st.found.length ? `<ul class="rl">${st.found.slice(0, 6).map((p) => `<li><span class="av" style="width: 32px; height: 32px">${esc(initials(p.name))}</span><span class="gr"><b class="bl">${esc(p.name)}</b><span class="mu">${ROLE[p.role] ?? esc(p.role)}</span></span><button type="button" class="pill" data-a="person" data-v="${p.id}">Choose</button></li>`).join("")}</ul>` : `<p class="mu" style="margin-top: 8px">No one found.</p>`) : "");
  const draw = () => { main.innerHTML = st.write ? writeView() : listView(); };
  loading(main, "Announcements", "announcements", "cards");
  try {
    await load();
    if (q0.get("to")) st.person = (await api.old<{ person: Who }>(`/api/admin/inbox/person/${q0.get("to")}`).catch(() => null))?.person ?? null;
    draw();
  } catch (e) { fail(main, e); return; }
  const readForm = () => { if (!document.getElementById("anTitle")) return; st.title = val("anTitle"); st.msg = val("anMsg"); if (st.btn) { st.label = val("anLabel"); st.link = val("anLink"); } };
  onClick(main, async (a, v, el) => {
    switch (a) {
      case "show": st.show = v; draw(); return;
      case "sure": st.sure = v; draw(); return;
      case "keep": st.sure = ""; draw(); return;
      case "wdGo": try { await api.old(`/api/admin/announcements/${v}`, { method: "DELETE" }); st.sure = ""; await load(); draw(); toast("Withdrawn. It's gone from everyone's bell."); } catch (e) { toast(errText(e, "withdraw it")); } return;
      case "aud": readForm(); st.aud = v; if (v !== "person" && st.kind === "warning") st.kind = "news"; st.review = false; draw(); return;
      case "kind": readForm(); st.kind = v; draw(); return;
      case "btn": readForm(); st.btn = !st.btn; el.setAttribute("aria-checked", String(st.btn)); draw(); return;
      case "person": readForm(); st.person = st.found.find((p) => String(p.id) === v) ?? null; st.find = ""; draw(); return;
      case "unperson": readForm(); st.person = null; st.review = false; draw(); return;
      case "unreview": readForm(); st.review = false; draw(); return;
      case "review": {
        readForm();
        const err = st.aud === "person" && !st.person ? "Choose the person to send it to." : !st.title.trim() ? "Add a title." : st.msg.trim().length < 10 ? "Write a message of at least 10 letters." : st.btn && !st.link ? "Choose the page the button opens." : st.btn && !st.label.trim() ? "Write what the button says." : "";
        if (err) { put("anErr", esc(err)); return; }
        st.review = true; draw(); return;
      }
      case "send": {
        st.busy = true; draw();
        try {
          await api.old("/api/admin/announcements", { method: "POST", body: { audience: st.aud, kind: st.kind, title: st.title.trim(), message: st.msg.trim(), link: st.btn ? st.link : null, link_label: st.btn ? st.label.trim() : null, user_id: st.aud === "person" ? st.person?.id : undefined } });
          await load(); Object.assign(st, { write: false, review: false, busy: false, title: "", msg: "", btn: false, link: "", label: "" });
          history.replaceState(null, "", "/admin-announcements"); draw(); toast("Announcement sent.");
        } catch (e) { st.busy = false; draw(); toast(errText(e, "send it")); }
        return;
      }
    }
  });
  let t = 0;
  main.addEventListener("input", (ev) => {
    const id = (ev.target as HTMLElement).id;
    if (id === "anTitle") { st.title = val(id); put("anTc", `${st.title.length} of 100 letters`); put("anPT", esc(st.title || "Your title")); }
    if (id === "anMsg") { st.msg = val(id); put("anPM", esc(st.msg || "Your message shows here, in their notification bell.")); }
    if (id === "anLabel") { st.label = val(id); put("anPB", esc(st.label || "Open")); }
    if (id === "anFind") {
      st.find = val(id); clearTimeout(t);
      t = window.setTimeout(async () => { st.found = st.find.trim().length >= 2 ? (await api.old<{ people: Who[] }>(`/api/admin/inbox/find?q=${encodeURIComponent(st.find.trim())}`).catch(() => ({ people: [] as Who[] }))).people ?? [] : []; put("anFound", foundHtml()); }, 250);
    }
  });
  main.addEventListener("change", (ev) => { const id = (ev.target as HTMLElement).id; if (id === "anLink") { st.link = val(id); if (!st.label) { st.label = `Open ${d.pages.find((p) => p.path === st.link)?.label ?? ""}`.trim(); const l = document.getElementById("anLabel") as HTMLInputElement | null; if (l) l.value = st.label; put("anPB", esc(st.label)); } } });
}

// ================================================================== Settings
type Team = { me: number; team: { id: number; name: string; email: string; actions: number; last_at: string | null; last_action: string | null }[] };
type PaySet = { auto: boolean; pay_day: number; share_pct: number; b2c_ready: boolean; b2c_missing: string[] };

export async function renderAdminSettingsWeb(root: HTMLElement, s: Shell) {
  const main = adminFrame(root, s, "settings", "/admin-settings", "Settings");
  const sec = () => (["details", "password", "team", "payments", "appearance"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "details");
  let cur = sec();
  let det: { firstname: string; lastname: string; phone: string; email?: string } = { firstname: "", lastname: "", phone: "" };
  let team: Team | null = null, pay: PaySet | null = null;
  const name = () => `${det.firstname} ${det.lastname}`.trim() || `${s.firstname ?? ""} ${s.lastname ?? ""}`.trim();
  const nav: [string, string, string][] = [["details", "Your details", "details"], ["password", "Password and sign-ins", "lock"], ["team", "Admin team", "team"], ["payments", "Payment settings", "paySettings"], ["appearance", "Appearance", "settings"]];
  const body = () => {
    if (cur === "appearance") return themeCard();
    if (cur === "password") return `<section class="card" aria-labelledby="asPw"><h2 id="asPw">Password</h2><form id="asPwForm" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-top: 12px"><label class="lab" style="grid-column: 1 / -1">Current password<input class="tin" type="password" name="current" autocomplete="current-password" required></label><label class="lab">New password<input class="tin" type="password" name="next" autocomplete="new-password" minlength="8" required></label><label class="lab">New password again<input class="tin" type="password" name="again" autocomplete="new-password" minlength="8" required></label><p class="err" id="asPwErr" role="alert" style="grid-column: 1 / -1; margin: 0"></p><div style="grid-column: 1 / -1"><button class="bt">Change password</button></div></form></section>
<section class="card" aria-labelledby="asDev"><div class="hb"><h2 id="asDev">Other devices</h2></div><p class="mu" style="margin: 6px 0 12px">Sign out every other phone and computer. This one stays signed in.</p><span id="asOut"><button type="button" class="bt q" data-a="out">Sign out other devices</button></span></section>`;
    if (cur === "team") return `<section class="card" aria-labelledby="asTeam"><h2 id="asTeam">Admin team</h2>${team ? `<ul class="rl">${team.team.map((t) => `<li><span class="av" style="width: 36px; height: 36px">${esc(initials(t.name))}</span><span class="gr"><b class="bl">${esc(t.name)}</b><span class="mu">${esc(t.email)}, ${plural(t.actions, "action")}${t.last_at ? `, last ${esc(when(t.last_at))}` : ""}</span></span>${t.id === team!.me ? tag("You", "bt2") : `<a class="pill" href="/admin-users?id=${t.id}">Open</a>`}</li>`).join("")}</ul>` : skLines(3)}<p class="mu" style="margin-top: 12px">To add an admin, open the person under Users and change their account type to Admin.</p></section>`;
    if (cur === "payments") return `<section class="card" aria-labelledby="asPay"><h2 id="asPay">Payment settings</h2>${pay ? `<ul class="rl"><li><span class="gr"><b class="bl">Eschool keeps ${pay.share_pct}%</b><span class="mu">Teachers get the rest of each lesson fee.</span></span></li><li><span class="gr"><b class="bl">Teachers are paid on the ${pay.pay_day === 1 ? "1st" : `${pay.pay_day}th`} of each month</b><span class="mu">For lessons Eschool counted as taught.</span></span></li><li><span class="gr"><b class="bl">${pay.auto ? "Pay day runs by itself" : "Pay day is started by an admin"}</b><span class="mu">${pay.b2c_ready ? "M-Pesa payouts are ready." : `M-Pesa payouts aren't set up on the server yet, so teachers are paid by hand. Missing: ${esc(pay.b2c_missing.join(", "))}.`}</span></span></li></ul>` : skLines(3)}<a class="bt q" href="/admin-payments?tab=payouts" style="margin-top: 12px">Go to pay day</a></section>`;
    return `<section class="card" aria-labelledby="asDet"><h2 id="asDet">Your details</h2><div style="display: flex; align-items: center; gap: 14px; margin: 14px 0"><span class="av" style="width: 58px; height: 58px; font-size: 19px">${esc(initials(name()))}</span><span class="mu">Your photo comes from your profile.</span></div>
<form id="asDetForm" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px"><label class="lab">First name<input class="tin" name="firstname" autocomplete="given-name" value="${esc(det.firstname)}" required></label><label class="lab">Last name<input class="tin" name="lastname" autocomplete="family-name" value="${esc(det.lastname)}" required></label><label class="lab">Email<input class="tin" value="${esc(det.email || s.email || "")}" disabled></label><label class="lab">Phone<input class="tin" name="phone" autocomplete="tel" value="${esc(det.phone)}"></label><div style="grid-column: 1 / -1"><button class="bt">Save details</button></div></form></section>
<section class="card" aria-labelledby="asUse"><h2 id="asUse">What you can use</h2><div class="fx1" style="border: 0"><span class="av" style="width: 36px; height: 36px; border-radius: 9px; background: #EEF1FD; color: #2F49C9">${ICON("team")}</span><span class="gr"><b class="bl">Everything, and the admin team</b><span class="mu">You are an Eschool admin. Everything you do goes in the activity log.</span></span><a class="pill" href="#team">See the team</a></div></section>`;
  };
  const draw = () => {
    main.innerHTML = head("Settings", `${esc(name())}, admin`) + `<div class="asg"><nav aria-label="Settings sections" class="asn">${nav.map(([k, l, ic]) => `<a href="#${k}"${k === cur ? ' aria-current="page"' : ""}>${ICON(ic)}${l}</a>`).join("")}<a href="/logout" class="out">${ICON("signout")}Sign out</a></nav><div class="st1">${body()}</div></div>`;
  };
  loading(main, "Settings", "your settings", "form");
  try { det = (await api.old<{ details: typeof det }>("/api/profile/details")).details ?? det; } catch { /* the form still shows */ }
  draw();
  const loadSec = async () => {
    if (cur === "team" && !team) { team = await api.old<Team>("/api/admin/team").catch(() => null); draw(); }
    if (cur === "payments" && !pay) { pay = await api.old<PaySet>("/api/admin/payouts/settings").catch(() => null); draw(); }
  };
  void loadSec();
  window.addEventListener("hashchange", () => { cur = sec(); draw(); void loadSec(); });
  main.addEventListener("submit", async (ev) => {
    const f = ev.target as HTMLFormElement;
    ev.preventDefault();
    const fd: Record<string, string> = {}; f.querySelectorAll<HTMLInputElement>("input[name]").forEach((i) => { fd[i.name] = i.value; });
    if (f.id === "asDetForm") {
      if (!fd.firstname?.trim() || !fd.lastname?.trim()) { toast("First and last name are both needed."); return; }
      try { await api.old("/api/profile/details", { method: "POST", body: { firstname: fd.firstname.trim(), lastname: fd.lastname.trim(), phone: (fd.phone ?? "").trim() } }); det = { ...det, firstname: fd.firstname.trim(), lastname: fd.lastname.trim(), phone: (fd.phone ?? "").trim() }; draw(); toast("Details saved."); } catch (e) { toast(errText(e, "save your details")); }
    }
    if (f.id === "asPwForm") {
      if (fd.next !== fd.again) { put("asPwErr", "The two new passwords are different."); return; }
      if ((fd.next ?? "").length < 8) { put("asPwErr", "Use at least 8 characters."); return; }
      try { const r = await api.old<{ message?: string }>("/api/account/change-password", { method: "POST", body: { currentPassword: fd.current, newPassword: fd.next } }); f.reset(); put("asPwErr", ""); toast(r.message || "Password changed."); } catch (e) { put("asPwErr", esc(errText(e, "change the password"))); }
    }
  });
  onClick(main, async (a, v, el) => {
    if (a === "theme") { setThemeMode(v as "light" | "dark" | "auto"); draw(); toast("Saved"); return; }
    if (a === "out") { put("asOut", `<button type="button" class="bt" style="background: #C42B2B" data-a="outGo">Yes, sign them out</button> <button type="button" class="tx" data-a="outNo">Keep</button>`); }
    if (a === "outNo") put("asOut", `<button type="button" class="bt q" data-a="out">Sign out other devices</button>`);
    if (a === "outGo") { el.setAttribute("disabled", ""); try { await api.old("/api/account/devices/signout-others", { method: "POST" }); toast("Every other device is signed out."); } catch (e) { toast(errText(e, "sign them out")); } put("asOut", `<button type="button" class="bt q" data-a="out">Sign out other devices</button>`); }
  });
}
