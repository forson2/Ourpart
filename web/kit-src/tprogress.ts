// Progress on the teacher website, drawn as the teacher design's screens: Overview (Web-Progress), Learners
// (Web-Progress-learners), Lessons (Web-Progress-lessons), Live classes (Web-Progress-live), Money (Web-Progress-money)
// and the empty page (Web-Progress-empty). Same numbers as the app (/api/teacher/analytics?range=), in KES.
//   /teacher-progress?tab=overview | learners | lessons | live | money
import { money, plural } from "@/lib/teacher";

import { api, type Shell } from "./api";
import { IC, card, failPage, head, onAct } from "./licons";
import { subject } from "./tdash";
import { teacherFrame } from "./tframe";
import { chips, downloadCsv, row, tabs, tag, tile, whenT } from "./tshared";
import { esc } from "./ui";

type Metric = "earnings" | "lessons" | "requests" | "lessons_paid" | "live_viewers";
type Totals = Record<Metric | "hours", number>;
type Learner = { name: string; subject: string; self_paid: boolean; paid: number; taught: number; booked: number; left: number; status: string };
type LiveC = { title: string; start: string; minutes: number; state: string; viewers: number; peak: number; chat: number };
type Data = {
  labels: string[]; unit: "day" | "week" | "month"; totals: Totals; prev: Totals; series: Record<Metric, number[]>; prev_series: Record<Metric, number[]>; heatmap: number[][];
  teaching: { active_learners: number; requests: number; waiting_payment: number; pending_amount: number; attendance: number | null; earned_total: number; learners: Learner[]; payers: { parents: number; learners: number } };
  live: { held_period: number; avg_viewers: number | null; classes: LiveC[] };
  audience: { grades: { name: string; count: number }[]; countries: { name: string; count: number }[] };
  reviews: { avg: number; ratings: number };
};
const METRICS: [Metric, string, boolean][] = [["earnings", "Earnings", true], ["lessons", "Lessons taught", false], ["requests", "New requests", false], ["lessons_paid", "Lessons paid for", false], ["live_viewers", "Live viewers", false]];
const P = { d: null as Data | null, year: null as Data | null, metric: "earnings" as Metric, cmp: true, tab: "overview" };
const k1 = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(Math.round(n)));
const SH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const label = (s: string, unit: Data["unit"]) => { const [, m, d] = s.split("-").map(Number); return unit === "month" ? SH[m - 1] : `${d} ${SH[m - 1]}`; };
const BANDS: [string, number, number][] = [["6 to 9", 6, 9], ["9 to 12", 9, 12], ["12 to 3", 12, 15], ["3 to 5", 15, 17], ["5 to 10", 17, 22]];
const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export async function renderTeacherProgressWeb(root: HTMLElement, s: Shell) {
  const q = new URLSearchParams(location.search);
  P.tab = ["learners", "lessons", "live", "money"].includes(q.get("tab") || "") ? q.get("tab")! : "overview";
  const main = teacherFrame(root, s, "progress", "/teacher-progress", "Progress");
  main.innerHTML = `<p class="mu" aria-live="polite" style="margin-top: 12px">Loading your numbers…</p>`;
  try {
    [P.d, P.year] = await Promise.all([api.old<Data>("/api/teacher/analytics?range=30"), api.old<Data>("/api/teacher/analytics?range=365").catch(() => null)]);
  } catch (e) { failPage(main, "Progress", e); return; }
  draw(main);
  onAct(main, (a, v) => {
    if (a === "tab") { P.tab = v; history.replaceState(null, "", v === "overview" ? "/teacher-progress" : `/teacher-progress?tab=${v}`); draw(main); }
    else if (a === "m") { P.metric = v as Metric; draw(main); }
    else if (a === "cmp") { P.cmp = !P.cmp; draw(main); }
    else if (a === "dl") download();
  });
}

function isEmpty(d: Data) {
  return !d.teaching.learners.length && !d.live.classes.length && !d.teaching.earned_total && !Object.values(d.totals).some(Boolean);
}
function draw(main: HTMLElement) {
  const d = P.d!;
  const top = head("Progress", "Your teaching, learners and money in one place.", isEmpty(d) ? "" : `<button type="button" class="bt q" data-a="dl">${IC("download", 16)}Download</button>`);
  if (isEmpty(d)) {
    main.innerHTML = `${top}<div class="gm"><div class="st1"><section class="card"><h2 style="font-size: 17px; margin-bottom: 6px">Your numbers start with your first learner</h2><p class="mu" style="margin-bottom: 14px">Earnings, lessons, live classes and reviews show here as you teach.</p><ul class="rl">
<li>${tile("#EEF1FD", IC("users", 16).replace("<svg", '<svg style="color: #3451D9"'), 34)}<span class="gr"><b>Answer requests</b><span class="mu bl">Families who want lessons ask you first.</span></span><a class="bt q" href="/teacher-requests">Requests</a></li>
<li>${tile("#EEF1FD", IC("video", 16).replace("<svg", '<svg style="color: #3451D9"'), 34)}<span class="gr"><b>Teach a live class</b><span class="mu bl">Up to 30 learners watch at once.</span></span><a class="bt q" href="/teacher-live?plan=1">Plan a class</a></li>
<li>${tile("#EEF1FD", IC("edit", 16).replace("<svg", '<svg style="color: #3451D9"'), 34)}<span class="gr"><b>Finish your profile</b><span class="mu bl">Families read it before they ask.</span></span><a class="bt q" href="/teacher-profile">Profile</a></li></ul></section></div>
<aside class="st1">${card("pgE", "What you’ll see", `<p class="mu">What you earned each month after Eschool’s 15%, when you teach most, who pays you and where your learners are.</p>`)}</aside></div>`;
    return;
  }
  const T: [string, string][] = [["overview", "Overview"], ["learners", "Learners"], ["lessons", "Lessons"], ["live", "Live classes"], ["money", "Money"]];
  const body = P.tab === "learners" ? learners(d) : P.tab === "lessons" ? lessons(d) : P.tab === "live" ? live(d) : P.tab === "money" ? moneyTab(d) : overview(d);
  main.innerHTML = `${top}${tabs(T, P.tab)}${body}`;
}

// four bars: the 30 days in weeks, against the 30 days before
function bars(d: Data) {
  const s = d.series[P.metric] ?? [], p = d.prev_series[P.metric] ?? [];
  const n = 4, size = Math.ceil(s.length / n) || 1;
  const grp = (xs: number[]) => Array.from({ length: n }, (_, i) => xs.slice(i * size, (i + 1) * size).reduce((t, v) => t + (v || 0), 0));
  const a = grp(s), b = grp(p);
  const max = Math.max(1, ...a, ...(P.cmp ? b : []));
  return `<div class="bch">${a.map((v, i) => {
    const from = d.labels[i * size], to = d.labels[Math.min(d.labels.length - 1, (i + 1) * size - 1)];
    return `<div><b style="font-size: 12.5px">${k1(v)}</b><span class="pr2">${P.cmp ? `<i style="height: ${Math.round((b[i] / max) * 150)}px; background: #CBD3EA" title="Before: ${k1(b[i])}"></i>` : ""}<i style="height: ${Math.max(2, Math.round((v / max) * 150))}px; background: #4361EE"></i></span><span class="mu" style="margin-top: 6px">${from ? `${label(from, d.unit)} to ${label(to, d.unit)}` : ""}</span></div>`;
  }).join("")}</div>`;
}
function heat(d: Data) {
  const cells = d.heatmap.map((r) => BANDS.map(([, a, z]) => r.slice(a, z).reduce((t, v) => t + (v || 0), 0)));
  const max = Math.max(0, ...cells.flat());
  let best = [0, 0, 0];
  cells.forEach((r, i) => r.forEach((v, j) => { if (v > best[0]) best = [v, i, j]; }));
  const col = (v: number) => (!v || !max ? ["#F3F5FA", "#191E33"] : v / max > 0.66 ? ["#4361EE", "#fff"] : v / max > 0.33 ? ["#A9B8F7", "#191E33"] : ["#DDE4FD", "#191E33"]);
  const say = max ? `${WD[best[1]]}s from ${BANDS[best[2]][0]} are busiest` : "No lessons yet";
  return `<div class="hm7" role="img" aria-label="${say}"><span></span>${BANDS.map(([t]) => `<span class="mu">${t}</span>`).join("")}${cells.map((r, i) => `<span class="mu" style="line-height: 32px; text-align: left">${WD[i]}</span>${r.map((v) => { const [bg, c] = col(v); return `<i style="background: ${bg}; color: ${c}">${v || ""}</i>`; }).join("")}`).join("")}</div>`;
}
function payers(d: Data) {
  const pa = d.teaching.payers.parents || 0, le = d.teaching.payers.learners || 0, t = pa + le;
  if (!t) return `<p class="mu">No confirmed payments yet.</p>`;
  const li = (n: string, v: number) => { const pc = Math.round((v / t) * 100); return `<li><span class="gr"><span class="hb"><b>${n}</b><span class="mu">${pc}%</span></span><span class="bar" style="align-self: stretch" role="img" aria-label="${pc} percent"><i style="width: ${pc}%; background: #4361EE"></i></span><span class="mu bl" style="margin-top: 5px">${money(v)}</span></span></li>`; };
  return `<ul class="rl">${li("Parents", pa)}${li("Learners themselves", le)}</ul>`;
}
function grades(d: Data) {
  const g = d.audience.grades.slice(0, 6);
  if (!g.length) return `<p class="mu">Shows once you have learners.</p>`;
  const max = Math.max(...g.map((x) => x.count));
  return `<ul class="rl">${g.map((x) => `<li style="min-height: 0; padding: 9px 0"><span style="width: 66px">${esc(x.name)}</span><span class="gr"><span class="bar" style="align-self: stretch" role="img" aria-label="${Math.round((x.count / max) * 100)} percent"><i style="width: ${(x.count / max) * 100}%; background: #4361EE"></i></span></span><b style="width: 24px; text-align: right">${x.count}</b></li>`).join("")}</ul><p class="mu" style="margin-top: 8px">All ${plural(g.reduce((t, x) => t + x.count, 0), "learner")} you have taught.</p>`;
}
function overview(d: Data) {
  const [, name, isMoney] = METRICS.find(([k]) => k === P.metric)!;
  const v = d.totals[P.metric] || 0, b = d.prev[P.metric] || 0;
  const ch = b ? Math.round(((v - b) / b) * 100) : v ? 100 : 0;
  const fmt = (n: number) => (isMoney ? money(n) : n.toLocaleString("en-KE"));
  const e = d.totals.earnings || 0, eb = d.prev.earnings || 0;
  const best = (() => { let m = [0, 0, 0]; d.heatmap.forEach((r, i) => r.forEach((x, h) => { if (x > m[0]) m = [x, i, h]; })); return m[0] ? `Best time: ${m[2] % 12 || 12} ${m[2] < 12 ? "am" : "pm"}` : ""; })();
  const tips = [
    e || eb ? [IC("card", 16), eb ? `${Math.abs(Math.round(((e - eb) / eb) * 100))}% ${e >= eb ? "more" : "less"} earned` : `${money(e)} earned`, "Than the 30 days before"] : null,
    best ? [IC("clock", 16), best, "When most of your lessons are"] : null,
    [IC("mail", 16), plural(d.totals.requests || 0, "new request"), `${d.teaching.requests || 0} still waiting`],
  ].filter(Boolean) as string[][];
  return `<div class="gm"><div class="st1"><section class="card" aria-labelledby="ot"><div class="hb"><h2 id="ot">Last 30 days</h2><button type="button" class="tx" data-a="cmp">${P.cmp ? "Hide the 30 days before" : "Show the 30 days before"}</button></div>
${chips(METRICS.map(([k, t]) => [k, t] as [string, string]), P.metric, "m", "Number")}
<p style="display: flex; align-items: baseline; gap: 10px; margin-top: 16px"><b style="font-size: 26px; line-height: 32px; font-weight: 650">${fmt(v)}</b>${b || v ? tag(`${ch >= 0 ? "+" : ""}${ch}%`, ch >= 0 ? "gt" : "rt") : ""}<span class="mu">Before: ${fmt(b)}</span></p>
${bars(d)}<p class="mu" style="margin-top: 12px">Blue is these 30 days.${P.cmp ? " Grey is the 30 days before." : ""} ${esc(name)}.</p></section>
${card("pgW", "When you teach most", `${heat(P.year ?? d)}<p class="mu" style="margin-top: 10px">Lessons in the last 12 months, East Africa time.</p>`)}</div>
<aside class="st1">${card("pgK", "Worth knowing", `<ul class="rl">${tips.map(([i, b2, m]) => `<li>${tile("#EEF1FD", i.replace("<svg", '<svg style="color: #3451D9"'), 32)}<span class="gr"><b>${esc(b2)}</b><span class="mu bl">${esc(m)}</span></span></li>`).join("")}</ul>`)}
${card("pgPay", "Who pays you", payers(P.year ?? d), `<a class="tx" href="/teacher-parent?tab=pay">Payments</a>`)}${card("pgG", "Where your learners are", grades(d))}</aside></div>`;
}
function learners(d: Data) {
  const ls = d.teaching.learners;
  const st = (l: Learner) => (l.status === "accepted" ? tag("Waiting to pay") : l.left > 0 ? `<a class="tag nt2" href="/teacher-parent?book=0" style="text-decoration: none">Book ${l.left}</a>` : l.status === "active" ? tag("All booked", "gt") : tag("Ended"));
  return `<div class="gm"><div class="st1">${card("plL", "Your learners", ls.length ? `<ul class="rl">${ls.map((l) => { const sj = subject(l.subject); return `<li>${tile(sj.color, sj.icon)}<span class="gr"><b>${esc(l.name)}</b><span class="mu bl">${esc(l.subject)}, ${l.self_paid ? "pays themselves" : "parent pays"}</span></span><span class="mu">${l.paid} paid</span>${st(l)}</li>`; }).join("")}</ul>` : `<p class="mu">No learners in these 30 days.</p>`, `<a class="tx" href="/teacher-parent?tab=learners">Open</a>`)}</div>
<aside class="st1">${card("plG", "Where your learners are", grades(d))}</aside></div>`;
}
function lessons(d: Data) {
  const t = d.totals;
  return `<div class="gm"><div class="st1">${card("plW", "When you teach", `${heat(P.year ?? d)}<p class="mu" style="margin-top: 10px">Lessons in the last 12 months, East Africa time.</p>`)}</div>
<aside class="st1">${card("plN", "Last 30 days", `<ul class="rl">${row("Taught", String(t.lessons || 0))}${row("Hours", String(Math.round((t.hours || 0) * 10) / 10))}${row("Held as booked", d.teaching.attendance == null ? "New" : `${Math.round(d.teaching.attendance)}%`)}${row("New requests", String(t.requests || 0))}</ul>`)}
${card("plR", "Requests waiting", d.teaching.requests ? `<p class="mu" style="margin-bottom: 12px">${plural(d.teaching.requests, "family is", "families are")} waiting for your answer.</p><a class="bt q" href="/teacher-requests">Answer</a>` : `<p class="mu">Nobody is waiting.</p>`)}</aside></div>`;
}
function live(d: Data) {
  const cs = (P.year ?? d).live.classes.filter((c) => c.state === "ended" || c.viewers);
  const next = (P.year ?? d).live.classes.find((c) => c.state !== "ended" && Date.parse(c.start) + c.minutes * 60000 > Date.now());
  const joined = d.totals.live_viewers || 0, before = d.prev.live_viewers || 0;
  return `<div class="gm"><div class="st1">${card("pvH", "Class history", cs.length ? `<div class="tbw"><table class="tbl"><thead><tr><th>Class</th><th>Date</th><th>Joined</th><th>Most at once</th><th>Messages</th></tr></thead><tbody>${cs.map((c) => `<tr><td><b>${esc(c.title)}</b></td><td class="mu">${esc(whenT(c.start, false))}</td><td>${c.viewers}</td><td>${c.peak}</td><td>${c.chat}</td></tr>`).join("")}</tbody></table></div>` : `<p class="mu">No live classes in the last 12 months.</p>`)}</div>
<aside class="st1">${card("pvN", "Your live classes", `<ul class="rl">${row("Taught", String(cs.length))}${row("Joined, 30 days", String(joined))}${row("Before that", String(before))}</ul>`)}
${card("pvX", "Next one", next ? `<p><b class="bl">${esc(next.title)}</b><span class="mu">${esc(whenT(next.start))}</span></p><a class="bt" style="margin-top: 12px" href="/teacher-live">${IC("video", 16)}Open studio</a>` : `<p class="mu" style="margin-bottom: 12px">Nothing planned.</p><a class="bt q" href="/teacher-live?plan=1">Plan a class</a>`)}</aside></div>`;
}
function moneyTab(d: Data) {
  const y = P.year;
  let months: { l: string; v: number }[] = [];
  if (y && y.unit === "month") months = y.labels.map((l, i) => ({ l: label(l, "month"), v: y.series.earnings[i] || 0 })).slice(-4);
  const max = Math.max(1, ...months.map((m) => m.v));
  const chart = months.length ? `<div class="bch">${months.map((m, i) => `<div><b style="font-size: 12.5px">${money(Math.round(m.v * 0.85))}</b><span class="pr2"><i style="height: ${Math.max(2, Math.round((m.v / max) * 150))}px; background: ${i === months.length - 1 ? "#4361EE" : "#B7C3F5"}"></i></span><span class="mu" style="margin-top: 6px">${m.l}</span></div>`).join("")}</div><p class="mu" style="margin-top: 12px">After Eschool’s 15%. This month so far.</p>` : `<p class="mu">Shows once families pay for lessons.</p>`;
  return `<div class="gm"><div class="st1">${card("pmM", "Your pay each month", chart, `<a class="tx" href="/teacher-settings?s=earnings">Pay history</a>`)}</div>
<aside class="st1">${card("pmW", "Who pays you", payers(y ?? d))}${card("pmR", "Reviews", d.reviews.ratings ? `<p><b style="font-size: 26px">${d.reviews.avg.toFixed(1)}</b> <span class="mu">${plural(d.reviews.ratings, "rating")}</span></p>` : `<p class="mu">No ratings yet.</p>`, `<a class="tx" href="/teacher-profile?tab=reviews">Reply</a>`)}
${card("pmP", "Being checked", `<p><b style="font-size: 20px">${money(d.teaching.pending_amount || 0)}</b></p><p class="mu">Payments Eschool is still checking.</p>`, `<a class="tx" href="/teacher-parent?tab=pay">Payments</a>`)}</aside></div>`;
}
function download() {
  const d = P.d!;
  const rows: (string | number)[][] = [["Date", ...METRICS.map(([, t]) => t)]];
  d.labels.forEach((l, i) => rows.push([l, ...METRICS.map(([k]) => d.series[k]?.[i] ?? 0)]));
  rows.push([]); rows.push(["Learner", "Subject", "Paid", "Taught", "Booked", "Left", "Status"]);
  d.teaching.learners.forEach((l) => rows.push([l.name, l.subject, l.paid, l.taught, l.booked, l.left, l.status]));
  downloadCsv(`eschool-progress-${d.labels[d.labels.length - 1] || "30-days"}.csv`, rows);
}
