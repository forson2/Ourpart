// The parent website, drawn from the parent design's website screens (Web-Dashboard, Web-Children, Web-Plan-payments,
// Web-Progress, Web-My-teachers, Web-Teachers, Web-Lessons, Web-Goals, Web-Controls, Web-Link, Web-Settings, Web-Help).
// It uses the same addresses as the parent app. The family rules hold everywhere: a child agrees to every link and to
// seeing more; a lock and "Hidden" show what isn't shared; the child is told when a rule changes; a parent can always
// message their child; money is in KES with its status; lessons are paid only after the teacher accepts; Eschool
// measures goals and the parent marks a reward as given; unlink, withdraw, remove a goal and end lessons ask "Are you sure?".
import { skLines, skeleton } from "../src/lib/skeleton";
import { api, type Shell } from "./api";
import { ICON, parentFrame, put, setCount, setFound, toast, when } from "./pframe";
import { meAvatar } from "./brand";
import { celebrate } from "./motion";
import { chips, dayShort, errText, fail, head, initials, kpi, loading, n0, onClick, plural, sel, tag, themeCard, toggle, val } from "./apages2";
import { setThemeMode } from "./theme";
import { esc } from "./ui";

const kes = (n: number) => `KES ${n0(n)}`;
const pct = (v: unknown) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
const av = (name: string, url: string | null | undefined, size = 36) => meAvatar(name, url ?? null, initials(name)).replace('<span class="av', `<span style="width: ${size}px; height: ${size}px; flex: none" class="av`);
const bar = (p: number, color = "#4361EE") => `<span class="pbar" role="img" aria-label="${p}%"><i style="width: ${pct(p)}%; background: ${color}"></i></span>`;
const COL = ["#0F766E", "#B4235C", "#4361EE", "#C2410C", "#7C3AED", "#15803D", "#A16207"];
const lock = (what: string) => `<span class="tag" style="display: inline-flex; gap: 4px; align-items: center">${ICON("lock")}Hidden</span><span class="sr-only"> ${esc(what)} is not shared</span>`;
const card = (id: string, h: string, body: string, right = "", extra = "") => `<section class="card"${extra} aria-labelledby="${id}"><div class="hb"><h2 id="${id}">${h}</h2>${right}</div>${body}</section>`;
const back = (href: string, label: string) => `<a class="bk" href="${href}">${ICON("chevRight").replace("<svg", '<svg style="transform: rotate(180deg)"')}${label}</a>`;
const page = <T,>(path: string) => fetch(`${path}${path.includes("?") ? "&" : "?"}old=1`, { credentials: "same-origin", headers: { Accept: "application/json", "X-Requested-With": "XMLHttpRequest", "X-Eschool-Context": "1" } }).then(async (r) => { if (r.status === 401) { location.assign("/session-ended"); throw new Error("Please sign in again."); } if (!r.ok) throw new Error(`Couldn't load (${r.status}).`); return ((await r.json()) as { context: T }).context; });
const nbo = (iso?: string | null) => (iso ? new Date(/Z|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso.replace(" ", "T")}Z`) : null);
const dkey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(d);
const greet = () => { const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Africa/Nairobi" }).format(new Date())); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };

// ------------------------------------------------------------------ data the pages share
type Course = { name: string; grade?: string; score?: number; progress: number };
type DashChild = {
  id: number; first_name: string; full_name: string; initials: string; photo_url: string | null; grade: string; relationship: string; linked_since: string; last_active: string;
  can_see_grades: boolean; has_data: boolean; rank: number | null; letter: string; score_pct: number | null; total_score: number | null; total_possible: number; quiz_streak: number;
  modules_completed: number; quizzes_passed: number; courses_completed: number; avg_progress: number; band?: string; done_this_week?: number;
  prog: { avg_score: number; courses: Course[]; strongest?: Course | null; weakest?: Course | null; behind?: Course | null } | null;
  courses?: { name: string; progress: number }[];
};
type Activity = { at: string; child_first: string; child_id: number; kind: string; text: string; sub?: string; time_ago: string };
type Dash = {
  parent: { first_name: string; full_name: string }; stats: { children_count: number; teachers_count: number; pending_count: number; best_rank: number | null; ranked_total: number };
  performance: { avg_progress: number; has_data: boolean; overall_letter: string; overall_average: number }; children: DashChild[]; activities: Activity[];
  alerts: { child: string; level: string; text: string }[]; calendar_events: { date: string; time?: string; kind: string; title: string; child?: string }[]; today_key: string;
};
type Kid = { id: number; first_name: string; name: string; grade?: string; avatar_url: string | null; link_id: number; relationship: string; linked_since: string; permissions: Record<string, boolean> };
type Kids = { children: Kid[]; permission_labels: Record<string, string> };
type Goal = { id: number; child_id: number; title: string; status: string; pct: number; progress_text: string; days_left: number; due_day: string; reward?: string | null; note?: string; type: string; type_label: string; achieved_at: string | null; rewarded_at: string | null; reward_message?: string; created_at: string };
type GoalType = { key: string; label: string; help: string; min: number; max: number; default: number; unit: string; course: string };
type Goals = { children: { id: number; first_name: string; name: string; avatar_url: string | null; stats: Record<string, number | null> }[]; goals: Goal[]; types: GoalType[]; courses: { key: string; name: string }[]; reward_ideas?: string[]; today: string; week_end: string };
type Session = { id: number; starts_at: string; status: string; minutes?: number; topic?: string; outcome?: string; teacher_notes?: string; homework?: string; parent_report?: string; parent_rating?: number | null };
type Pay = { id: number; status: string; sessions: number; reference: string; amount: number; note?: string; created_at: string };
type Eng = { id: number; status: string; subject: string; rate: number; session_minutes: number; sessions_left: number; sessions_paid: number; sessions_booked: number; attended: number; preferred_times: string; created_at: string; responded_at?: string | null; teacher: { id: number; name: string; avatar_url?: string | null }; child: { id: number; name: string; first_name: string }; sessions?: Session[]; payments?: Pay[]; teacher_note?: string };
type Tut = { engagements: Eng[]; packs: number[]; payment: { currency: string; paybill?: string; account_name?: string; confirm_time?: string; mpesa?: boolean } };
type Teacher = { id: number; name: string; avatar_url: string | null; headline: string; subjects: string[] | string; rate: number | null; rating_avg: number | null; rating_count: number; experience_label: string; accepting: boolean; session_minutes: number; levels: string[]; bio: string; mode_label: string; sessions_done: number; students: number };

const kidsOf = () => api.old<Kids>("/api/parent/children");
const LETTERCOL: Record<string, string> = { good: "gt", ok: "bt2", watch: "ot", low: "rt" };

// ================================================================== Dashboard
export async function renderParentDashboardWeb(root: HTMLElement, s: Shell) {
  const main = parentFrame(root, s, "dashboard", "/parent-dashboard", "Dashboard");
  let d: Dash, goals: Goals | null = null, tut: Tut | null = null, pending = 0;
  const st = { kid: 0, gkid: 0, month: "" };
  loading(main, `${greet()}`, "your family", "dash");
  try {
    [d, goals, tut, pending] = await Promise.all([
      page<Dash>("/parent-dashboard"),
      api.old<Goals>("/api/parent/goals").catch(() => null),
      api.old<Tut>("/api/tutoring").catch(() => null),
      api.old<{ links: { status: string }[] }>("/api/parent/links").then((r) => r.links.filter((l) => l.status === "pending").length).catch(() => 0),
    ]);
  } catch (e) { fail(main, e); return; }
  setFound([...d.children.map((c) => ({ name: c.full_name, sub: c.grade, href: `/parent-progress?child=${c.id}`, color: "#4361EE", kind: "Children" as const })), ...(tut?.engagements ?? []).map((e) => ({ name: e.teacher.name, sub: `${e.subject} for ${e.child.first_name}`, href: "/parent-teacher?tab=mine", color: "#0F766E", kind: "Teachers" as const }))]);
  st.kid = d.children[0]?.id ?? 0;
  st.month = d.today_key.slice(0, 7);
  const engs = tut?.engagements ?? [];
  const upcoming = engs.flatMap((e) => (e.sessions ?? []).filter((x) => x.status === "scheduled").map((x) => ({ ...x, e }))).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const gl = goals?.goals ?? [];
  const running = gl.filter((g) => g.status === "active");
  const toReward = gl.filter((g) => g.status === "achieved");
  const toPay = engs.filter((e) => e.status === "accepted" && !(e.payments ?? []).some((p) => p.status === "pending"));
  const kidName = (id: number) => d.children.find((c) => c.id === id)?.first_name ?? goals?.children.find((c) => c.id === id)?.first_name ?? "";
  setCount("goals", toReward.length);
  const banner = () => {
    if (!d.children.length) return `<section class="pban" data-nodark><span class="pbi">${ICON("userPlus")}</span><div style="flex: 1"><span class="pbs">Start here</span><b class="pbt">Link your first child</b><span class="pbs">It takes about a minute, with your child nearby. Your child agrees to the link.</span></div><a class="bt w" style="background: #fff; color: #2F49C9; border-color: #fff" href="/parent-link">Link a child</a></section>`;
    const n = upcoming[0];
    if (n) {
      const day = dkey(nbo(n.starts_at)!) === d.today_key ? "today" : dayShort(dkey(nbo(n.starts_at)!));
      const left = n.e.sessions_left;
      return `<section class="pban" data-nodark><span class="pbi">${ICON("schedule")}</span><div style="flex: 1"><span class="pbs">Lesson ${esc(day)}, ${esc(when(n.starts_at).replace(/^[^,]*, /, ""))}</span><b class="pbt">${esc(n.e.child.first_name)} has ${esc(n.e.subject)}</b><span class="pbs">With ${esc(n.e.teacher.name)}, ${n.minutes ?? n.e.session_minutes} minutes, in an Eschool call. ${plural(left, "lesson")} left.</span></div><a class="bt w" style="background: #fff; color: #2F49C9; border-color: #fff" href="/parent-teacher?tab=lessons">See lessons</a></section>`;
    }
    const best = d.children.slice().sort((a, b) => (b.done_this_week ?? 0) - (a.done_this_week ?? 0))[0];
    return `<section class="pban" data-nodark><span class="pbi">${ICON("goals")}</span><div style="flex: 1"><span class="pbs">This week</span><b class="pbt">${best && best.done_this_week ? `${esc(best.first_name)} finished ${plural(best.done_this_week, "module")} this week` : "Help them keep going"}</b><span class="pbs">A goal with a small reward keeps learning steady. Eschool measures it for you.</span></div><a class="bt w" style="background: #fff; color: #2F49C9; border-color: #fff" href="/parent-goals?new=1">Set a goal</a></section>`;
  };
  const stats = () => {
    const c = (ic: string, h: string, n: string, sub: string) => `<section class="card st tdst"><i class="tile">${ICON(ic)}</i><div style="flex: 1; min-width: 0"><h2 class="mu">${h}</h2><b class="n">${n}</b><span class="mu tdsub">${sub}</span></div></section>`;
    return c("friends", "Children", n0(d.stats.children_count), pending ? `${plural(pending, "link")} waiting` : "Linked to you")
      + c("progress", "Average progress", d.performance.has_data ? `${d.performance.avg_progress}%` : "None yet", d.children.map((x) => x.first_name).slice(0, 3).join(" and ") || "Link a child to see it")
      + c("goals", "Goals running", n0(running.length), toReward.length ? `${plural(toReward.length, "reward")} to give` : "Eschool measures them")
      + c("schedule", "Lessons coming up", n0(upcoming.length), upcoming[0] ? `Next ${esc(when(upcoming[0].starts_at).replace(/, .*/, "").toLowerCase())}` : "None booked");
  };
  const quick = () => {
    const t = (ic: string, l: string, sub: string, h: string) => `<a class="pq" href="${h}">${ICON(ic)}<b>${l}</b><span class="mu">${sub}</span></a>`;
    return `<h2>Quick actions</h2><div class="pqg">${t("userPlus", "Link a child", "Free, one minute", "/parent-link")}${t("goals", "Set a goal", "With a reward", "/parent-goals?new=1")}${t("plans", "Pay for a plan", "From KES 300", "/parent-children?tab=plans")}${t("teachers", "Find a teacher", "Private lessons", "/parent-teacher")}${t("clock", "Extra time", "Today only", "/parent-controls")}${t("messages", "Message", "Your child", "/parent-message")}</div>`;
  };
  const needs = () => {
    const rows: string[] = [];
    toReward.slice(0, 2).forEach((g) => rows.push(`<li><span class="ic">${ICON("goals")}</span><span class="gr"><b class="bl">Give ${esc(kidName(g.child_id))} the reward</b><span class="mu">${esc(g.reward || g.title)}</span></span><a class="pill" href="/parent-goals?tab=reward">Give</a></li>`));
    toPay.slice(0, 2).forEach((e) => rows.push(`<li><span class="ic">${ICON("plans")}</span><span class="gr"><b class="bl">Pay ${esc(e.teacher.name)}'s lessons</b><span class="mu">${esc(e.subject)}, for ${esc(e.child.first_name)}. Accepted.</span></span><a class="pill" href="/parent-teacher?tab=mine&pay=${e.id}">Pay</a></li>`));
    if (pending) rows.push(`<li><span class="ic">${ICON("userPlus")}</span><span class="gr"><b class="bl">${plural(pending, "link request")} waiting</b><span class="mu">Your child needs to agree</span></span><a class="pill" href="/parent-link?tab=requests">See</a></li>`);
    d.alerts.slice(0, Math.max(0, 4 - rows.length)).forEach((a) => rows.push(`<li><span class="ic">${ICON("progress")}</span><span class="gr"><b class="bl">${esc(a.text)}</b><span class="mu">${esc(a.child)}</span></span><a class="pill" href="/parent-progress">Look</a></li>`));
    return `<h2>Needs you</h2>${rows.length ? `<ul class="rl">${rows.join("")}</ul>` : `<div class="none" style="padding: 24px 0">${ICON("check")}<p>Nothing needs you right now.</p></div>`}`;
  };
  const kids = () => `<div class="hb"><h2>My children</h2><a class="tx" href="/parent-children">See all</a></div>${d.children.length ? `<ul class="rl">${d.children.map((c) => {
    const band = c.can_see_grades ? (c.band === "good" ? tag("Doing well", "gt") : c.band === "low" || c.band === "watch" ? tag("Keep an eye", "ot") : "") : "";
    return `<li style="flex-wrap: wrap">${av(c.full_name, c.photo_url, 38)}<span class="gr"><b class="bl">${esc(c.first_name)}</b><span class="mu">${esc(c.grade)}${c.can_see_grades ? `, ${c.avg_progress}% done${c.letter ? `, ${esc(c.letter)}` : ""}` : ""}${c.quiz_streak ? `, ${c.quiz_streak}-day streak` : ""}</span>${c.can_see_grades ? bar(c.avg_progress, COL[d.children.indexOf(c) % COL.length]) : ""}</span>${band || (c.can_see_grades ? "" : lock("Progress"))}</li>`;
  }).join("")}</ul>` : `<p class="mu" style="margin-top: 10px">No child linked yet. <a class="tx" href="/parent-link">Link a child</a>.</p>`}`;
  const progress = () => {
    const c = d.children.find((x) => x.id === st.kid);
    if (!c) return `<h2>Progress</h2><p class="mu" style="margin-top: 10px">Link a child to follow their courses, grades and streaks.</p>`;
    const chipsHtml = d.children.length > 1 ? `<div class="chs" style="margin: 10px 0 14px">${d.children.map((k) => `<button type="button" class="ch" aria-pressed="${k.id === st.kid}" data-a="kid" data-v="${k.id}">${esc(k.first_name)}</button>`).join("")}</div>` : "";
    if (!c.can_see_grades) return `<div class="hb"><h2>Progress</h2><a class="tx" href="/parent-progress?child=${c.id}">Full report</a></div>${chipsHtml}<div class="none" style="padding: 26px 0">${ICON("lock")}<p>${esc(c.first_name)} keeps grades and courses private. ${tag("Hidden")}</p><a class="pill" href="/parent-children?see=${c.id}">Ask to see them</a></div>`;
    const courses = (c.prog?.courses ?? c.courses ?? []) as Course[];
    const num = (b: string, l: string) => `<div class="pnum"><b>${b}</b><span class="mu">${l}</span></div>`;
    return `<div class="hb"><h2>Progress</h2><a class="tx" href="/parent-progress?child=${c.id}">Full report</a></div>${chipsHtml}
<div class="pprog"><div><div class="pnums">${num(`${c.avg_progress}%`, "Courses done")}${num(c.letter || "None", c.score_pct != null ? `Grade, ${c.score_pct}%` : "Grade")}${num(plural(c.quiz_streak, "day"), "Quiz streak")}${num(n0(c.modules_completed), "Modules passed")}</div>
${c.prog?.strongest ? `<p class="pnote"><span class="ic g">${ICON("check")}</span><span><b class="bl">Best in ${esc(c.prog.strongest.name.replace(/^Grade \d+ /, ""))}</b><span class="mu">${c.prog.strongest.score ?? 0}% on tests</span></span></p>` : ""}
${c.prog?.behind || c.prog?.weakest ? `<p class="pnote"><span class="ic o">${ICON("alarm")}</span><span style="flex: 1"><b class="bl">Needs help in ${esc((c.prog.behind ?? c.prog.weakest)!.name.replace(/^Grade \d+ /, ""))}</b><span class="mu">${(c.prog.behind ?? c.prog.weakest)!.score ?? 0}% on tests</span></span><a class="pill" href="/parent-teacher">Find help</a></p>` : ""}</div>
<div><p class="mu" style="margin-bottom: 8px">Course progress</p>${courses.length ? courses.slice(0, 6).map((x, i) => `<div class="pcr"><span>${esc(x.name.replace(/^Grade \d+ /, ""))}</span>${bar(x.progress, COL[i % COL.length])}<b>${pct(x.progress)}%</b></div>`).join("") : `<p class="mu">No courses started yet.</p>`}</div></div>`;
  };
  const calendar = () => {
    const [y, m] = st.month.split("-").map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1));
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const lead = (first.getUTCDay() + 6) % 7;
    const marks = new Set([...d.calendar_events.map((e) => e.date), ...upcoming.map((u) => dkey(nbo(u.starts_at)!))]);
    const cells = [...Array(lead).fill(""), ...Array.from({ length: days }, (_, i) => i + 1)].map((n) => {
      if (!n) return "<span></span>";
      const k = `${st.month}-${String(n).padStart(2, "0")}`;
      return `<span class="${k === d.today_key ? "td" : ""}">${n}${marks.has(k) ? "<i></i>" : ""}</span>`;
    }).join("");
    const today = upcoming.find((u) => dkey(nbo(u.starts_at)!) === d.today_key);
    const name = first.toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
    return `<div class="hb"><h2>${name}</h2><span><button type="button" class="ib" aria-label="Month before" data-a="mon" data-v="-1">${ICON("chevRight").replace("<svg", '<svg style="transform: rotate(180deg)"')}</button><button type="button" class="ib" aria-label="Next month" data-a="mon" data-v="1">${ICON("chevRight")}</button></span></div>
<div class="pmc">${["M", "T", "W", "T", "F", "S", "S"].map((x) => `<b class="mu">${x}</b>`).join("")}${cells}</div><a class="ptoday" href="/parent-teacher?tab=lessons"><span class="mu">Today</span><b>${today ? `${esc(today.e.subject)}, ${esc(when(today.starts_at).replace(/^[^,]*, /, ""))}` : "Nothing planned"}</b>${ICON("chevRight")}</a>`;
  };
  const goalsCard = () => {
    const list = running.filter((g) => !st.gkid || g.child_id === st.gkid).slice(0, 3);
    return `<div class="hb"><h2>Goals</h2><a class="tx" href="/parent-goals">See all</a></div>${(goals?.children.length ?? 0) > 1 ? `<div class="chs" style="margin: 8px 0">${[[0, "All"], ...goals!.children.map((c) => [c.id, c.first_name])].map(([k, l]) => `<button type="button" class="ch" aria-pressed="${st.gkid === k}" data-a="gkid" data-v="${k}">${esc(String(l))}</button>`).join("")}</div>` : ""}
${list.length ? list.map((g, i) => `<div style="margin-top: 12px"><div class="hb"><b>${esc(g.title)}</b><span class="mu">${esc(g.progress_text.replace(/ passed| done/, ""))}</span></div>${bar(g.pct, COL[i % COL.length])}<span class="mu">${esc(kidName(g.child_id))}${g.reward ? `, ${esc(g.reward)}` : ""}</span></div>`).join("") : `<p class="mu" style="margin-top: 10px">No goals running. <a class="tx" href="/parent-goals?new=1">Set a goal</a>.</p>`}`;
  };
  const activity = () => `<div class="hb"><h2>Recent activity</h2><a class="tx" href="/parent-progress?tab=activity">View all</a></div>${d.activities.length ? `<ul class="pact">${d.activities.slice(0, 6).map((a) => { const c = d.children.find((x) => x.id === a.child_id); return `<li>${av(a.child_first, c?.photo_url, 34)}<span class="gr"><b class="bl">${esc(a.text)}${a.sub ? `: ${esc(a.sub)}` : ""}</b><span class="mu">${esc(a.child_first)}, ${esc(a.time_ago)}</span></span></li>`; }).join("")}</ul>` : `<p class="mu" style="margin-top: 10px">What your children do shows here.</p>`}`;
  const draw = () => {
    const summary = d.children.length ? (d.children.every((c) => (c.done_this_week ?? 0) > 0) ? "Everyone studied this week." : `${d.children.filter((c) => (c.done_this_week ?? 0) > 0).length} of ${d.children.length} studied this week.`) : "";
    const date = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Nairobi" });
    main.innerHTML = `<div class="phey"><div><h1 style="display: inline">${greet()}, ${esc(d.parent.first_name || s.firstname || "")}</h1> <span class="mu" style="margin-left: 10px">${date}</span></div><span class="mu">${summary}</span></div>${banner()}
<div class="pst">${stats()}</div><div class="pgd"><section class="card">${quick()}</section><section class="card">${needs()}</section><section class="card">${kids()}</section>
<section class="card s2" id="pdProg">${progress()}</section><section class="card" id="pdGoals">${goalsCard()}</section><section class="card" id="pdCal">${calendar()}</section><section class="card s2">${activity()}</section></div>`;
  };
  draw();
  onClick(main, (a, v) => {
    if (a === "kid") { st.kid = Number(v); put("pdProg", progress()); }
    if (a === "gkid") { st.gkid = Number(v); put("pdGoals", goalsCard()); }
    if (a === "mon") { const [y, m] = st.month.split("-").map(Number); const x = new Date(Date.UTC(y, m - 1 + Number(v), 1)); st.month = `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, "0")}`; put("pdCal", calendar()); }
  });
}

// ================================================================== My children (and Plans and payments)
type Plans = { options: { currency: string; paybill: string; account_name: string; confirm_time: string; mpesa: boolean; any_ready: boolean; plans: { key: string; name: string; tagline: string; features: string[]; prices: { amount: number; days: number }[] }[]; free_plan: { name: string; features: string[] } }; payments?: { id: number; student_name?: string; child?: string; plan: string; days: number; amount: number; status: string; reference: string; created_at: string; note?: string }[]; children?: { id: number; first_name?: string; name: string; plan?: string; plan_name?: string; expires_on?: string | null; days_left?: number | null }[] };
type ProgLite = { plan: { key: string; name: string; time_left?: string | null; ending_soon?: boolean; expires_on?: string | null } };

export async function renderParentChildrenWeb(root: HTMLElement, s: Shell) {
  const q0 = new URLSearchParams(location.search);
  if (q0.get("tab") === "plans") return renderPlans(root, s);
  const main = parentFrame(root, s, "friends", "/parent-children", "My children");
  let d: Dash, k: Kids, links: { id: number; status: string; student_name: string; requested_at: string }[] = [];
  const plans: Record<number, ProgLite["plan"]> = {};
  const st = { show: "", see: Number(q0.get("see") || 0), sure: "", busy: false };
  loading(main, "My children", "your children", "cards");
  try {
    [d, k, links] = await Promise.all([page<Dash>("/parent-dashboard"), kidsOf(), api.old<{ links: typeof links }>("/api/parent/links").then((r) => r.links).catch(() => [])]);
    await Promise.all(k.children.map((c) => api.old<ProgLite>(`/api/parent/children/${c.id}/progress?range=30d`).then((p) => { plans[c.id] = p.plan; }).catch(() => {})));
  } catch (e) { fail(main, e); return; }
  const rel = (r: string, first: string) => { const x = (r || "").toLowerCase(); return x === "mother" || x === "father" || x === "guardian" ? `${first} calls you ${x === "guardian" ? "their guardian" : x === "mother" ? "Mum" : "Dad"}` : "Your child"; };
  const cardFor = (kid: Kid) => {
    const c = d.children.find((x) => x.id === kid.id);
    const plan = plans[kid.id];
    const paid = plan && plan.key !== "free";
    const see = !!kid.permissions.grades;
    const courses = (c?.prog?.courses ?? c?.courses ?? []) as Course[];
    const stat = (b: string, l: string) => `<div><b>${b}</b><span class="mu">${l}</span></div>`;
    const perms = st.see === kid.id ? `<div class="pperm" role="region" aria-label="What you can see"><b class="bl">What you can see</b><p class="mu" style="margin: 2px 0 8px">${esc(kid.first_name)} must agree before you see more. Seeing less starts straight away. ${esc(kid.first_name)} is told either way.</p>${Object.entries(k.permission_labels).map(([key, l]) => `<div class="hb" style="padding: 6px 0"><span>${esc(l)}</span>${toggle(l, !!kid.permissions[key], "perm", `${kid.id}:${key}`)}</div>`).join("")}<button type="button" class="tx" data-a="see" data-v="0">Done</button></div>` : "";
    const unlink = st.sure === `u${kid.id}` ? `<div class="psure" role="alert"><b>Are you sure?</b> You stop seeing ${esc(kid.first_name)}'s progress and can't manage their account. ${esc(kid.first_name)} is told. <span style="display: flex; gap: 8px; margin-top: 8px"><button type="button" class="bt" style="background: #C42B2B" data-a="unlinkGo" data-v="${kid.id}"${st.busy ? " disabled" : ""}>Yes, unlink</button><button type="button" class="bt q" data-a="keep">Keep the link</button></span></div>` : "";
    return `<section class="card pkc" aria-label="${esc(kid.name)}"><div class="hb" style="align-items: flex-start">${av(kid.name, kid.avatar_url, 46)}<span class="gr" style="flex: 1"><b class="bl" style="font-size: 17px">${esc(kid.name)}</b><span class="mu">${esc(rel(kid.relationship, kid.first_name))}${kid.grade ? `, ${esc(kid.grade)}` : ""}</span></span>${tag(plan?.name ?? "Free", paid ? "bt2" : "")}</div>
<div class="pks">${stat(c?.rank ? `${c.rank}${["th", "st", "nd", "rd"][((c.rank % 100) - 20) % 10] && c.rank % 100 > 3 && c.rank % 100 < 21 ? "th" : ["th", "st", "nd", "rd"][c.rank % 10] ?? "th"}` : "None", "Month rank")}${stat(see ? (c?.letter || "None") : lock("Grade"), "Grade")}${stat(plural(c?.quiz_streak ?? 0, "day"), "Quiz streak")}${stat(n0(c?.modules_completed ?? 0), "Modules")}</div>
${see ? (courses.length ? `<div style="margin: 4px 0 12px">${courses.slice(0, 5).map((x, i) => `<div class="pcr"><span>${esc(x.name.replace(/^Grade \d+ /, ""))}</span>${bar(x.progress, COL[i % COL.length])}<b>${pct(x.progress)}%</b></div>`).join("")}</div>` : `<p class="mu" style="margin: 8px 0 12px">No courses started yet.</p>`) : `<div class="none" style="padding: 18px 0">${ICON("lock")}<p>${esc(kid.first_name)} keeps grades and courses private.</p><button type="button" class="pill" data-a="see" data-v="${kid.id}">Ask to see them</button></div>`}
<p class="pplan${plan?.ending_soon ? " warn" : ""}"><span>${paid ? `${plan.expires_on ? `Ends ${esc(plan.expires_on)}` : "Active"}${plan.time_left ? `, ${esc(plan.time_left)} left` : ""}` : "Upgrade to unlock more of Eschool"}</span><a class="tx" href="/parent-children?tab=plans&child=${kid.id}">${paid ? (plan.ending_soon ? "Renew" : "Extend") : "Upgrade"}</a></p>
<div class="pkb"><a class="bt" href="/parent-progress?child=${kid.id}">Progress</a><a class="bt q" href="/parent-message?u=${kid.id}">Message</a><a class="bt q" href="/parent-controls?child=${kid.id}">Pause</a></div>
<p class="pkl"><a class="tx" href="/profile/${kid.id}">Profile</a><a class="tx" href="/parent-controls?child=${kid.id}">Rules</a><button type="button" class="tx" data-a="see" data-v="${kid.id}">What I can see</button><button type="button" class="tx" data-a="sure" data-v="u${kid.id}">Unlink</button></p>${perms}${unlink}</section>`;
  };
  const draw = () => {
    const list = k.children.filter((kid) => { const p = plans[kid.id]; return !st.show || (st.show === "paid" ? p && p.key !== "free" : st.show === "free" ? !p || p.key === "free" : !!p?.ending_soon); });
    const pend = links.filter((l) => l.status === "pending");
    main.innerHTML = head("My children", "Follow each child's plan, grades and streaks, and choose what you can see.", `<a class="bt q" href="/parent-children?tab=plans">Pay for a plan</a><a class="bt" href="/parent-link">${ICON("plus")}Link a child</a>`)
      + `<div class="hb" style="margin-bottom: 14px">${chips([["", "All"], ["paid", "Paid"], ["free", "Free"], ["soon", "Ending soon"]], st.show, "show")}<span class="mu">${plural(k.children.length, "child", "children")}</span></div>`
      + (k.children.length ? `<div class="pkg">${list.map(cardFor).join("") || `<p class="mu">No child here.</p>`}</div>` : `<section class="card"><div class="none" style="padding: 40px 0">${ICON("friends")}<p>No child linked yet. Linking is free and your child agrees to it.</p><a class="bt" href="/parent-link">Link a child</a></div></section>`)
      + pend.map((l) => `<section class="card" style="display: flex; flex-direction: row; align-items: center; gap: 14px; margin-top: 16px"><span class="ic">${ICON("messages")}</span><span class="gr" style="flex: 1"><b class="bl">${esc(l.student_name)} hasn't answered yet</b><span class="mu">You sent the link request ${esc(when(l.requested_at))}</span></span><a class="bt q" href="/parent-link?tab=requests">View request</a></section>`).join("");
  };
  draw();
  onClick(main, async (a, v, el) => {
    if (a === "show") { st.show = v; draw(); }
    if (a === "see") { st.see = Number(v); draw(); }
    if (a === "sure") { st.sure = v; draw(); }
    if (a === "keep") { st.sure = ""; draw(); }
    if (a === "perm") {
      const [id, key] = v.split(":"); const kid = k.children.find((x) => String(x.id) === id)!; const on = el.getAttribute("aria-checked") !== "true";
      try {
        const r = await api.old<{ permissions?: Record<string, boolean>; pending?: string[] }>(`/api/parent/links/${kid.link_id}/permissions`, { method: "PATCH", body: { permissions: { [key]: on } } });
        if (r.permissions) kid.permissions = r.permissions;
        toast(on && r.pending?.includes(key) ? `Asked ${kid.first_name}. It shows once they agree.` : on ? "Done. They have been told." : `You no longer see that. ${kid.first_name} has been told.`);
        draw();
      } catch (e) { toast(errText(e, "change that")); }
    }
    if (a === "unlinkGo") {
      const kid = k.children.find((x) => String(x.id) === v)!; st.busy = true; draw();
      try { await api.old(`/api/parent/links/${kid.link_id}`, { method: "DELETE" }); k.children = k.children.filter((x) => x !== kid); st.sure = ""; toast(`Unlinked. ${kid.first_name} has been told.`); } catch (e) { toast(errText(e, "unlink")); }
      st.busy = false; draw();
    }
  });
}

async function renderPlans(root: HTMLElement, s: Shell) {
  const main = parentFrame(root, s, "plans", "/parent-children?tab=plans", "Plans and payments");
  let p: Plans, k: Kids;
  const st = { child: Number(new URLSearchParams(location.search).get("child") || 0), plan: "basic", days: 30, ref: "", phone: "", busy: false };
  loading(main, "Plans and payments", "plans");
  try { [p, k] = await Promise.all([api.old<Plans>("/api/parent/payments"), kidsOf()]); } catch (e) { fail(main, e); return; }
  if (!st.child) st.child = k.children[0]?.id ?? 0;
  const STATUS: Record<string, [string, "gt" | "ot" | "rt" | ""]> = { confirmed: ["Confirmed", "gt"], pending: ["Being checked", "ot"], rejected: ["Not confirmed", "rt"], failed: ["Failed", "rt"], refunded: ["Refunded", ""] };
  const draw = () => {
    const o = p.options;
    const plan = o.plans.find((x) => x.key === st.plan) ?? o.plans[0];
    const price = plan?.prices.find((x) => x.days === st.days) ?? plan?.prices[0];
    const kid = k.children.find((c) => c.id === st.child);
    main.innerHTML = back("/parent-children", "My children") + head("Plans and payments", "You pay Eschool. A plan starts as soon as the payment is confirmed.")
      + `<div class="gm" style="display: grid"><div class="st1">${card("plC", "Choose a plan", `${k.children.length > 1 ? `<p class="lab" style="margin-top: 10px">For</p><div style="margin-top: 6px">${chips(k.children.map((c) => [String(c.id), c.first_name] as [string, string]), String(st.child), "child")}</div>` : ""}
<div class="pplans">${o.plans.map((x) => `<button type="button" class="pplanc" aria-pressed="${x.key === st.plan}" data-a="plan" data-v="${x.key}"><b class="bl">${esc(x.name)}</b><span class="mu">${esc(x.tagline)}</span><span class="bl" style="margin-top: 6px">From ${kes(Math.min(...x.prices.map((y) => y.amount)))}</span><ul>${x.features.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></button>`).join("")}</div>
${plan ? `<p class="lab" style="margin-top: 14px">How long</p><div style="margin-top: 6px">${chips(plan.prices.map((x) => [String(x.days), `${x.days === 365 ? "1 year" : `${x.days} days`}, ${kes(x.amount)}`] as [string, string]), String(price?.days), "days")}</div>` : ""}`)}
${card("plPay", "Pay with M-Pesa", kid && price ? `<ol class="psteps"><li>Go to M-Pesa, then Lipa na M-Pesa, then Pay Bill.</li><li>Business number <b>${esc(o.paybill || "shown when M-Pesa is set up")}</b>, account <b>${esc(kid.first_name)}</b>.</li><li>Pay <b>${kes(price.amount)}</b>, then type the M-Pesa code below.</li></ol>
<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 12px"><label class="lab">M-Pesa code<input class="tin" id="plRef" maxlength="12" style="text-transform: uppercase" value="${esc(st.ref)}" placeholder="QJK1AB2CD3"></label><label class="lab">Phone you paid from<input class="tin" id="plPhone" inputmode="tel" value="${esc(st.phone)}" placeholder="07XX XXX XXX"></label></div>
<div class="act2"><button type="button" class="bt" data-a="pay"${st.busy ? " disabled" : ""}>Send for checking</button><span class="mu">Eschool checks it ${esc(o.confirm_time || "within 24 hours")}. ${esc(kid.first_name)}'s ${esc(plan!.name)} plan starts then.</span></div>` : `<p class="mu">Link a child first, then choose a plan for them.</p>`)}</div>
<aside class="st1">${card("plFree", "The free plan", `<ul class="mu" style="margin: 8px 0 0 18px; padding: 0">${o.free_plan.features.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>`)}
${card("plHist", "Your payments", (p.payments ?? []).length ? `<ul class="rl">${p.payments!.map((x) => { const sx = STATUS[x.status] ?? [x.status, ""]; return `<li><span class="gr"><b class="bl">${kes(x.amount)}, ${esc(x.plan)}</b><span class="mu">${esc(x.student_name || x.child || "")}${x.reference ? `, ${esc(x.reference)}` : ""}, ${esc(when(x.created_at))}${x.note ? `. ${esc(x.note)}` : ""}</span></span>${tag(sx[0], sx[1])}</li>`; }).join("")}</ul>` : `<p class="mu">No payments yet.</p>`)}</aside></div>`;
  };
  draw();
  onClick(main, async (a, v) => {
    const keep = () => { st.ref = val("plRef"); st.phone = val("plPhone"); };
    if (a === "child") { keep(); st.child = Number(v); draw(); }
    if (a === "plan") { keep(); st.plan = v; st.days = p.options.plans.find((x) => x.key === v)?.prices[0]?.days ?? 30; draw(); }
    if (a === "days") { keep(); st.days = Number(v); draw(); }
    if (a === "pay") {
      keep();
      const ref = st.ref.trim().toUpperCase();
      if (!/^[A-Z0-9]{8,12}$/.test(ref)) { toast("Type the M-Pesa code from the message, like QJK1AB2CD3."); return; }
      st.busy = true; draw();
      try {
        await api.old("/api/parent/payments", { method: "POST", body: { student_id: st.child, plan: st.plan, days: st.days, reference: ref, phone: st.phone.trim() } });
        p = await api.old<Plans>("/api/parent/payments"); st.ref = ""; toast("Sent. Eschool will check it and tell you.");
      } catch (e) { toast(errText(e, "send it")); }
      st.busy = false; draw();
    }
  });
}

// ================================================================== Progress
type PCourse = { id: string; name: string; color: string; progress: number; finished: boolean; modules_completed: number; modules_total: number; quizzes_passed: number; grade: { letter: string; percent: number } | null; avg_score: number | null; last_activity: string | null };
type Prog = {
  child: { id: number; first_name: string; name: string }; plan: { name: string }; permissions: Record<string, boolean>; has_summary: boolean;
  summary: { overall_progress: number; progress_grade: { letter: string; percent: number; total: number; possible: number } | null; quiz_streak: number; best_quiz_streak: number; modules_completed: number; modules_total: number; avg_score: number | null; active_days_in_period: number } | null;
  points: { rank: number | null; ep_month: number }; courses: PCourse[]; grades: { date: string | null; course: string; assignment: string; type: string; percentage: number | null }[];
  score_trend: { label: string; avg: number | null; count: number }[]; achievements: { title: string; description: string; unlocked: boolean; percent: number; tier_label: string }[];
  lessons?: { held: number; attended: number; missed: number; upcoming: { subject: string; starts_at: string; minutes: number; teacher: string }[]; recent: { subject: string; starts_at: string; teacher: string; status: string }[] } | null;
};

export async function renderParentProgressWeb(root: HTMLElement, s: Shell) {
  const q0 = new URLSearchParams(location.search);
  const main = parentFrame(root, s, "progress", "/parent-progress", "Progress");
  let k: Kids, p: Prog | null = null, acts: { at: string | null; text: string }[] = [];
  const st = { kid: Number(q0.get("child") || 0), tab: q0.get("tab") || "overview", range: "30d" };
  loading(main, "Progress", "progress");
  try { k = await kidsOf(); } catch (e) { fail(main, e); return; }
  if (!k.children.length) { main.innerHTML = head("Progress", "Courses, results, study days, private lessons and badges.") + `<section class="card"><div class="none" style="padding: 40px 0">${ICON("progress")}<p>Link a child to follow their progress.</p><a class="bt" href="/parent-link">Link a child</a></div></section>`; return; }
  if (!k.children.some((c) => c.id === st.kid)) st.kid = k.children[0].id;
  const load = async () => {
    [p, acts] = await Promise.all([api.old<Prog>(`/api/parent/children/${st.kid}/progress?range=${st.range}`), api.old<{ activity: typeof acts }>(`/api/parent/children/${st.kid}/activity`).then((r) => r.activity ?? []).catch(() => [])]);
  };
  const draw = () => {
    const x = p!, sm = x.summary, first = x.child.first_name;
    const see = !!x.permissions.grades;
    const kidChips = `<div style="margin-bottom: 14px">${chips(k.children.map((c) => [String(c.id), c.first_name] as [string, string]), String(st.kid), "kid")}</div>`;
    const right = see ? `<button type="button" class="bt q" data-a="csv">Download results</button><button type="button" class="bt q" data-a="print">Print report</button>` : "";
    if (!see) {
      main.innerHTML = head("Progress", "Courses, results, study days, private lessons and badges.") + kidChips + `<section class="card"><div class="none" style="padding: 40px 0">${ICON("lock")}<p><b>${esc(first)} keeps grades and courses private.</b> ${tag("Hidden")}</p><p class="mu">You can ask to see them. ${esc(first)} decides.</p><a class="bt" href="/parent-children?see=${x.child.id}">Ask to see them</a></div></section>`;
      return;
    }
    const tabs: [string, string][] = [["overview", "Overview"], ["courses", "Courses"], ["results", "Results"], ["activity", "Activity"], ["lessons", "Lessons"], ["badges", "Badges"]];
    const g = sm?.progress_grade;
    let body = "";
    if (st.tab === "courses") body = card("pgC", "Courses", x.courses.length ? `<ul class="rl">${x.courses.map((c) => `<li style="flex-wrap: wrap"><span class="gr" style="min-width: 200px"><b class="bl">${esc(c.name)}</b><span class="mu">${c.modules_completed} of ${c.modules_total} modules, ${plural(c.quizzes_passed, "quiz", "quizzes")} passed${c.last_activity ? `, last ${esc(when(c.last_activity))}` : ""}</span></span><span style="flex: 1; min-width: 160px">${bar(c.progress, c.color || "#4361EE")}</span><b style="width: 46px; text-align: right">${pct(c.progress)}%</b><b style="width: 34px; text-align: right">${esc(c.grade?.letter ?? "")}</b></li>`).join("")}</ul>` : `<p class="mu">No courses started yet.</p>`);
    else if (st.tab === "results") body = card("pgR", "Results", x.grades.length ? `<div class="tbw"><table class="tbl"><thead><tr><th>Date</th><th>Course</th><th>Test</th><th>Score</th></tr></thead><tbody>${x.grades.slice(0, 60).map((r) => `<tr><td>${esc(r.date ? dayShort(r.date.slice(0, 10)) : "")}</td><td>${esc(r.course)}</td><td>${esc(r.assignment)}</td><td><b>${r.percentage == null ? "" : `${Math.round(r.percentage)}%`}</b></td></tr>`).join("")}</tbody></table></div>` : `<p class="mu">No results in this period.</p>`);
    else if (st.tab === "activity") body = card("pgA", "Activity", acts.length ? `<ul class="rl">${acts.slice(0, 40).map((a) => `<li><span class="gr"><b class="bl" style="font-weight: 500">${esc(a.text)}</b><span class="mu">${esc(when(a.at))}</span></span></li>`).join("")}</ul>` : `<p class="mu">Nothing yet.</p>`);
    else if (st.tab === "lessons") body = card("pgL", "Private lessons", x.lessons ? `${kpi([[n0(x.lessons.held), "Held"], [n0(x.lessons.attended), "Attended"], [n0(x.lessons.missed), "Missed"]])}<ul class="rl">${[...x.lessons.upcoming.map((l) => `<li><span class="gr"><b class="bl">${esc(l.subject)}</b><span class="mu">${esc(l.teacher)}, ${esc(when(l.starts_at))}, ${l.minutes} min</span></span>${tag("Coming up", "bt2")}</li>`), ...x.lessons.recent.map((l) => `<li><span class="gr"><b class="bl">${esc(l.subject)}</b><span class="mu">${esc(l.teacher)}, ${esc(when(l.starts_at))}</span></span>${tag(l.status === "taught" || l.status === "completed" ? "Taught" : l.status, l.status === "taught" || l.status === "completed" ? "gt" : "")}</li>`)].join("") || `<li><span class="mu">No lessons yet.</span></li>`}</ul>` : `<p class="mu">No private lessons. <a class="tx" href="/parent-teacher">Find a teacher</a>.</p>`);
    else if (st.tab === "badges") body = card("pgB", "Badges", `<div class="pbadges">${x.achievements.map((b) => `<div class="${b.unlocked ? "" : "off"}"><b class="bl">${esc(b.title)}</b><span class="mu">${esc(b.description)}</span>${b.unlocked ? tag(b.tier_label || "Earned", "gt") : bar(b.percent)}</div>`).join("")}</div>`);
    else {
      const trend = x.score_trend.filter((t) => t.avg != null);
      const max = Math.max(1, ...trend.map((t) => t.avg ?? 0));
      const strong = x.courses.filter((c) => c.avg_score != null).sort((a, b) => (b.avg_score ?? 0) - (a.avg_score ?? 0));
      const low = x.courses.slice().sort((a, b) => a.progress - b.progress)[0];
      body = `<div class="gm" style="display: grid"><div class="st1">${card("pgT", "Average test score", trend.length ? `<div class="pbars">${trend.map((t, i) => `<div><b>${t.avg}%</b><i style="height: ${Math.round(((t.avg ?? 0) / max) * 120)}px; background: ${i === trend.length - 1 ? "#4361EE" : "#B7C3F6"}"></i><span class="mu">${esc(t.label)}</span></div>`).join("")}</div>` : `<p class="mu">No tests in this period yet.</p>`)}
${card("pgG", "Grades by subject", x.courses.length ? x.courses.map((c) => `<div class="pcr" style="grid-template-columns: minmax(140px, 1.3fr) 2fr 44px 34px"><span>${esc(c.name.replace(/^Grade \d+ /, ""))}</span>${bar(c.avg_score ?? 0, c.color || "#4361EE")}<span class="mu">${c.avg_score == null ? "" : `${Math.round(c.avg_score)}%`}</span><b>${esc(c.grade?.letter ?? "")}</b></div>`).join("") : `<p class="mu">No courses yet.</p>`)}</div>
<aside class="st1">${card("pgS", "What stands out", `<ul class="rl">${sm?.avg_score != null ? `<li><span class="ic">${ICON("trend")}</span><span class="gr"><b class="bl">Average test score ${sm.avg_score}%</b><span class="mu">In ${esc({ "30d": "the last 30 days", term: "this term", year: "this year", all: "all time" }[st.range] ?? "")}</span></span></li>` : ""}${strong[0] ? `<li><span class="ic">${ICON("check")}</span><span class="gr"><b class="bl">Scoring well in ${esc(strong[0].name.replace(/^Grade \d+ /, ""))}</b><span class="mu">${Math.round(strong[0].avg_score ?? 0)}% on tests</span></span></li>` : ""}${low ? `<li><span class="ic">${ICON("alarm")}</span><span class="gr"><b class="bl">Low progress in ${esc(low.name.replace(/^Grade \d+ /, ""))}</b><span class="mu">${pct(low.progress)}% done</span></span></li>` : ""}</ul>`)}
${low ? card("pgH", `Help ${esc(first)}`, `<p class="mu" style="margin: 6px 0 12px">${esc(low.name.replace(/^Grade \d+ /, ""))} is ${esc(first)}'s lowest course. A small goal or a teacher can help.</p><div style="display: flex; gap: 8px; flex-wrap: wrap"><a class="bt" href="/parent-goals?new=1&child=${x.child.id}">Set a goal</a><a class="bt q" href="/parent-teacher">Find a teacher</a></div>`) : ""}</aside></div>`;
    }
    main.innerHTML = head("Progress", "Courses, results, study days, private lessons and badges.", right) + kidChips
      + kpi([[`${sm?.overall_progress ?? 0}%`, "Course progress"], [g ? esc(g.letter) : "None", "Overall grade"], [g ? `${n0(g.total)} of ${n0(g.possible)}` : "None", "Total marks"], [plural(sm?.quiz_streak ?? 0, "day"), `Quiz streak, best ${sm?.best_quiz_streak ?? 0}`], [`${sm?.modules_completed ?? 0} of ${sm?.modules_total ?? 0}`, "Modules passed"], [x.points.rank ? n0(x.points.rank) : "None", "This month"]])
      + `<div class="hb" style="margin: 6px 0 14px"><nav class="tbs" role="group" aria-label="Sections" style="margin: 0">${tabs.map(([key, l]) => `<button type="button" class="tb" aria-pressed="${st.tab === key}" data-a="tab" data-v="${key}">${l}</button>`).join("")}</nav>${sel("pgRange", "Period", [["30d", "Last 30 days"], ["term", "This term"], ["year", "This year"], ["all", "All time"]], st.range)}</div>` + body;
  };
  try { await load(); draw(); } catch (e) { fail(main, e); return; }
  onClick(main, async (a, v) => {
    if (a === "kid") { st.kid = Number(v); history.replaceState(null, "", `/parent-progress?child=${v}`); try { await load(); draw(); } catch { toast("Couldn't load progress."); } }
    if (a === "tab") { st.tab = v; draw(); }
    if (a === "print") window.print();
    if (a === "csv") {
      const csv = [["Date", "Course", "Test", "Score"], ...p!.grades.map((r) => [r.date ?? "", r.course, r.assignment, r.percentage == null ? "" : String(Math.round(r.percentage))])].map((r) => r.map((y) => `"${String(y).replace(/"/g, '""')}"`).join(",")).join("\n");
      const l = document.createElement("a"); l.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); l.download = `${p!.child.first_name}-results.csv`; l.click();
    }
  });
  main.addEventListener("change", async (ev) => { if ((ev.target as HTMLElement).id === "pgRange") { st.range = val("pgRange"); try { await load(); draw(); } catch { toast("Couldn't load progress."); } } });
}

// ================================================================== Teachers and Lessons
export async function renderParentTeachersWeb(root: HTMLElement, s: Shell) {
  const q0 = new URLSearchParams(location.search);
  const lessons = q0.get("tab") === "lessons";
  const main = parentFrame(root, s, lessons ? "schedule" : "teachers", lessons ? "/parent-teacher?tab=lessons" : "/parent-teacher", lessons ? "Lessons" : "Teachers");
  let tl = { teachers: [] as Teacher[], children: [] as { id: number; first_name: string; name: string; grade?: string }[], subjects: [] as string[] }, t: Tut = { engagements: [], packs: [], payment: { currency: "KES" } };
  const st = { tab: lessons ? "lessons" : q0.get("tab") || "", q: "", subject: "", req: 0, pay: Number(q0.get("pay") || 0), sure: "", kid: 0, busy: false, pack: 4 };
  loading(main, lessons ? "Lessons" : "Teachers", lessons ? "lessons" : "teachers");
  const load = async () => { [tl, t] = await Promise.all([api.old<typeof tl>("/api/tutoring/teachers"), api.old<Tut>("/api/tutoring")]); };
  try { await load(); } catch (e) { fail(main, e); return; }
  if (!st.tab) st.tab = t.engagements.length ? "mine" : "find";
  st.pack = t.packs?.[1] ?? 4;
  const subjOf = (x: Teacher) => (Array.isArray(x.subjects) ? x.subjects : String(x.subjects || "").split(",")).map((y) => y.trim()).filter(Boolean);
  const engStatus: Record<string, [string, "gt" | "ot" | "rt" | "bt2" | ""]> = { pending: ["Waiting", "ot"], accepted: ["Accepted, pay to start", "bt2"], active: ["Teaching", "gt"], ended: ["Ended", ""], declined: ["Declined", "rt"], cancelled: ["Withdrawn", ""] };
  const reqForm = (x: Teacher) => `<div class="pform" role="region" aria-label="Request lessons with ${esc(x.name)}"><b class="bl">Request lessons with ${esc(x.name)}</b><p class="mu">${x.rate ? `${kes(x.rate)} a lesson.` : "The teacher sets the price when accepting."} Lessons happen in Eschool calls. You pay Eschool only after the teacher accepts.</p>
<div class="pfg">${tl.children.length > 1 ? `<label class="lab">Child${sel("rqChild", "Child", tl.children.map((c) => [String(c.id), c.first_name] as [string, string]), String(tl.children[0]?.id)).replace('class="inp"', 'class="tin"')}</label>` : ""}<label class="lab">Subject${sel("rqSubj", "Subject", (subjOf(x).length ? subjOf(x) : tl.subjects).map((y) => [y, y] as [string, string]), subjOf(x)[0] ?? tl.subjects[0]).replace('class="inp"', 'class="tin"')}</label>
<label class="lab">Lessons a week${sel("rqWeek", "Lessons a week", [["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"], ["5", "5"]], "2").replace('class="inp"', 'class="tin"')}</label><label class="lab">Times that suit you<input class="tin" id="rqTimes" placeholder="Weekdays after 5 pm"></label><label class="lab">Start date (optional)<input class="tin" id="rqStart" type="date"></label>
<label class="lab" style="grid-column: 1 / -1">What should the lessons help with?<input class="tin" id="rqGoals" maxlength="300" placeholder="Pass the end-of-term exam"></label><label class="lab" style="grid-column: 1 / -1">Message (optional)<textarea class="tin" id="rqMsg" style="height: 64px; padding-top: 8px" maxlength="1000"></textarea></label></div>
<div class="act2"><button type="button" class="bt" data-a="reqGo" data-v="${x.id}"${st.busy ? " disabled" : ""}>Send request</button><button type="button" class="bt q" data-a="req" data-v="0">Cancel</button></div></div>`;
  const payForm = (e: Eng) => {
    const cur = t.payment?.currency || "KES";
    return `<div class="pform" role="region" aria-label="Pay for lessons"><b class="bl">Pay for lessons with ${esc(e.teacher.name)}</b><p class="mu">You pay Eschool, never the teacher. Lessons that aren't taught are given back when lessons end.</p><div style="margin: 8px 0">${chips((t.packs?.length ? t.packs : [1, 4, 8]).map((n) => [String(n), `${plural(n, "lesson")}, ${cur} ${n0(n * e.rate)}`] as [string, string]), String(st.pack), "pack")}</div>
<ol class="psteps"><li>Go to M-Pesa, then Lipa na M-Pesa, then Pay Bill.</li><li>Business number <b>${esc(t.payment?.paybill || "shown when M-Pesa is set up")}</b>, account <b>${esc(e.child.first_name)}</b>.</li><li>Pay <b>${cur} ${n0(st.pack * e.rate)}</b>, then type the M-Pesa code.</li></ol>
<div class="pfg"><label class="lab">M-Pesa code<input class="tin" id="pyRef" maxlength="12" style="text-transform: uppercase" placeholder="QJK1AB2CD3"></label><label class="lab">Phone you paid from<input class="tin" id="pyPhone" inputmode="tel" placeholder="07XX XXX XXX"></label></div>
<div class="act2"><button type="button" class="bt" data-a="payGo" data-v="${e.id}"${st.busy ? " disabled" : ""}>Send for checking</button><button type="button" class="bt q" data-a="pay" data-v="0">Cancel</button></div></div>`;
  };
  const sure = (key: string, q: string, yes: string, go: string, v: string) => (st.sure === key ? `<div class="psure" role="alert"><b>Are you sure?</b> ${q}<span style="display: flex; gap: 8px; margin-top: 8px"><button type="button" class="bt" style="background: #C42B2B" data-a="${go}" data-v="${v}"${st.busy ? " disabled" : ""}>${yes}</button><button type="button" class="bt q" data-a="keep">Keep</button></span></div>` : "");
  const tabsHtml = () => `<nav class="tbs" role="group" aria-label="Sections">${([["find", "Find teachers"], ["mine", "My teachers"], ["lessons", "Lessons"]] as [string, string][]).map(([k, l]) => `<button type="button" class="tb" aria-pressed="${st.tab === k}" data-a="tab" data-v="${k}">${l}</button>`).join("")}</nav>`;
  const find = () => {
    const q = st.q.toLowerCase();
    const list = tl.teachers.filter((x) => (!st.subject || subjOf(x).includes(st.subject)) && (!q || `${x.name} ${x.headline} ${subjOf(x).join(" ")}`.toLowerCase().includes(q)));
    return `<div class="fbar"><label class="fld">${ICON("search")}<input type="search" id="tsQ" aria-label="Search teachers" placeholder="Name or subject" value="${esc(st.q)}"></label>${sel("tsSubj", "Subject", [["", "Every subject"], ...tl.subjects.map((y) => [y, y] as [string, string])], st.subject)}</div>
<div class="pkg">${list.map((x) => `<section class="card pkc" aria-label="${esc(x.name)}"><div class="hb" style="align-items: flex-start">${av(x.name, x.avatar_url, 46)}<span class="gr" style="flex: 1"><b class="bl" style="font-size: 16px">${esc(x.name)}</b><span class="mu">${esc(x.headline || "Teacher on Eschool")}</span></span>${x.accepting ? tag("Taking learners", "gt") : tag("Full")}</div>
<p class="mu" style="margin: 10px 0">${esc(subjOf(x).join(", ") || "Any subject")}. ${esc(x.experience_label || "")}${x.rating_avg ? `. ${x.rating_avg.toFixed(1)} stars from ${plural(x.rating_count, "family", "families")}` : ""}.</p>
<p><b>${x.rate ? `${kes(x.rate)} a lesson` : "Price set when accepting"}</b> <span class="mu">${x.session_minutes || 60} min, in an Eschool call</span></p>
${st.req === x.id ? reqForm(x) : `<div class="pkb"><button type="button" class="bt" data-a="req" data-v="${x.id}"${x.accepting && tl.children.length ? "" : " disabled"}>Request lessons</button><a class="bt q" href="/profile/${x.id}">Profile</a></div>`}</section>`).join("") || `<p class="mu">No teacher matches.</p>`}</div>`;
  };
  const mine = () => {
    const E = t.engagements;
    const act = E.filter((e) => e.status === "active"), acc = E.filter((e) => e.status === "accepted"), pend = E.filter((e) => e.status === "pending"), old = E.filter((e) => ["ended", "declined", "cancelled"].includes(e.status));
    const up = E.flatMap((e) => (e.sessions ?? []).filter((x) => x.status === "scheduled"));
    const done = E.reduce((a, e) => a + e.attended, 0);
    const nextOf = (e: Eng) => (e.sessions ?? []).filter((x) => x.status === "scheduled").sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
    const checking = (e: Eng) => (e.payments ?? []).some((p) => p.status === "pending");
    const row = (e: Eng, right: string) => `<li style="flex-wrap: wrap">${av(e.teacher.name, e.teacher.avatar_url, 40)}<span class="gr" style="min-width: 200px"><b class="bl">${esc(e.teacher.name)}</b><span class="mu">${esc(e.subject)} for ${esc(e.child.first_name)}${e.status === "active" ? `, ${e.sessions_left} of ${e.sessions_paid} lessons left` : ""}</span></span>${right}</li>`;
    return kpi([[n0(act.length), "Active teachers"], [n0(up.length), "Lessons coming up"], [n0(done), "Lessons done"], [n0(acc.length), "Needs you"]])
      + `<div class="gm" style="display: grid"><div class="st1">${card("tmNow", "Teaching now", act.length ? `<ul class="rl">${act.map((e) => { const n = nextOf(e); return row(e, `<span class="mu" style="min-width: 150px">${n ? `Next: ${esc(when(n.starts_at))}` : "No lesson booked"}</span><a class="tx" href="/parent-message?u=${e.teacher.id}">Message</a>${checking(e) ? tag("Payment being checked", "ot") : `<button type="button" class="bt q" data-a="pay" data-v="${e.id}">Pay for more</button>`}<button type="button" class="tx" data-a="sure" data-v="end${e.id}">End lessons</button>`) + (st.pay === e.id ? `<li style="display: block">${payForm(e)}</li>` : "") + (st.sure === `end${e.id}` ? `<li style="display: block">${sure(`end${e.id}`, `Lessons with ${esc(e.teacher.name)} stop. Lessons you paid for and that weren't taught are given back.`, "Yes, end lessons", "endGo", String(e.id))}</li>` : ""); }).join("")}</ul>` : `<p class="mu">No teacher is teaching your children yet.</p>`)}
${card("tmWait", "Waiting for a reply", pend.length ? `<ul class="rl">${pend.map((e) => row(e, `${tag("Waiting", "ot")}<button type="button" class="pill" data-a="sure" data-v="wd${e.id}">Withdraw</button>`) + (st.sure === `wd${e.id}` ? `<li style="display: block">${sure(`wd${e.id}`, `${esc(e.teacher.name)} won't be asked any more. Nothing was paid.`, "Yes, withdraw", "wdGo", String(e.id))}</li>` : "")).join("")}</ul>` : `<p class="mu">No requests waiting.</p>`)}
${old.length ? card("tmOld", "Earlier", `<ul class="rl">${old.map((e) => row(e, tag((engStatus[e.status] ?? [e.status, ""])[0], (engStatus[e.status] ?? ["", ""])[1]))).join("")}</ul>`) : ""}</div>
<aside class="st1">${card("tmNeed", "Needs you", acc.length ? acc.map((e) => `<div style="margin-top: 10px"><div class="fx1" style="border: 0">${av(e.teacher.name, e.teacher.avatar_url, 38)}<span class="gr"><b class="bl">${esc(e.teacher.name)} accepted</b><span class="mu">${esc(e.subject)} for ${esc(e.child.first_name)}, ${kes(e.rate)} a lesson</span></span></div>${e.teacher_note ? `<p class="mu">“${esc(e.teacher_note)}”</p>` : ""}<p class="mu" style="margin: 6px 0">Pay for lessons and they book them with ${esc(e.child.first_name)}.</p>${checking(e) ? tag("Payment being checked", "ot") : st.pay === e.id ? payForm(e) : `<div style="display: flex; gap: 8px"><button type="button" class="bt" data-a="pay" data-v="${e.id}">Pay to start</button><button type="button" class="bt q" data-a="sure" data-v="wd${e.id}">Withdraw</button></div>`}${sure(`wd${e.id}`, `${esc(e.teacher.name)} won't teach ${esc(e.child.first_name)}. Nothing was paid.`, "Yes, withdraw", "wdGo", String(e.id))}</div>`).join("") : `<p class="mu">Nothing needs you.</p>`)}
${card("tmHow", "How paying works", `<p class="mu" style="margin-top: 6px">You pay Eschool, never the teacher, and only after the teacher accepts. Lessons happen in Eschool calls, so every one is checked. Lessons that aren't taught are given back when lessons end.</p>`)}</aside></div>`;
  };
  const lessonsView = () => {
    const E = t.engagements;
    const all = E.flatMap((e) => (e.sessions ?? []).map((x) => ({ ...x, e }))).filter((x) => !st.kid || x.e.child.id === st.kid);
    const up = all.filter((x) => x.status === "scheduled").sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    const past = all.filter((x) => x.status !== "scheduled").sort((a, b) => b.starts_at.localeCompare(a.starts_at));
    const today = dkey(new Date());
    const mon = new Date(); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
    const week = Array.from({ length: 7 }, (_, i) => { const x = new Date(mon); x.setDate(mon.getDate() + i); return x; });
    const has = new Set(all.map((x) => dkey(nbo(x.starts_at)!)));
    const latest = past.find((x) => x.teacher_notes || x.homework);
    const out: Record<string, [string, "gt" | "ot" | "rt" | ""]> = { taught: ["Taught", "gt"], completed: ["Taught", "gt"], checking: ["Being checked", "ot"], not_taught: ["Not taught", "rt"], missed: ["Missed", "rt"], cancelled: ["Cancelled", ""] };
    const kids = [...new Map(E.map((e) => [e.child.id, e.child.first_name])).entries()];
    return `<div class="gm" style="display: grid"><div class="st1">${card("lsW", "This week", `<div class="pweek">${week.map((x) => { const k = dkey(x); return `<span class="${k === today ? "on" : ""}"><small>${x.toLocaleDateString("en-GB", { weekday: "short" })}</small><b>${x.getDate()}</b>${has.has(k) ? "<i></i>" : ""}</span>`; }).join("")}</div>`)}
${kids.length > 1 ? chips([["0", "All children"], ...kids.map(([id, n]) => [String(id), n] as [string, string])], String(st.kid), "kid") : ""}
${card("lsUp", "Coming up", up.length ? `<ul class="rl">${up.map((x) => `<li style="flex-wrap: wrap"><span class="gr" style="min-width: 200px"><b class="bl">${esc(x.e.subject)}, ${esc(x.e.child.first_name)}</b><span class="mu">${esc(x.e.teacher.name)}${x.topic ? `, ${esc(x.topic)}` : ""}</span></span><span class="mu">${esc(when(x.starts_at))}, ${x.minutes ?? x.e.session_minutes} min</span>${dkey(nbo(x.starts_at)!) === today ? tag("Today", "bt2") : ""}${st.sure === `c${x.id}` ? `<span style="display: flex; gap: 6px; align-items: center"><b>Are you sure?</b><button type="button" class="pill rd" data-a="cancelGo" data-v="${x.id}">Yes, cancel</button><button type="button" class="tx" data-a="keep">Keep</button></span>` : `<button type="button" class="tx" data-a="sure" data-v="c${x.id}">Cancel</button>`}</li>`).join("")}</ul>` : `<p class="mu">No lessons booked. Teachers book lessons once you have paid.</p>`)}
${card("lsGo", "How the teaching is going", past.length ? `<ul class="rl">${past.slice(0, 12).map((x) => { const o = out[x.outcome || x.status] ?? [x.outcome || x.status, ""]; return `<li style="flex-wrap: wrap"><span class="gr" style="min-width: 200px"><b class="bl">${esc(x.e.subject)}, ${esc(x.e.child.first_name)}</b><span class="mu">${esc(x.e.teacher.name)}${x.topic ? `, ${esc(x.topic)}` : ""}</span></span><span class="mu">${esc(when(x.starts_at))}</span>${tag(o[0], o[1])}${(x.outcome === "taught" || x.status === "completed") && !x.parent_rating ? `<span class="mu" style="display: flex; gap: 2px" aria-label="Rate the lesson">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="tx" data-a="rate" data-v="${x.id}:${n}" aria-label="${n} stars">★</button>`).join("")}</span>` : x.parent_rating ? `<span class="mu">${x.parent_rating} ★</span>` : ""}</li>`; }).join("")}</ul>` : `<p class="mu">No lessons yet.</p>`)}</div>
<aside class="st1">${latest ? card("lsR", "Latest report", `<div class="fx1" style="border: 0">${av(latest.e.teacher.name, latest.e.teacher.avatar_url, 36)}<span class="gr"><b class="bl">${esc(latest.e.teacher.name)}</b><span class="mu">${esc(latest.e.child.first_name)}'s ${esc(latest.e.subject)}, ${esc(when(latest.starts_at).replace(/, .*/, ""))}</span></span></div><p>${esc(latest.teacher_notes || "")}</p>${latest.homework ? `<p class="mu" style="margin-top: 6px">Homework: ${esc(latest.homework)}</p>` : ""}`) : ""}
${card("lsC", "When it's being checked", `<p class="mu" style="margin-top: 6px">Eschool checks each lesson from the call. There is nothing for you to do. If something went wrong, <a class="tx" href="/parent-support?new=1">report a problem</a>.</p>`)}
${card("lsL", "Lessons left", E.filter((e) => e.status === "active").length ? `<ul class="rl">${E.filter((e) => e.status === "active").map((e) => `<li><span class="gr"><span class="mu">${esc(e.teacher.name)}, ${esc(e.child.first_name)}</span></span><b>${e.sessions_left} of ${e.sessions_paid}</b></li>`).join("")}</ul>` : `<p class="mu">No lessons paid for.</p>`)}</aside></div>`;
  };
  const draw = () => {
    main.innerHTML = head(st.tab === "lessons" ? "Lessons" : "Teachers", st.tab === "lessons" ? "Lessons happen in Eschool calls, so every one is checked for you." : "Find the right teacher for each child, and follow every lesson.", st.tab === "lessons" ? `<a class="bt q" href="/parent-support?new=1">Report a problem</a><button type="button" class="bt" data-a="tab" data-v="mine">${ICON("plus")}Pay for lessons</button>` : `<button type="button" class="bt" data-a="tab" data-v="find">${ICON("plus")}Find a teacher</button>`)
      + tabsHtml() + (st.tab === "find" ? find() : st.tab === "lessons" ? lessonsView() : mine());
  };
  draw();
  const reload = async (msg: string) => { toast(msg); st.sure = ""; st.pay = 0; st.req = 0; st.busy = false; await load().catch(() => {}); draw(); };
  onClick(main, async (a, v) => {
    switch (a) {
      case "tab": st.tab = v; history.replaceState(null, "", v === "lessons" ? "/parent-teacher?tab=lessons" : `/parent-teacher?tab=${v}`); draw(); return;
      case "req": st.req = Number(v); draw(); return;
      case "pay": st.pay = Number(v); st.sure = ""; draw(); return;
      case "pack": st.pack = Number(v); draw(); return;
      case "kid": st.kid = Number(v); draw(); return;
      case "sure": st.sure = v; draw(); return;
      case "keep": st.sure = ""; draw(); return;
      case "reqGo": {
        const times = val("rqTimes").trim();
        if (!times) { toast("Say which times suit you."); document.getElementById("rqTimes")?.focus(); return; }
        const child = Number(val("rqChild") || tl.children[0]?.id);
        st.busy = true;
        try { await api.old("/api/tutoring", { method: "POST", body: { teacher_id: Number(v), child_id: child, subject: val("rqSubj"), mode: "online", sessions_per_week: Number(val("rqWeek") || 2), preferred_times: times, start_date: val("rqStart"), goals: val("rqGoals").trim(), message: val("rqMsg").trim() } }); st.tab = "mine"; await reload("Request sent. Nothing is paid until the teacher accepts."); } catch (e) { st.busy = false; toast(errText(e, "send the request")); }
        return;
      }
      case "payGo": {
        const ref = val("pyRef").trim().toUpperCase();
        if (!/^[A-Z0-9]{8,12}$/.test(ref)) { toast("Type the M-Pesa code from the message, like QJK1AB2CD3."); return; }
        st.busy = true;
        try { await api.old(`/api/tutoring/${v}/pay`, { method: "POST", body: { sessions: st.pack, reference: ref, phone: val("pyPhone").trim() } }); await reload("Sent. Eschool checks the payment, then the teacher books lessons."); } catch (e) { st.busy = false; toast(errText(e, "send it")); }
        return;
      }
      case "wdGo": st.busy = true; try { await api.old(`/api/tutoring/${v}/cancel`, { method: "POST" }); await reload("Request withdrawn."); } catch (e) { st.busy = false; toast(errText(e, "withdraw it")); } return;
      case "endGo": st.busy = true; try { const r = await api.old<{ refund_lessons?: number; refund_amount?: number }>(`/api/tutoring/${v}/cancel`, { method: "POST" }); await reload(r.refund_lessons ? `Lessons ended. ${plural(r.refund_lessons, "lesson")} (${kes(r.refund_amount ?? 0)}) will be given back.` : "Lessons ended."); } catch (e) { st.busy = false; toast(errText(e, "end the lessons")); } return;
      case "cancelGo": try { await api.old(`/api/tutoring/sessions/${v}/cancel`, { method: "POST" }); await reload("Lesson cancelled. The teacher has been told."); } catch (e) { toast(errText(e, "cancel it")); } return;
      case "rate": { const [id, n] = v.split(":"); try { await api.old(`/api/tutoring/sessions/${id}/feedback`, { method: "POST", body: { rating: Number(n) } }); await reload("Thanks, rating saved."); } catch (e) { toast(errText(e, "save the rating")); } return; }
    }
  });
  let tt = 0;
  main.addEventListener("input", (ev) => { if ((ev.target as HTMLElement).id !== "tsQ") return; st.q = val("tsQ"); clearTimeout(tt); tt = window.setTimeout(() => { draw(); const q = document.getElementById("tsQ") as HTMLInputElement | null; q?.focus(); q?.setSelectionRange(st.q.length, st.q.length); }, 300); });
  main.addEventListener("change", (ev) => { if ((ev.target as HTMLElement).id === "tsSubj") { st.subject = val("tsSubj"); draw(); } });
}

// ================================================================== Goals and rewards
export async function renderParentGoalsWeb(root: HTMLElement, s: Shell) {
  const q0 = new URLSearchParams(location.search);
  const main = parentFrame(root, s, "goals", "/parent-goals", "Goals and rewards");
  let d: Goals;
  const st = { tab: q0.get("tab") === "reward" ? "reward" : "running", kid: 0, form: q0.has("new"), edit: 0, sure: "", busy: false, f: { child: Number(q0.get("child") || 0), type: "quizzes", target: "", course: "", due: "", reward: "", note: "" } };
  const load = async () => { d = await api.old<Goals>("/api/parent/goals"); };
  loading(main, "Goals and rewards", "goals", "cards");
  try { await load(); } catch (e) { fail(main, e); return; }
  const addDays = (k: string, n: number) => { const x = new Date(`${k}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const kidName = (id: number) => d.children.find((c) => c.id === id)?.first_name ?? "";
  const kidAv = (id: number, size = 38) => { const c = d.children.find((x) => x.id === id); return av(c?.name ?? "", c?.avatar_url, size); };
  const form = () => {
    const f = st.f, ed = d.goals.find((g) => g.id === st.edit);
    const t = d.types.find((x) => x.key === f.type) ?? d.types[0];
    if (!f.child) f.child = d.children[0]?.id ?? 0;
    if (!f.due) f.due = addDays(d.today, 13);
    if (!f.target && t) f.target = String(t.default);
    return `<section class="card" aria-labelledby="gfH" style="margin-bottom: 16px"><div class="hb"><h2 id="gfH">${ed ? `Change “${esc(ed.title)}”` : "Set a goal"}</h2><button type="button" class="tx" data-a="formNo">Cancel</button></div><p class="mu" style="margin: 4px 0 12px">Eschool measures the goal. You give the reward when it's reached. ${ed ? `${esc(kidName(ed.child_id))} is told what changed.` : "Your child is told and sees it on their dashboard."}</p>
<div class="pfg">${ed ? "" : `${d.children.length > 1 ? `<label class="lab">Child${sel("gfChild", "Child", d.children.map((c) => [String(c.id), c.first_name] as [string, string]), String(f.child)).replace('class="inp"', 'class="tin"')}</label>` : ""}<label class="lab">Goal${sel("gfType", "Goal", d.types.map((x) => [x.key, x.label] as [string, string]), f.type).replace('class="inp"', 'class="tin"')}</label>
${t && t.key !== "course" ? `<label class="lab">Target (${esc(t.unit)}, ${t.min} to ${t.max})<input class="tin" id="gfTarget" inputmode="numeric" value="${esc(f.target)}"></label>` : ""}${t && t.course !== "none" ? `<label class="lab">Course${sel("gfCourse", "Course", [["", t.course === "optional" ? "Any course" : "Choose a course"], ...d.courses.map((c) => [c.key, c.name] as [string, string])], f.course).replace('class="inp"', 'class="tin"')}</label>` : ""}`}
<label class="lab">Ends on<input class="tin" id="gfDue" type="date" min="${d.today}" value="${esc(f.due)}"></label><label class="lab">Reward<input class="tin" id="gfReward" maxlength="120" value="${esc(f.reward)}" placeholder="Movie night"></label>
<label class="lab" style="grid-column: 1 / -1">A note for your child (optional)<input class="tin" id="gfNote" maxlength="300" value="${esc(f.note)}"></label></div>
${t && !ed ? `<p class="mu" style="margin-top: 8px">${esc(t.help)}</p>` : ""}${(d.reward_ideas ?? []).length ? `<div class="chs" style="margin-top: 10px">${d.reward_ideas!.slice(0, 6).map((r) => `<button type="button" class="ch" data-a="idea" data-v="${esc(r)}">${esc(r)}</button>`).join("")}</div>` : ""}
<div class="act2"><button type="button" class="bt" data-a="formGo"${st.busy ? " disabled" : ""}>${ed ? "Save" : "Set the goal"}</button></div></section>`;
  };
  const goalCard = (g: Goal) => {
    const tone: [string, "gt" | "ot" | "rt" | ""] = g.status === "achieved" ? ["Reached", "gt"] : g.status === "rewarded" ? ["Rewarded", "gt"] : g.status === "missed" ? ["Missed", "rt"] : g.status === "cancelled" ? ["Removed", ""] : g.pct === 0 ? ["Not started", ""] : g.pct >= 100 - g.days_left * 10 ? ["On track", "gt"] : ["A little behind", "ot"];
    return `<section class="card" aria-label="${esc(g.title)}"><div class="fx1" style="border: 0; padding-top: 0">${kidAv(g.child_id)}<span class="gr"><b class="bl">${esc(g.title)}</b><span class="mu">${esc(kidName(g.child_id))}, ${g.status === "active" ? (g.days_left <= 0 ? "ends today" : g.days_left === 1 ? "ends tomorrow" : `ends ${esc(dayShort(g.due_day))}`) : esc(g.achieved_at ? `reached ${when(g.achieved_at)}` : dayShort(g.due_day))}</span></span></div>
${bar(g.pct, "#4361EE")}<div class="hb" style="margin: 6px 0"><span class="mu">${esc(g.progress_text)}</span>${tag(tone[0], tone[1])}</div>${g.reward ? `<p class="mu">${ICON("goals")} ${esc(g.reward)}</p>` : ""}
${g.status === "active" ? (st.sure === `r${g.id}` ? `<div class="psure" role="alert"><b>Are you sure?</b> ${esc(kidName(g.child_id))} is told the goal was removed.<span style="display: flex; gap: 8px; margin-top: 8px"><button type="button" class="bt" style="background: #C42B2B" data-a="removeGo" data-v="${g.id}">Yes, remove it</button><button type="button" class="bt q" data-a="keep">Keep it</button></span></div>` : `<p style="display: flex; gap: 14px; margin-top: 8px"><button type="button" class="tx" data-a="edit" data-v="${g.id}">Change</button><button type="button" class="tx" style="color: #5A6278" data-a="sure" data-v="r${g.id}">Remove</button></p>`) : ""}</section>`;
  };
  const draw = () => {
    const gl = d.goals.filter((g) => !st.kid || g.child_id === st.kid);
    const running = gl.filter((g) => g.status === "active"), reward = d.goals.filter((g) => g.status === "achieved"), hist = gl.filter((g) => !["active", "achieved"].includes(g.status));
    const all = d.goals;
    const list = st.tab === "reward" ? reward : st.tab === "history" ? hist : running;
    const first = reward[0];
    main.innerHTML = head("Goals and rewards", "Set a goal, Eschool measures it, and you give the reward.", st.form ? "" : `<button type="button" class="bt" data-a="new">${ICON("plus")}Set a goal</button>`) + (st.form ? form() : "")
      + kpi([[n0(all.filter((g) => g.status === "active").length), "Running now"], [n0(all.filter((g) => g.status === "rewarded").length), "Rewards given"], [n0(all.filter((g) => g.status === "achieved" || g.status === "rewarded").length), "Goals reached"], [n0(all.length), "Set in all"]])
      + `<nav class="tbs" role="group" aria-label="Show">${([["running", "Running"], ["reward", `To reward${reward.length ? ` (${reward.length})` : ""}`], ["history", "History"]] as [string, string][]).map(([k, l]) => `<button type="button" class="tb" aria-pressed="${st.tab === k}" data-a="tab" data-v="${k}">${l}</button>`).join("")}</nav>
<div class="gm" style="display: grid"><div class="st1">${d.children.length > 1 ? chips([["0", "All"], ...d.children.map((c) => [String(c.id), c.first_name] as [string, string])], String(st.kid), "kid") : ""}${list.length ? `<div class="g2c">${list.map(goalCard).join("")}</div>` : `<section class="card"><div class="none" style="padding: 30px 0">${ICON("goals")}<p>${st.tab === "reward" ? "No reward to give right now." : st.tab === "history" ? "Finished goals show here." : d.children.length ? "No goals running. Set one with a small reward." : "Link a child first, then set a goal."}</p></div></section>`}</div>
<aside class="st1">${card("grR", "A reward to give", first ? `<div class="fx1" style="border: 0">${kidAv(first.child_id, 42)}<span class="gr"><b class="bl">${esc(kidName(first.child_id))}: ${esc(first.title)}</b><span class="mu">Reached ${esc(when(first.achieved_at))}</span></span></div><p class="mu" style="margin: 6px 0 10px">${esc(kidName(first.child_id))} is waiting for ${esc(first.reward || "the reward")}.</p><label class="lab">A message (optional)<input class="tin" id="grMsg" maxlength="200" placeholder="Well done!"></label><button type="button" class="bt" style="margin-top: 10px" data-a="gave" data-v="${first.id}">${ICON("check")}I gave it</button>` : `<p class="mu" style="margin-top: 6px">When a goal is reached, mark the reward as given here. Eschool tells your child.</p>`)}
${card("grHow", "How goals work", `<p class="mu" style="margin-top: 6px">Eschool measures each goal from your child's quizzes, modules and study days. You don't mark anything as done. You only mark the reward as given.</p>`)}</aside></div>`;
  };
  draw();
  const readForm = () => { const f = st.f; if (!document.getElementById("gfDue")) return; f.child = Number(val("gfChild") || f.child); if (document.getElementById("gfType")) f.type = val("gfType"); if (document.getElementById("gfTarget")) f.target = val("gfTarget"); f.course = val("gfCourse"); f.due = val("gfDue"); f.reward = val("gfReward"); f.note = val("gfNote"); };
  const done = async (t: string) => { toast(t); st.sure = ""; st.form = false; st.edit = 0; st.busy = false; await load().catch(() => {}); draw(); };
  onClick(main, async (a, v) => {
    switch (a) {
      case "tab": st.tab = v; draw(); return;
      case "kid": st.kid = Number(v); draw(); return;
      case "new": st.form = true; st.edit = 0; st.f = { child: st.kid || d.children[0]?.id || 0, type: "quizzes", target: "", course: "", due: "", reward: "", note: "" }; draw(); window.scrollTo(0, 0); return;
      case "edit": { const g = d.goals.find((x) => String(x.id) === v)!; st.form = true; st.edit = g.id; st.f = { child: g.child_id, type: g.type, target: "", course: "", due: g.due_day, reward: g.reward ?? "", note: g.note ?? "" }; draw(); window.scrollTo(0, 0); return; }
      case "formNo": st.form = false; st.edit = 0; draw(); return;
      case "idea": readForm(); st.f.reward = v; draw(); return;
      case "sure": st.sure = v; draw(); return;
      case "keep": st.sure = ""; draw(); return;
      case "formGo": {
        readForm(); const f = st.f; const t = d.types.find((x) => x.key === f.type);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(f.due)) { toast("Choose an end date."); return; }
        if (!f.reward.trim()) { toast("Write the reward, or press one of the ideas."); return; }
        const body: Record<string, unknown> = { due: f.due, reward: f.reward.trim(), note: f.note.trim() };
        st.busy = true;
        try {
          if (st.edit) { await api.old(`/api/parent/goals/${st.edit}`, { method: "PATCH", body }); await done("Saved. Your child has been told what changed."); }
          else {
            const n = parseInt(f.target, 10);
            if (t && t.key !== "course" && (Number.isNaN(n) || n < t.min || n > t.max)) { st.busy = false; toast(`The target must be between ${t.min} and ${t.max}.`); return; }
            await api.old("/api/parent/goals", { method: "POST", body: { ...body, child_id: f.child, type: f.type, target: t?.key === "course" ? t.default : n, course: f.course || null, retry_of: null } });
            celebrate(); await done(`Goal set. ${kidName(f.child)} has been told.`);
          }
        } catch (e) { st.busy = false; toast(errText(e, "save the goal")); }
        return;
      }
      case "removeGo": try { await api.old(`/api/parent/goals/${v}/cancel`, { method: "POST", body: {} }); await done("Goal removed. Your child has been told."); } catch (e) { toast(errText(e, "remove it")); } return;
      case "gave": try { await api.old(`/api/parent/goals/${v}/reward`, { method: "POST", body: { message: val("grMsg").trim() } }); celebrate(); await done("Marked as given. Your child has been told."); } catch (e) { toast(errText(e, "save that")); } return;
    }
  });
}

// ================================================================== Manage learner
type Ctl = { controls: { alerts: { contact_requests: boolean; limit_reached: boolean }; contacts: { mode: string; allowed: { id: number; name: string }[]; blocked: { id: number; name: string }[] }; features: Record<string, boolean>; screen_time: { daily_limit_minutes: Record<string, number>; quiet_hours: { enabled: boolean; start: string; end: string } } }; link_id: number; pause: { active: boolean; message: string; until: string | null }; pending: string[]; permissions: Record<string, boolean>; state: { blocked: boolean; reason: string | null; until: string | null }; usage?: { today_seconds: number; limit_minutes: number; bonus_minutes: number }; screen_time?: boolean };
type Contact = { id: number; name: string; role: string; avatar_url?: string | null; status: string; messages_week: number; calls: number; last_contact_at: string | null };
type CReq = { id: number; status: string; from_child: boolean; name: string; role: string; created_at: string; past_messages: number; note?: string };

export async function renderParentControlsWeb(root: HTMLElement, s: Shell) {
  const q0 = new URLSearchParams(location.search);
  const main = parentFrame(root, s, "lock", "/parent-controls", "Manage learner");
  let k: Kids, d: Ctl, orig = "", contacts: Contact[] = [], reqs: CReq[] = [], acts: { at: string | null; text: string; category: string }[] = [];
  const st = { kid: Number(q0.get("child") || 0), tab: "rules", pause: false, busy: false };
  loading(main, "Manage learner", "the rules");
  try { k = await kidsOf(); } catch (e) { fail(main, e); return; }
  if (!k.children.length) { main.innerHTML = head("Manage learner", "Decide who can contact your child, set time limits, and pause Eschool when you need to.") + `<section class="card"><div class="none" style="padding: 40px 0">${ICON("lock")}<p>Link a child first.</p><a class="bt" href="/parent-link">Link a child</a></div></section>`; return; }
  if (!k.children.some((c) => c.id === st.kid)) st.kid = k.children[0].id;
  const load = async () => {
    [d, contacts, reqs, acts] = await Promise.all([
      api.old<Ctl>(`/api/parent/children/${st.kid}/controls`),
      api.old<{ contacts: Contact[] }>(`/api/parent/children/${st.kid}/contacts`).then((r) => r.contacts ?? []).catch(() => []),
      api.old<{ requests: CReq[] }>(`/api/parent/children/${st.kid}/requests`).then((r) => r.requests ?? []).catch(() => []),
      api.old<{ activity: typeof acts }>(`/api/parent/children/${st.kid}/activity`).then((r) => r.activity ?? []).catch(() => []),
    ]);
    orig = JSON.stringify(d.controls);
  };
  const first = () => k.children.find((c) => c.id === st.kid)?.first_name ?? "your child";
  const MODES: [string, string, string][] = [["everyone", "Anyone on Eschool", "Except people you block"], ["teachers", "Teachers only", "Plus people you approve"], ["approved", "Only people I approve", "Anyone new needs your approval first"], ["nobody", "Only you and other linked parents", "Nobody else can message"]];
  const FEAT: [string, string, string][] = [["messaging", "Messages", "You can always message your child"], ["calls", "Voice and video calls", "You can always call your child"], ["following", "Following people", ""], ["posting", "Posting study tips", ""], ["uploads", "Uploading files", ""]];
  const dirty = () => JSON.stringify(d.controls) !== orig;
  const rules = () => {
    const c = d.controls, f = first();
    const used = Math.round((d.usage?.today_seconds ?? 0) / 60), lim = d.usage?.limit_minutes ?? 0;
    const qh = c.screen_time?.quiet_hours;
    const pauseBox = d.pause.active ? `<p class="mu" style="margin: 4px 0 10px">Paused${d.pause.until ? ` until ${esc(when(d.pause.until))}` : " until you turn it back on"}.</p><button type="button" class="bt" data-a="resume">Turn Eschool back on</button>`
      : st.pause ? `<label class="lab">For how long${sel("ctPause", "For how long", [["30", "30 minutes"], ["60", "1 hour"], ["120", "2 hours"], ["tomorrow", "Until 6:00 tomorrow morning"], ["indefinite", "Until I turn it back on"]], "60").replace('class="inp"', 'class="tin"')}</label><label class="lab" style="margin-top: 8px">A message for ${esc(f)} (optional)<input class="tin" id="ctPauseMsg" maxlength="200" placeholder="Time for dinner"></label><p class="mu" style="margin: 6px 0">Pages show "Paused by your parent". Messages and calls stop. Work is kept.</p><div style="display: flex; gap: 8px"><button type="button" class="bt" data-a="pauseGo">Pause now</button><button type="button" class="bt q" data-a="pause">Cancel</button></div>`
        : `<div style="display: flex; gap: 8px; flex-wrap: wrap"><button type="button" class="bt" data-a="pause">Pause Eschool</button>${!d.screen_time ? "" : [15, 30, 60].map((m) => `<button type="button" class="bt q" data-a="bonus" data-v="${m}">+${m} min today</button>`).join("")}</div>`;
    return `<div class="gm" style="display: grid"><div class="st1">${card("ctW", `Who can talk to ${esc(f)}`, `<div role="radiogroup" aria-label="Who can talk to ${esc(f)}" style="margin-top: 8px">${MODES.map(([key, t, sub]) => `<label class="prad"><input type="radio" name="ctMode" value="${key}"${c.contacts.mode === key ? " checked" : ""}><span><b class="bl">${t}</b><span class="mu">${sub}</span></span></label>`).join("")}</div>`)}
${card("ctU", `What ${esc(f)} can use`, `<ul class="rl">${FEAT.map(([key, t, sub]) => `<li><span class="gr"><b class="bl">${t}</b>${sub ? `<span class="mu">${sub}</span>` : ""}</span>${toggle(t, c.features[key] !== false, "feat", key)}</li>`).join("")}</ul>`)}
${dirty() ? `<div class="psave" role="region" aria-label="Unsaved changes"><span>${esc(f)} is told about new rules, and they apply straight away.</span><button type="button" class="bt q" data-a="discard">Discard</button><button type="button" class="bt" data-a="save"${st.busy ? " disabled" : ""}>Save rules</button></div>` : ""}</div>
<aside class="st1">${card("ctT", "Today", `<p style="margin: 6px 0"><b class="n">${used} min</b> <span class="mu">${lim ? `of ${lim >= 60 ? `${Math.round(lim / 60 * 10) / 10} hours` : `${lim} min`}` : "no daily limit"}</span></p>${lim ? bar(Math.round((used / lim) * 100)) : ""}<div style="margin-top: 12px">${pauseBox}</div>`)}
${card("ctTime", "Time", `<ul class="rl"><li><span class="gr"><span class="mu">Quiet hours</span></span><b>${qh?.enabled ? `${esc(qh.start)} to ${esc(qh.end)}` : "Off"}</b></li><li><span class="gr"><span class="mu">Daily limit</span></span><b>${lim ? `${lim} min` : "None"}</b></li></ul><p class="mu" style="margin-top: 8px">Change these in the Eschool app, under Manage learner.</p>`)}
${card("ctTell", "Tell me when", `<ul class="rl"><li><span class="gr"><b class="bl">The daily limit is reached</b></span>${toggle("The daily limit is reached", c.alerts.limit_reached, "alert", "limit_reached")}</li><li><span class="gr"><b class="bl">Someone new asks</b></span>${toggle("Someone new asks", c.alerts.contact_requests, "alert", "contact_requests")}</li></ul>`)}
${card("ctRead", "Reading messages", d.permissions.messages ? `<p class="mu" style="margin-top: 6px">${esc(f)} agreed that you can see who they talk to.</p>` : d.pending.includes("messages") ? `<p class="mu" style="margin-top: 6px">You asked. ${tag("Waiting")} ${esc(f)} decides.</p>` : `<p class="mu" style="margin: 6px 0 10px">${lock("Messages")} You can't read ${esc(f)}'s messages with friends unless your child agrees.</p><button type="button" class="bt q" data-a="askRead">Ask first</button>`)}</aside></div>`;
  };
  const people = () => card("ctP", "People", contacts.length ? `<ul class="rl">${contacts.map((p) => `<li style="flex-wrap: wrap">${av(p.name, p.avatar_url, 36)}<span class="gr" style="min-width: 180px"><b class="bl">${esc(p.name)}</b><span class="mu">${esc(p.role)}, ${plural(p.messages_week, "message")} this week, ${plural(p.calls, "call")}${p.last_contact_at ? `, last ${esc(when(p.last_contact_at))}` : ""}</span></span>${tag(p.status === "blocked" ? "Blocked" : p.status === "approved" ? "Approved" : "Allowed", p.status === "blocked" ? "rt" : p.status === "approved" ? "gt" : "")}${p.status === "blocked" ? `<button type="button" class="pill" data-a="rule" data-v="${p.id}:unblock">Unblock</button>` : `${p.status !== "approved" ? `<button type="button" class="pill" data-a="rule" data-v="${p.id}:approve">Approve</button>` : ""}<button type="button" class="pill rd" data-a="rule" data-v="${p.id}:block">Block</button>`}</li>`).join("")}</ul>` : `<p class="mu">${esc(first())} hasn't talked to anyone yet.</p>`);
  const requests = () => card("ctR", "Contact requests", reqs.length ? `<ul class="rl">${reqs.map((r) => `<li style="flex-wrap: wrap"><span class="gr" style="min-width: 200px"><b class="bl">${esc(r.name)}</b><span class="mu">${esc(r.role)}, ${r.from_child ? `${esc(first())} asked to talk to them` : `wants to talk to ${esc(first())}`}, ${esc(when(r.created_at))}${r.past_messages ? `, ${plural(r.past_messages, "past message")}` : ""}</span></span>${r.status === "pending" ? `<input class="inp" id="rn${r.id}" placeholder="A note (optional)" style="width: 180px"><button type="button" class="pill" data-a="decide" data-v="${r.id}:approve">Approve</button><button type="button" class="pill rd" data-a="decide" data-v="${r.id}:deny">Decline</button>` : tag(r.status === "approved" ? "Approved" : "Declined", r.status === "approved" ? "gt" : "")}</li>`).join("")}</ul>` : `<p class="mu">No requests.</p>`);
  const timeline = () => card("ctA", "Timeline", acts.length ? `<ul class="rl">${acts.slice(0, 50).map((a) => `<li><span class="gr"><b class="bl" style="font-weight: 500">${esc(a.text)}</b><span class="mu">${esc(when(a.at))}</span></span></li>`).join("")}</ul>` : `<p class="mu">Nothing yet.</p>`);
  const draw = () => {
    const pend = reqs.filter((r) => r.status === "pending").length;
    setCount("requests", pend);
    main.innerHTML = head("Manage learner", "Decide who can contact your child, set time limits, and pause Eschool when you need to.")
      + `<div style="margin-bottom: 14px">${chips(k.children.map((c) => [String(c.id), c.first_name] as [string, string]), String(st.kid), "kid")}</div>`
      + (d.state.blocked ? `<p role="status" class="pinfo">${esc(first())} can't use Eschool right now: ${esc(d.state.reason === "paused" ? "you paused it" : d.state.reason === "quiet" ? "quiet hours" : "the daily limit is reached")}${d.state.until ? `, until ${esc(when(d.state.until))}` : ""}.</p>` : "")
      + `<nav class="tbs" role="group" aria-label="Sections">${([["rules", "Rules"], ["people", "People"], ["requests", `Contact requests${pend ? ` (${pend})` : ""}`], ["timeline", "Timeline"]] as [string, string][]).map(([key, l]) => `<button type="button" class="tb" aria-pressed="${st.tab === key}" data-a="tab" data-v="${key}">${l}</button>`).join("")}</nav>`
      + (st.tab === "people" ? people() : st.tab === "requests" ? requests() : st.tab === "timeline" ? timeline() : rules());
  };
  try { await load(); draw(); } catch (e) { fail(main, e); return; }
  const after = async (t: string) => { toast(t); st.busy = false; st.pause = false; const keep = dirty() ? d.controls : null; await load().catch(() => {}); if (keep) d.controls = keep; draw(); };
  onClick(main, async (a, v, el) => {
    switch (a) {
      case "kid": if (dirty()) { toast("Save or discard the changes first."); return; } st.kid = Number(v); history.replaceState(null, "", `/parent-controls?child=${v}`); try { await load(); draw(); } catch { toast("Couldn't load the rules."); } return;
      case "tab": st.tab = v; draw(); return;
      case "feat": d.controls.features[v] = el.getAttribute("aria-checked") !== "true"; draw(); return;
      case "discard": d.controls = JSON.parse(orig); draw(); toast("Changes discarded."); return;
      case "save": {
        st.busy = true; draw();
        const payload = JSON.parse(JSON.stringify(d.controls)); payload.contacts.allowed = d.controls.contacts.allowed.map((u) => u.id); payload.contacts.blocked = d.controls.contacts.blocked.map((u) => u.id);
        try { d = await api.old<Ctl>(`/api/parent/children/${st.kid}/controls`, { method: "PUT", body: { controls: payload } }); orig = JSON.stringify(d.controls); toast(`Saved. ${first()} has been told about the new rules.`); } catch (e) { toast(errText(e, "save the rules")); }
        st.busy = false; draw(); return;
      }
      case "alert": {
        const on = el.getAttribute("aria-checked") !== "true";
        const payload = JSON.parse(orig); payload.alerts[v] = on; payload.contacts.allowed = payload.contacts.allowed.map((u: { id: number }) => u.id); payload.contacts.blocked = payload.contacts.blocked.map((u: { id: number }) => u.id);
        try { const r = await api.old<Ctl>(`/api/parent/children/${st.kid}/controls`, { method: "PUT", body: { controls: payload } }); const mine = d.controls; d = r; orig = JSON.stringify(r.controls); mine.alerts[v as "limit_reached"] = on; d.controls = mine; toast("Saved."); draw(); } catch (e) { toast(errText(e, "save that")); }
        return;
      }
      case "pause": st.pause = !st.pause; draw(); return;
      case "pauseGo": { const x = val("ctPause"); const body: Record<string, unknown> = { message: val("ctPauseMsg").trim() }; if (x === "tomorrow") body.until_tomorrow = true; else if (x !== "indefinite") body.minutes = Number(x); try { await api.old(`/api/parent/children/${st.kid}/pause`, { method: "POST", body }); await after(`Eschool is paused for ${first()}. They have been told.`); } catch (e) { toast(errText(e, "pause it")); } return; }
      case "resume": try { await api.old(`/api/parent/children/${st.kid}/pause`, { method: "DELETE" }); await after(`Eschool is back on for ${first()}.`); } catch (e) { toast(errText(e, "turn it back on")); } return;
      case "bonus": try { await api.old(`/api/parent/children/${st.kid}/bonus-time`, { method: "POST", body: { minutes: Number(v) } }); await after(`Added ${v} minutes for ${first()} today.`); } catch (e) { toast(errText(e, "add time")); } return;
      case "askRead": try { await api.old(`/api/parent/links/${d.link_id}/permissions`, { method: "PATCH", body: { permissions: { messages: true } } }); await after(`Asked ${first()}. It shows once they agree.`); } catch (e) { toast(errText(e, "ask")); } return;
      case "rule": { const [id, action] = v.split(":"); try { await api.old(`/api/parent/children/${st.kid}/contacts/${id}`, { method: "POST", body: { action } }); await after(action === "block" ? `Blocked. ${first()} has been told.` : action === "unblock" ? "Unblocked." : "Approved."); } catch (e) { toast(errText(e, "change that")); } return; }
      case "decide": { const [id, dec] = v.split(":"); try { await api.old(`/api/parent/contact-requests/${id}`, { method: "POST", body: { decision: dec, note: val(`rn${id}`).trim() } }); await after(dec === "approve" ? `Approved. ${first()} can talk to them now.` : `Declined. ${first()} has been told.`); } catch (e) { toast(errText(e, "decide")); } return; }
    }
  });
  main.addEventListener("change", (ev) => { const el = ev.target as HTMLInputElement; if (el.name === "ctMode") { d.controls.contacts.mode = el.value; draw(); } });
  window.addEventListener("beforeunload", (e) => { if (d && dirty()) e.preventDefault(); });
}

// ================================================================== Link a child
type Student = { id: number; name: string; email_masked?: string; avatar_url?: string | null; grade?: string | null; school?: string | null };
export async function renderParentLinkWeb(root: HTMLElement, s: Shell) {
  const q0 = new URLSearchParams(location.search);
  const main = parentFrame(root, s, "userPlus", "/parent-link", "Link a child");
  type L = { id: number; status: string; student_name: string; student_email_masked: string; requested_at: string; student_avatar_url?: string | null };
  let links: L[] = [], labels: Record<string, string> = {};
  const st = { step: 0, q: "", found: [] as Student[], searched: false, student: null as Student | null, method: "code", code: "", request: null as null | { id: number; status: string }, rel: "mother", phone: "", perms: {} as Record<string, boolean>, consent: false, busy: false, requests: q0.get("tab") === "requests", done: "", sure: "" };
  let poll = 0;
  const loadLinks = async () => { links = (await api.old<{ links: L[] }>("/api/parent/links").catch(() => ({ links: [] as L[] }))).links; };
  loading(main, "Link a child", "your links");
  await loadLinks();
  labels = (await kidsOf().catch(() => ({ permission_labels: {} as Record<string, string> }) as Kids)).permission_labels;
  if (!Object.keys(labels).length) labels = { grades: "Grades & course progress", schedule: "Your schedule", attendance: "Attendance", resources: "Resources", notifications: "Updates about your activity", messages: "Who you talk to and your messages" };
  st.perms = Object.fromEntries(Object.keys(labels).map((k) => [k, k !== "messages"]));
  const STEPS = ["Find", "How to link", "Check", "What you see", "Finish"];
  const stepper = () => `<ol class="pstep">${STEPS.map((x, i) => `<li class="${i <= st.step ? "on" : ""}"${i === st.step ? ' aria-current="step"' : ""}>${x}</li>`).join("")}</ol>`;
  const body = () => {
    const sname = st.student?.name.split(" ")[0] ?? "your child";
    if (st.step === 0) return card("lkF", "Find your child", `<form id="lkFind" class="fld" style="margin: 10px 0" role="search">${ICON("search")}<input type="search" id="lkQ" aria-label="Your child's name or email" placeholder="Your child's name or email" value="${esc(st.q)}" autocomplete="off"></form>
${st.found.length ? `<ul class="rl">${st.found.map((x) => `<li>${av(x.name, x.avatar_url, 38)}<span class="gr"><b class="bl">${esc(x.name)}</b><span class="mu">${esc([x.grade, x.school].filter(Boolean).join(", "))}</span></span><span class="mu" style="min-width: 150px">${esc(x.email_masked ?? "")}</span><button type="button" class="bt${st.student?.id === x.id ? "" : " q"}" data-a="pick" data-v="${x.id}">Choose</button></li>`).join("")}</ul><p class="mu" style="margin-top: 8px">Emails are partly hidden to keep children safe.</p>` : st.searched ? `<p class="mu">No learner found. Check the spelling, or ask your child for the email they use on Eschool.</p>` : `<p class="mu">Type at least 3 letters, then press Enter.</p>`}`);
    if (st.step === 1) return card("lkM", `How to link with ${esc(sname)}`, `<div style="display: grid; gap: 10px; margin-top: 10px"><label class="prad"><input type="radio" name="lkMethod" value="code"${st.method === "code" ? " checked" : ""}><span><b class="bl">A code from ${esc(sname)}</b><span class="mu">Fastest, with your child nearby. Eschool sends them a code to give you.</span></span></label><label class="prad"><input type="radio" name="lkMethod" value="email"${st.method === "email" ? " checked" : ""}><span><b class="bl">Ask by email</b><span class="mu">${esc(sname)} gets a request and agrees on their own account.</span></span></label></div><div class="act2"><button type="button" class="bt" data-a="method">Next</button><button type="button" class="bt q" data-a="step" data-v="0">Back</button></div>`);
    if (st.step === 2) return st.method === "code"
      ? card("lkC", "Enter the code", `<p class="mu" style="margin: 6px 0 12px">Eschool sent ${esc(sname)} a link code. Ask them for it. It works for a short time only.</p><button type="button" class="bt q" data-a="sendCode">Send ${esc(sname)} a code</button><label class="lab" style="margin-top: 14px">Code<input class="tin" id="lkCode" maxlength="12" style="letter-spacing: 3px; font-size: 20px; text-align: center; max-width: 240px" value="${esc(st.code)}"></label><div class="act2"><button type="button" class="bt" data-a="check"${st.busy ? " disabled" : ""}>Check the code</button><button type="button" class="bt q" data-a="step" data-v="1">Back</button></div>`)
      : card("lkE", "Ask by email", st.request ? `<p class="pinfo" style="margin-top: 10px">${st.request.status === "approved" ? `${esc(sname)} agreed.` : st.request.status === "pending" ? `Waiting for ${esc(sname)} to agree. This page checks by itself.` : `${esc(sname)} ${esc(st.request.status)} the request.`}</p><div class="act2">${st.request.status === "approved" ? `<button type="button" class="bt" data-a="step" data-v="3">Next</button>` : ""}<button type="button" class="bt q" data-a="cancelEmail">Cancel the request</button></div>` : `<p class="mu" style="margin: 6px 0 12px">${esc(sname)} gets a request on their account and decides. Nothing is shared until they agree.</p><div class="act2"><button type="button" class="bt" data-a="emailGo"${st.busy ? " disabled" : ""}>Send the request</button><button type="button" class="bt q" data-a="step" data-v="1">Back</button></div>`);
    if (st.step === 3) return card("lkS", "What you see", `<p class="mu" style="margin: 6px 0 10px">Choose what you'd like to see. ${esc(sname)} can see these choices and change them with you later.</p><ul class="rl">${Object.entries(labels).map(([k, l]) => `<li><span class="gr"><b class="bl" style="font-weight: 500">${esc(l)}</b>${k === "messages" ? `<span class="mu">Only if ${esc(sname)} agrees</span>` : ""}</span>${toggle(l, !!st.perms[k], "perm", k)}</li>`).join("")}</ul>
<div class="pfg" style="margin-top: 12px"><label class="lab">You are ${esc(sname)}'s${sel("lkRel", "Relationship", [["mother", "Mother"], ["father", "Father"], ["guardian", "Guardian"], ["other", "Other family"]], st.rel).replace('class="inp"', 'class="tin"')}</label><label class="lab">Your phone (optional)<input class="tin" id="lkPhone" inputmode="tel" value="${esc(st.phone)}"></label></div>
<label style="display: flex; gap: 8px; align-items: flex-start; margin-top: 12px"><input type="checkbox" id="lkConsent"${st.consent ? " checked" : ""}> <span>I am ${esc(sname)}'s parent or guardian, and ${esc(sname)} knows about this link.</span></label><div class="act2"><button type="button" class="bt" data-a="finish"${st.busy ? " disabled" : ""}>Link the account</button><button type="button" class="bt q" data-a="step" data-v="2">Back</button></div>`);
    return card("lkD", "Linked", `<p style="margin: 8px 0 14px">${esc(st.done)}</p><div style="display: flex; gap: 8px"><a class="bt" href="/parent-children">My children</a><a class="bt q" href="/parent-goals?new=1">Set a goal</a></div>`);
  };
  const requestsView = () => card("lkRq", "Link requests", links.length ? `<ul class="rl">${links.map((l) => `<li style="flex-wrap: wrap">${av(l.student_name, l.student_avatar_url, 36)}<span class="gr" style="min-width: 180px"><b class="bl">${esc(l.student_name)}</b><span class="mu">${esc(l.student_email_masked)}, ${esc(when(l.requested_at))}</span></span>${tag(l.status === "active" ? "Linked" : l.status === "pending" ? "Waiting" : l.status, l.status === "active" ? "gt" : l.status === "pending" ? "ot" : "")}${l.status === "pending" ? `<button type="button" class="pill" data-a="resend" data-v="${l.id}">Send again</button>${st.sure === `x${l.id}` ? `<b>Are you sure?</b><button type="button" class="pill rd" data-a="cancelLinkGo" data-v="${l.id}">Yes, cancel</button><button type="button" class="tx" data-a="keep">Keep</button>` : `<button type="button" class="tx" data-a="sure" data-v="x${l.id}">Cancel</button>`}` : ""}</li>`).join("")}</ul>` : `<p class="mu">No link requests yet.</p>`);
  const draw = () => {
    const active = links.filter((l) => l.status === "active").length, waiting = links.filter((l) => l.status === "pending").length;
    main.innerHTML = head("Link a child", "It takes about a minute, with your child nearby. Linking is free.", `<button type="button" class="bt q" data-a="requests">${st.requests ? "Link a child" : "Link requests"}</button>`) + (st.requests ? "" : stepper())
      + `<div class="gm" style="display: grid"><div class="st1">${st.requests ? requestsView() : body()}</div><aside class="st1">${card("lkY", "Your links", `<ul class="rl"><li><span class="gr"><span class="mu">Active</span></span><b>${active}</b></li><li><span class="gr"><span class="mu">Waiting for an answer</span></span><b>${waiting}</b></li></ul>`, `<button type="button" class="tx" data-a="requests">See requests</button>`)}
${card("lkWhy", "Your child decides", `<p class="mu" style="margin-top: 6px">Every link needs your child to agree. You then choose what you can see, together.</p>`)}${card("lkHelp", "Need help?", `<p class="mu" style="margin-top: 6px">Codes, emails and linking two parents.</p><a class="tx" href="/parent-support">Common questions</a>`)}</aside></div>`;
  };
  draw();
  const keep = () => { if (document.getElementById("lkRel")) { st.rel = val("lkRel"); st.phone = val("lkPhone"); st.consent = !!(document.getElementById("lkConsent") as HTMLInputElement | null)?.checked; } if (document.getElementById("lkCode")) st.code = val("lkCode"); };
  main.addEventListener("submit", async (ev) => {
    if ((ev.target as HTMLElement).id !== "lkFind") return; ev.preventDefault();
    st.q = val("lkQ").trim(); if (st.q.length < 3) { toast("Type at least 3 letters."); return; }
    try { st.found = (await api.old<{ students: Student[] }>("/api/parent/links/find", { method: "POST", body: { query: st.q } })).students ?? []; } catch (e) { toast(errText(e, "search")); st.found = []; }
    st.searched = true; draw();
  });
  main.addEventListener("change", (ev) => { const el = ev.target as HTMLInputElement; if (el.name === "lkMethod") st.method = el.value; });
  onClick(main, async (a, v, el) => {
    keep();
    switch (a) {
      case "requests": st.requests = !st.requests; draw(); return;
      case "pick": st.student = st.found.find((x) => String(x.id) === v) ?? null; st.step = 1; draw(); return;
      case "step": st.step = Number(v); draw(); return;
      case "method": st.step = 2; draw(); return;
      case "sendCode": try { await api.old("/api/parent/links/send-code", { method: "POST", body: { student_id: st.student!.id } }); toast(`Code sent to ${st.student!.name.split(" ")[0]}.`); } catch (e) { toast(errText(e, "send the code")); } return;
      case "check": {
        if (st.code.trim().length < 4) { toast("Type the code your child gave you."); return; }
        st.busy = true; draw();
        try { const r = await api.old<{ student: Student }>("/api/parent/links/lookup", { method: "POST", body: { method: "code", code: st.code.trim(), student_id: st.student?.id } }); st.student = r.student ?? st.student; st.step = 3; } catch (e) { toast(errText(e, "check the code")); }
        st.busy = false; draw(); return;
      }
      case "emailGo": {
        st.busy = true; draw();
        try {
          const r = await api.old<{ request: { id: number; status: string } }>("/api/parent/links/email-request", { method: "POST", body: { student_id: st.student!.id } }); st.request = r.request;
          clearInterval(poll); poll = window.setInterval(async () => { try { const x = await api.old<{ request: { id: number; status: string } }>(`/api/parent/links/email-request/${st.request!.id}`); if (x.request?.status !== "pending") { st.request = x.request; clearInterval(poll); draw(); } } catch { /* next time */ } }, 6000);
        } catch (e) { toast(errText(e, "send the request")); }
        st.busy = false; draw(); return;
      }
      case "cancelEmail": try { if (st.request) await api.old(`/api/parent/links/email-request/${st.request.id}`, { method: "DELETE" }); } catch { /* already gone */ } clearInterval(poll); st.request = null; toast("Request cancelled."); draw(); return;
      case "perm": st.perms[v] = el.getAttribute("aria-checked") !== "true"; draw(); return;
      case "finish": {
        if (!st.consent) { toast("Please confirm the statement first."); return; }
        const body: Record<string, unknown> = { method: st.method, student_id: st.student!.id, relationship: st.rel, phone: st.phone.trim() || null, permissions: st.perms, consent: true };
        if (st.method === "code") body.code = st.code.trim(); else body.request_id = st.request?.id;
        st.busy = true; draw();
        try { const r = await api.old<{ link?: { student_name?: string } }>("/api/parent/links", { method: "POST", body }); st.done = `${r.link?.student_name || st.student!.name}'s account is now linked to yours, and you have both been told. Change what you see any time on My children.`; st.step = 4; celebrate(); await loadLinks(); } catch (e) { toast(errText(e, "link the account")); }
        st.busy = false; draw(); return;
      }
      case "resend": try { await api.old(`/api/parent/links/${v}/resend`, { method: "POST" }); toast("Sent again."); } catch (e) { toast(errText(e, "send it again")); } return;
      case "sure": st.sure = v; draw(); return;
      case "keep": st.sure = ""; draw(); return;
      case "cancelLinkGo": try { await api.old(`/api/parent/links/${v}`, { method: "DELETE" }); await loadLinks(); st.sure = ""; toast("Request cancelled."); draw(); } catch (e) { toast(errText(e, "cancel it")); } return;
    }
  });
}

// ================================================================== Settings
export async function renderParentSettingsWeb(root: HTMLElement, s: Shell) {
  const main = parentFrame(root, s, "settings", "/parent-settings", "Settings");
  const sec = () => (["profile", "notifications", "password", "family", "appearance"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "profile");
  let cur = sec();
  let det = { firstname: "", lastname: "", phone: "" };
  let prefs: { categories: { key: string; desc: string }[]; prefs: Record<string, boolean> } | null = null, kids: Kids | null = null;
  const NAMES: Record<string, string> = { messages: "Messages", goals: "Goals", tutoring: "Private lessons", announcements: "Announcements" };
  const nav: [string, string, string][] = [["profile", "Your details", "profile"], ["notifications", "Notifications", "bell"], ["password", "Password and sign-ins", "lock"], ["family", "Family", "friends"], ["appearance", "Appearance", "settings"]];
  const body = () => {
    if (cur === "appearance") return themeCard();
    if (cur === "notifications") return card("psN", "Notifications", prefs ? `<p class="mu" style="margin: 6px 0">What reaches your notification bell.</p><ul class="rl">${prefs.categories.map((c) => `<li><span class="gr"><b class="bl">${esc(NAMES[c.key] ?? c.key)}</b><span class="mu">${esc(c.desc)}</span></span>${toggle(NAMES[c.key] ?? c.key, prefs!.prefs[c.key] !== false, "pref", c.key)}</li>`).join("")}</ul>` : skLines(3));
    if (cur === "password") return `${card("psPw", "Password", `<form id="psPwForm" class="pfg" style="margin-top: 12px"><label class="lab" style="grid-column: 1 / -1">Current password<input class="tin" type="password" name="current" autocomplete="current-password" required></label><label class="lab">New password<input class="tin" type="password" name="next" autocomplete="new-password" minlength="8" required></label><label class="lab">New password again<input class="tin" type="password" name="again" autocomplete="new-password" minlength="8" required></label><p class="err" id="psPwErr" role="alert" style="grid-column: 1 / -1; margin: 0"></p><div style="grid-column: 1 / -1"><button class="bt">Change password</button></div></form>`)}
${card("psDev", "Other devices", `<p class="mu" style="margin: 6px 0 12px">Sign out every other phone and computer. This one stays signed in.</p><span id="psOut"><button type="button" class="bt q" data-a="out">Sign out other devices</button></span>`)}`;
    if (cur === "family") return card("psF", "Family", kids ? (kids.children.length ? `<ul class="rl">${kids.children.map((c) => `<li>${av(c.name, c.avatar_url, 36)}<span class="gr"><b class="bl">${esc(c.name)}</b><span class="mu">Linked since ${esc(c.linked_since)}</span></span><a class="pill" href="/parent-children?see=${c.id}">What I can see</a></li>`).join("")}</ul>` : `<p class="mu">No child linked yet.</p>`) + `<div class="act2"><a class="bt q" href="/parent-link">Link a child</a></div>` : skLines(3));
    return card("psD", "Your details", `<form id="psDetForm" class="pfg" style="margin-top: 12px"><label class="lab">First name<input class="tin" name="firstname" autocomplete="given-name" value="${esc(det.firstname)}" required></label><label class="lab">Last name<input class="tin" name="lastname" autocomplete="family-name" value="${esc(det.lastname)}" required></label><label class="lab">Email<input class="tin" value="${esc(s.email || "")}" disabled></label><label class="lab">Phone<input class="tin" name="phone" autocomplete="tel" value="${esc(det.phone)}"></label><div style="grid-column: 1 / -1"><button class="bt">Save details</button></div></form>`);
  };
  const draw = () => { main.innerHTML = head("Settings", `${esc(`${det.firstname} ${det.lastname}`.trim() || s.firstname || "")}, parent`) + `<div class="asg"><nav aria-label="Settings sections" class="asn">${nav.map(([k, l, ic]) => `<a href="#${k}"${k === cur ? ' aria-current="page"' : ""}>${ICON(ic)}${l}</a>`).join("")}<a href="/parent-support">${ICON("help")}Help</a><a href="/logout" class="out">${ICON("signout")}Sign out</a></nav><div class="st1">${body()}</div></div>`; };
  loading(main, "Settings", "your settings", "form");
  try { det = { ...det, ...(await api.old<{ details: typeof det }>("/api/profile/details")).details }; } catch { /* the form still shows */ }
  draw();
  const loadSec = async () => {
    if (cur === "notifications" && !prefs) { prefs = await api.old<typeof prefs>("/api/notification-prefs").catch(() => null); draw(); }
    if (cur === "family" && !kids) { kids = await kidsOf().catch(() => null); draw(); }
  };
  void loadSec();
  window.addEventListener("hashchange", () => { cur = sec(); draw(); void loadSec(); });
  main.addEventListener("submit", async (ev) => {
    const f = ev.target as HTMLFormElement; ev.preventDefault();
    const fd: Record<string, string> = {}; f.querySelectorAll<HTMLInputElement>("input[name]").forEach((i) => { fd[i.name] = i.value; });
    if (f.id === "psDetForm") {
      if (!fd.firstname?.trim() || !fd.lastname?.trim()) { toast("First and last name are both needed."); return; }
      try { await api.old("/api/profile/details", { method: "POST", body: { firstname: fd.firstname.trim(), lastname: fd.lastname.trim(), phone: (fd.phone ?? "").trim() } }); det = { firstname: fd.firstname.trim(), lastname: fd.lastname.trim(), phone: (fd.phone ?? "").trim() }; draw(); toast("Details saved."); } catch (e) { toast(errText(e, "save your details")); }
    }
    if (f.id === "psPwForm") {
      if (fd.next !== fd.again) { put("psPwErr", "The two new passwords are different."); return; }
      try { const r = await api.old<{ message?: string }>("/api/account/change-password", { method: "POST", body: { currentPassword: fd.current, newPassword: fd.next } }); f.reset(); put("psPwErr", ""); toast(r.message || "Password changed."); } catch (e) { put("psPwErr", esc(errText(e, "change the password"))); }
    }
  });
  onClick(main, async (a, v, el) => {
    if (a === "theme") { setThemeMode(v as "light" | "dark" | "auto"); draw(); toast("Saved"); return; }
    if (a === "pref" && prefs) { const on = el.getAttribute("aria-checked") !== "true"; try { await api.old("/api/notification-prefs", { method: "POST", body: { [v]: on } }); prefs.prefs[v] = on; el.setAttribute("aria-checked", String(on)); toast("Saved."); } catch (e) { toast(errText(e, "save that")); } }
    if (a === "out") put("psOut", `<button type="button" class="bt" style="background: #C42B2B" data-a="outGo">Yes, sign them out</button> <button type="button" class="tx" data-a="outNo">Keep</button>`);
    if (a === "outNo") put("psOut", `<button type="button" class="bt q" data-a="out">Sign out other devices</button>`);
    if (a === "outGo") { try { await api.old("/api/account/devices/signout-others", { method: "POST" }); toast("Every other device is signed out."); } catch (e) { toast(errText(e, "sign them out")); } put("psOut", `<button type="button" class="bt q" data-a="out">Sign out other devices</button>`); }
  });
}

// ================================================================== Help
type Ticket = { id: number; subject: string; description: string; category: string; status: string; response: string | null; response_date: string | null; created_at: string; new_reply: boolean };
const TCAT: [string, string][] = [["linking", "Linking a child"], ["payments", "A payment"], ["teachers", "A teacher or lesson"], ["progress", "Progress"], ["safety", "Safety"], ["account", "My account"], ["technical", "Something isn't working"], ["other", "Something else"]];
const FAQ: [string, string][] = [
  ["How do I link my child?", "Open Link a child, find your child by name or email, and get a code from them or send a request by email. Your child always agrees to the link."],
  ["Why do I see a lock and \"Hidden\"?", "Your child decides what you can see. Press What I can see on My children to ask for more. They are told and decide."],
  ["When do I pay for private lessons?", "Only after the teacher accepts your request. You pay Eschool, never the teacher. Lessons that aren't taught are given back when lessons end."],
  ["Who marks a goal as reached?", "Eschool measures every goal from your child's work. You only mark the reward as given."],
  ["Can I always message my child?", "Yes. Whatever the rules, a parent can always message and call their child."],
];
export async function renderParentSupportWeb(root: HTMLElement, s: Shell) {
  const q0 = new URLSearchParams(location.search);
  const main = parentFrame(root, s, "help", "/parent-support", "Help");
  let list: Ticket[] = [];
  const st = { tab: q0.has("new") ? "new" : "questions", open: 0, sure: false, busy: false };
  const load = async () => { list = (await api.old<{ complaints: Ticket[] }>("/api/complaints/mine")).complaints ?? []; };
  loading(main, "Help", "help");
  try { await load(); } catch { list = []; }
  const SL: Record<string, [string, "gt" | "ot" | "bt2"]> = { pending: ["Waiting for the team", "ot"], "in-progress": ["The team replied", "bt2"], resolved: ["Solved", "gt"] };
  const draw = () => {
    const t = list.find((x) => x.id === st.open);
    let b = "";
    if (t) {
      const parts = `${t.description}${t.response ? `\n--- Support replied ---\n${t.response}` : ""}`.split(/\n--- (.+?) ---\n/);
      b = back("/parent-support", "Help") + card("hpT", esc(t.subject), `<p style="margin: 6px 0">${tag((SL[t.status] ?? [t.status, "ot"])[0], (SL[t.status] ?? ["", "ot"])[1])} <span class="mu">Ticket ${t.id}, ${esc(when(t.created_at))}</span></p><div class="pthread"><p>${esc(parts[0]).replace(/\n/g, "<br>")}</p>${parts.slice(1).map((x, i) => (i % 2 === 0 ? `<p class="mu" style="margin-top: 12px"><b>${esc(x)}</b></p>` : `<p>${esc(x).replace(/\n/g, "<br>")}</p>`)).join("")}</div>
${t.status !== "resolved" ? `<label class="lab" style="margin-top: 14px">Add a message<textarea class="tin" id="hpAdd" style="height: 70px; padding-top: 8px" maxlength="2000"></textarea></label><div class="act2"><button type="button" class="bt" data-a="add" data-v="${t.id}">Send</button>${st.sure ? `<b>Close the ticket?</b><button type="button" class="bt" data-a="closeGo" data-v="${t.id}">Yes, it's solved</button><button type="button" class="tx" data-a="keep">Keep it open</button>` : `<button type="button" class="bt q" data-a="close">It's solved</button>`}</div>` : ""}`);
    } else {
      const tabs = `<nav class="tbs" role="group" aria-label="Sections">${([["questions", "Common questions"], ["tickets", `My tickets${list.some((x) => x.new_reply) ? " (new reply)" : ""}`], ["new", "Ask the team"]] as [string, string][]).map(([k, l]) => `<button type="button" class="tb" aria-pressed="${st.tab === k}" data-a="tab" data-v="${k}">${l}</button>`).join("")}</nav>`;
      const inner = st.tab === "tickets" ? card("hpL", "My tickets", list.length ? `<ul class="rl">${list.map((x) => `<li><span class="gr"><b class="bl">${esc(x.subject)}</b><span class="mu">Ticket ${x.id}, ${esc(when(x.created_at))}${x.new_reply ? ", new reply" : ""}</span></span>${tag((SL[x.status] ?? [x.status, "ot"])[0], (SL[x.status] ?? ["", "ot"])[1])}<button type="button" class="pill" data-a="open" data-v="${x.id}">Open</button></li>`).join("")}</ul>` : `<p class="mu">No tickets. Ask the team if something isn't right.</p>`)
        : st.tab === "new" ? card("hpN", "Ask the team", `<form id="hpForm" class="pfg" style="margin-top: 12px"><label class="lab">It's about${sel("hpCat", "It's about", TCAT, "linking").replace('class="inp"', 'class="tin"')}</label><label class="lab">Subject<input class="tin" id="hpSubj" maxlength="120" required></label><label class="lab" style="grid-column: 1 / -1">What happened?<textarea class="tin" id="hpMsg" style="height: 110px; padding-top: 8px" maxlength="4000" required></textarea></label><div style="grid-column: 1 / -1"><button class="bt"${st.busy ? " disabled" : ""}>Send to the team</button></div></form><p class="mu" style="margin-top: 10px">Never send passwords, PINs or full card numbers.</p>`)
          : card("hpQ", "Common questions", `<div class="pfaq">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p class="mu">${esc(a)}</p></details>`).join("")}</div>`);
      b = head("Help", "Answers for parents, and the Eschool team when you need them.") + tabs + `<div class="gm" style="display: grid"><div class="st1">${inner}</div><aside class="st1">${card("hpC", "Contact the team", `<p class="mu" style="margin: 6px 0 12px">The team usually replies within a day.</p><button type="button" class="bt" data-a="tab" data-v="new">Ask the team</button>`)}</aside></div>`;
    }
    main.innerHTML = b;
  };
  draw();
  main.addEventListener("submit", async (ev) => {
    if ((ev.target as HTMLElement).id !== "hpForm") return; ev.preventDefault();
    const subject = val("hpSubj").trim(), description = val("hpMsg").trim();
    if (!subject || description.length < 10) { toast("Write a subject and at least 10 letters about what happened."); return; }
    st.busy = true; draw();
    try { const r = await api.old<{ complaint?: { id: number } }>("/api/complaints", { method: "POST", body: { category: val("hpCat") || "other", subject, description } }); await load(); st.tab = "tickets"; st.open = r.complaint?.id ?? 0; toast("Sent. The team will reply here."); } catch (e) { toast(errText(e, "send it")); }
    st.busy = false; draw();
  });
  onClick(main, async (a, v) => {
    if (a === "tab") { st.tab = v; st.open = 0; draw(); }
    if (a === "open") { st.open = Number(v); st.sure = false; draw(); void api.old(`/api/complaints/${v}/seen`, { method: "POST" }).catch(() => {}); }
    if (a === "close") { st.sure = true; draw(); }
    if (a === "keep") { st.sure = false; draw(); }
    if (a === "add") { const text = val("hpAdd").trim(); if (!text) return; try { await api.old(`/api/complaints/${v}/add`, { method: "POST", body: { text } }); await load(); toast("Sent."); draw(); } catch (e) { toast(errText(e, "send it")); } }
    if (a === "closeGo") { try { await api.old(`/api/complaints/${v}/close`, { method: "POST" }); await load(); st.sure = false; toast("Ticket closed."); draw(); } catch (e) { toast(errText(e, "close it")); } }
  });
}
