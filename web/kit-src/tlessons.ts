// Private lessons on the teacher website, drawn as the teacher design's screens: My learners (Web-Learners), a learner
// (Web-Learner-profile), stop teaching (Web-Stop-teaching), Lessons (Web-Lessons), a lesson report (Web-Lesson-notes),
// cancelling a lesson (Web-Lesson-cancel), booking one (Web-Book-lesson), lesson details (Web-Lesson-details),
// "From request to payday" (Web-Lessons-how) and Payments (Web-Payments). Same data as the app (/api/tutoring/teacher,
// /api/tutor-profile, /api/teacher/payout-info).
// The rules: Eschool marks a lesson as taught from the Eschool call (no "Mark as taught" button); lessons happen only in
// Eschool calls; money is in KES with its status; families pay Eschool, which keeps 15% and pays on the 1st; cancelling
// and stopping need a second tap, and stopping needs a reason.
//   /teacher-parent?tab=learners | lessons | pay      ?l=<id>[&tab=notes|badges]  ?stop=<id>  ?book=<id>
//   ?report=<lesson>  ?cancel=<lesson>  ?details=1  ?how=1
import { skLines, skeleton } from "../src/lib/skeleton";
import { LENGTHS, LESSON_MAX, LESSON_MIN, dt, listOf, money, plural, until, type Eng, type Profile, type Session } from "@/lib/teacher";

import { api, type Shell } from "./api";
import { IC, avatar, back, card, errMsg, failPage, head, none2, onAct } from "./licons";
import { subject } from "./tdash";
import { teacherFrame, toast } from "./tframe";
import { calls, chips, dayEAT, kpis, later, local, row, tabs, tag, takeLater, tile, whenT } from "./tshared";
import { esc } from "./ui";

const SHARE = 0.15;
const T = { eng: [] as Eng[], prof: {} as Profile, me: 0, sure: "" };
type Main = HTMLElement;
const Q = () => new URLSearchParams(location.search);
const go = (to: string) => { location.href = to; };
const first = (e: Eng) => e.child?.first_name || (e.child?.name || "").split(" ")[0] || "the learner";
const his = (e: Eng) => `${first(e)}’s`;
const payer = (e: Eng) => (e.self_paid || !e.parent?.name || e.parent.id === e.child?.id ? null : e.parent);
const live = () => T.eng.filter((e) => e.status === "active" || e.status === "accepted");
const sessions = () => T.eng.flatMap((e) => (e.sessions ?? []).map((s) => ({ s, e })));
const end = (s: Session) => (dt(s.starts_at)?.getTime() ?? 0) + (s.minutes || 60) * 60000;
const isUpcoming = (s: Session) => s.status === "scheduled" && end(s) > Date.now();
const needsReport = (s: Session) => !s.teacher_notes && (s.status === "completed" || s.status === "review" || (s.status === "scheduled" && end(s) <= Date.now()));
const canJoin = (s: Session) => s.status === "scheduled" && (dt(s.starts_at)?.getTime() ?? 0) - 15 * 60000 <= Date.now() && end(s) > Date.now();
const kes = (n: number) => money(Math.round(n));
const rateOf = (e: Eng) => Number(e.rate ?? T.prof.rate ?? 0);

function status(s: Session): [string, "" | "gt" | "rt" | "nt2"] {
  if (s.status === "completed") return ["Taught", "gt"];
  if (s.status === "missed") return ["Not taught", "rt"];
  if (s.status === "cancelled") return ["Cancelled", ""];
  if (s.status === "review" || (s.status === "scheduled" && end(s) <= Date.now())) return ["Being checked", ""];
  return ["Booked", "nt2"];
}
function sure(key: string, label: string, again: string) {
  if (T.sure === key) { T.sure = ""; return true; }
  T.sure = key;
  const b = document.querySelector<HTMLButtonElement>(`[data-sure="${key}"]`);
  if (b) b.textContent = again;
  toast(`${label} Tap again to be sure.`);
  return false;
}
async function load() {
  const [t, p] = await Promise.all([
    api.old<{ engagements: Eng[] }>("/api/tutoring/teacher"),
    api.old<{ profile?: Profile }>("/api/tutor-profile").catch(() => ({ profile: {} as Profile })),
  ]);
  T.eng = t.engagements ?? [];
  T.prof = p.profile ?? {};
}

export async function renderTeacherLessonsWeb(root: HTMLElement, s: Shell) {
  const q = Q();
  const hash = location.hash.replace("#", "");
  let tab = q.get("tab") || (["learners", "lessons", "pay"].includes(hash) ? hash : "") || "learners";
  if (q.get("report") || q.get("cancel") || q.get("book") !== null || q.get("how")) tab = "lessons";
  if (q.get("l") || q.get("stop")) tab = "learners";
  if (q.get("details")) tab = "lessons";
  const active = tab === "pay" ? "payments" : tab === "lessons" ? "lessons" : "learners";
  const label = tab === "pay" ? "Payments" : tab === "lessons" ? "Lessons" : "My learners";
  const main = teacherFrame(root, s, active, `/teacher-parent?tab=${tab}`, label);
  T.me = Number(s.user_id);
  main.innerHTML = skeleton("split");
  try { await load(); } catch (e) { failPage(main, label, e); return; }
  const t0 = takeLater(); if (t0) toast(t0);
  const id = (k: string) => Number(q.get(k) || 0);
  if (q.get("l")) return learnerPage(main, id("l"), q.get("tab") || "lessons");
  if (q.get("stop")) return stopPage(main, id("stop"));
  if (q.get("book") !== null) return bookPage(main, id("book"));
  if (q.get("report")) return reportPage(main, id("report"));
  if (q.get("cancel")) return cancelPage(main, id("cancel"));
  if (q.get("details")) return detailsPage(main);
  if (q.get("how")) return howPage(main);
  if (tab === "pay") return payPage(main);
  if (tab === "lessons") return lessonsPage(main, q.get("show") || "open");
  return learnersPage(main);
}

// ---------------------------------------------------------------- My learners
function blocks(e: Eng) {
  const c = subject(e.subject).color;
  const ss = e.sessions ?? [];
  const taught = ss.filter((x) => x.status === "completed").length;
  const checking = ss.filter((x) => x.status === "review" || x.status === "missed").length;
  const booked = e.sessions_booked || 0, left = e.sessions_left || 0;
  const bits = [...Array(taught).fill(c), ...Array(checking).fill("#E0A93B"), ...Array(booked).fill("#9FB0F5"), ...Array(left).fill("#E1E5EF")];
  const words = [taught && `${taught} taught`, checking && `${checking} checking`, booked && `${booked} booked`, left && `${left} to book`].filter(Boolean).join(", ");
  return { html: `<div class="les" role="img" aria-label="${esc(words || "No lessons paid yet")}">${(bits.length ? bits : Array(4).fill("#E1E5EF")).map((b) => `<i style="background: ${b}"></i>`).join("")}</div>`, words };
}
const waiting = (e: Eng) => e.status === "accepted" || (e.payments ?? []).some((p) => p.status === "pending");
function learnerCard(e: Eng) {
  const sj = subject(e.subject);
  const b = blocks(e);
  const p = payer(e);
  const paid = e.sessions_paid || 0;
  const pays = e.status === "accepted" ? `You can book as soon as the payment is confirmed<br>${p ? esc(p.name) : "They pay"}, ${kes(rateOf(e))} a lesson`
    : p ? `${esc(p.name)} pays ${kes(rateOf(e))}` : `Pays ${kes(rateOf(e))} ${e.child?.first_name ? "themselves" : ""}`;
  const action = e.status === "accepted" ? `<span class="mu" style="flex: 1; align-self: center">Not paid yet</span>`
    : e.sessions_left > 0 ? `<a class="bt" style="flex: 1" href="/teacher-parent?book=${e.id}">Book 1 lesson</a>`
      : `<span class="mu" style="flex: 1; align-self: center">All lessons booked</span>`;
  const msgTo = p?.id || e.child?.id;
  return `<section class="card col" style="height: 100%" aria-label="${esc(e.child.name)}"><div style="display: flex; align-items: center; gap: 12px">${tile(sj.color, sj.icon)}<span class="gr"><a href="/teacher-parent?l=${e.id}" style="color: #191E33; text-decoration: none; font-weight: 600; font-size: 15px">${esc(e.child.name)}</a><span class="mu bl">${esc(e.subject)}</span></span>${e.status === "accepted" ? tag("Waiting to pay") : tag(`${paid} paid`, "nt2")}</div>
${b.html}<p class="mu" style="min-height: 34px">${esc(b.words || "No paid lessons yet")}</p><p class="mu" style="margin-bottom: 14px">${pays}</p>
<div style="display: flex; gap: 8px; margin-top: auto">${action}<a class="bt q" style="width: 40px; padding: 0" href="/teacher-messages?u=${msgTo}" aria-label="Message about ${esc(e.child.name)}">${IC("chat", 17)}</a></div></section>`;
}
function learnersPage(main: Main) {
  let f = "all", q = "";
  const draw = () => {
    const all = live();
    const list = all.filter((e) => (f === "all" || (f === "book" && e.status === "active" && e.sessions_left > 0) || (f === "booked" && e.status === "active" && e.sessions_left === 0) || (f === "wait" && waiting(e)))
      && (!q || `${e.child.name} ${e.subject} ${e.parent?.name || ""}`.toLowerCase().includes(q.toLowerCase())));
    const grid = document.getElementById("lnGrid");
    const html = !all.length ? none2("learners", "No learners yet", "When a family asks for lessons and you accept, they show here with the lessons they have left.", `<a class="bt" href="/teacher-requests">See requests</a>`)
      : list.length ? `<div class="g3p eqh">${list.map(learnerCard).join("")}</div><p class="mu" style="margin-top: 14px">Each block is one paid lesson: taught in the subject colour, booked in light blue, still to book in grey.</p>`
        : `<p class="mu card">No learners match. Try another filter.</p>`;
    if (grid) { grid.innerHTML = html; document.getElementById("lnC")!.textContent = plural(list.length, "learner"); document.querySelector(".chs")!.outerHTML = filters(); return; }
    main.innerHTML = `${head("My learners", "Everyone you teach privately, and the lessons they have left.", `<label class="fld" style="flex: 0 1 260px">${IC("search", 16)}<input type="search" id="lnQ" aria-label="Find a learner" placeholder="Name or subject" autocomplete="off"></label>`)}
<div class="hb" style="margin-bottom: 16px">${filters()}<span class="mu" id="lnC">${plural(list.length, "learner")}</span></div><div id="lnGrid">${html}</div>`;
  };
  const filters = () => chips([["all", "All"], ["book", "To book"], ["booked", "All booked"], ["wait", "Waiting to pay"]], f, "f");
  draw();
  main.addEventListener("input", (ev) => { const t = ev.target as HTMLInputElement; if (t.id === "lnQ") { q = t.value; draw(); } });
  onAct(main, (a, v) => { if (a === "f") { f = v; draw(); } });
}

// ---------------------------------------------------------------- a learner
async function learnerPage(main: Main, id: number, tab: string) {
  const e = T.eng.find((x) => x.id === id);
  if (!e) { main.innerHTML = `${back("/teacher-parent?tab=learners", "My learners")}${none2("learners", "Learner not found", "These lessons may have ended.", `<a class="bt" href="/teacher-parent?tab=learners">My learners</a>`)}`; return; }
  const ss = [...(e.sessions ?? [])].sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  const next = ss.filter(isUpcoming).sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
  const p = payer(e);
  const sj = subject(e.subject);
  const closed = !["active", "accepted"].includes(e.status);
  const lessonsTab = () => (ss.length ? `<div class="tbw"><table class="tbl"><thead><tr><th>Lesson</th><th>When</th><th>Status</th><th><span class="sr">Action</span></th></tr></thead><tbody>${ss.map((x) => {
    const [t, tone] = status(x);
    const act = isUpcoming(x) ? `<a class="bt q" style="min-height: 32px; padding: 0 10px" href="/teacher-parent?cancel=${x.id}">Cancel</a>`
      : ["completed", "review", "scheduled"].includes(x.status) ? `<a class="bt q" style="min-height: 32px; padding: 0 10px" href="/teacher-parent?report=${x.id}">${x.teacher_notes ? "Report" : "Add notes"}</a>` : "";
    return `<tr><td><b>${esc(x.topic || e.subject)}</b></td><td class="mu">${esc(whenT(x.starts_at))}</td><td>${tag(t, tone)}</td><td style="text-align: right">${act}</td></tr>`;
  }).join("")}</tbody></table></div>` : `<p class="mu">No lessons yet.${e.sessions_left > 0 ? ` <a class="tx" href="/teacher-parent?book=${e.id}">Book the first one</a>` : ""}</p>`);
  const notesTab = () => `<label class="lab" for="pvN">Only you can see these notes. They are kept in this browser.</label><textarea class="tin" id="pvN" rows="7" maxlength="2000" placeholder="What ${esc(first(e))} finds hard, what to cover next…">${esc(local.get(`esTNotes:${e.id}`, ""))}</textarea><div class="act2"><button type="button" class="bt" data-a="saveN">Save notes</button></div>`;
  let lp: { achievements?: { title: string; unlocked: boolean; tier_label?: string; description?: string; color?: string }[]; stats?: { level?: number } } | null = null;
  try { lp = await api.old(`/api/users/${e.child.id}/learner-profile`); } catch { lp = null; }
  const badgesTab = () => {
    const got = (lp?.achievements ?? []).filter((b) => b.unlocked);
    if (!lp) return `<p class="mu" style="display: flex; gap: 8px; align-items: center">${IC("lock", 15)}<b style="color: #191E33">Not shared</b> ${esc(first(e))} keeps badges private.</p>`;
    return got.length ? `<ul class="rl">${got.map((b) => `<li>${tile(b.color || "#4361EE", IC("star", 16), 34)}<span class="gr"><b>${esc(b.title)}</b><span class="mu bl">${esc(b.tier_label || b.description || "")}</span></span></li>`).join("")}</ul>` : `<p class="mu">No badges yet.</p>`;
  };
  const level = lp?.stats?.level;
  const since = e.responded_at || e.created_at;
  const T2: [string, string][] = [["lessons", "Lessons"], ["notes", "My notes"], ["badges", "Badges"]];
  const draw = () => {
    main.innerHTML = `${back("/teacher-parent?tab=learners", "My learners")}
<section class="card" style="flex-direction: row; display: flex; align-items: center; gap: 18px; flex-wrap: wrap">${avatar(e.child.name, e.child.avatar_url, 64)}<span class="gr"><h1 style="font-size: 22px">${esc(e.child.name)}</h1><span class="mu bl">${level ? `Level ${level}. ` : ""}${esc(e.subject)} since ${esc(whenT(since, false))}.</span><span style="display: flex; gap: 6px; margin-top: 6px">${closed ? tag("Lessons ended") : tag("Learns with you", "gt")}${tag(e.subject)}</span></span>
<span style="display: flex; flex-direction: column; align-items: flex-end; gap: 8px">${next ? `<span class="mu">Next lesson: ${esc(whenT(next.starts_at))}</span>` : ""}<span style="display: flex; gap: 8px">${next && canJoin(next) ? `<button type="button" class="bt" data-a="join">${IC("video", 16)}Join call</button>` : ""}<a class="bt q" href="/teacher-messages?u=${e.child.id}">${IC("chat", 16)}Message</a></span></span></section>
${tabs(T2, tab)}
<div class="gm"><div class="st1"><section class="card">${tab === "notes" ? notesTab() : tab === "badges" ? badgesTab() : `<div class="hb"><h2>${esc(his(e))} lessons</h2>${e.sessions_left > 0 && !closed ? `<a class="tx" href="/teacher-parent?book=${e.id}">Book a lesson</a>` : ""}</div>${lessonsTab()}`}</section></div>
<aside class="st1">${card("lpPay", "Paying", `<ul class="rl">${row("Paid by", p ? esc(p.name) : `${esc(first(e))}`)}${row("Lessons paid", String(e.sessions_paid || 0))}${row("Taught", String(e.sessions_used || 0))}${row("Booked", String(e.sessions_booked || 0))}${row("Fee", kes(rateOf(e)))}</ul>`)}
${card("lpSee", "What you can see", `<p class="mu">Only what ${esc(first(e))} shares publicly. Their grades stay private.</p>`)}
${closed ? "" : card("lpStop", "Stop teaching", `<p class="mu" style="margin-bottom: 12px">Lessons not taught are refunded.</p><a class="bt q" href="/teacher-parent?stop=${e.id}">Stop teaching ${esc(first(e))}</a>`)}</aside></div>`;
  };
  draw();
  void sj;
  onAct(main, (a, v) => {
    if (a === "tab") { tab = v; history.replaceState(null, "", `/teacher-parent?l=${e.id}${v === "lessons" ? "" : `&tab=${v}`}`); draw(); }
    else if (a === "saveN") { const t = (document.getElementById("pvN") as HTMLTextAreaElement).value; toast(local.set(`esTNotes:${e.id}`, t) ? "Notes saved" : "This browser can't keep notes."); }
    else if (a === "join") joinCall(e);
  });
}
function joinCall(e: Eng) {
  const c = calls();
  if (!c) { toast("Calls are still loading. Try again in a moment."); return; }
  if (!c.supported()) { toast("This browser can't make calls. Try Chrome, Edge or Firefox."); return; }
  c.start({ id: e.child.id, name: e.child.name, avatar_url: e.child.avatar_url }, "video");
}

// ---------------------------------------------------------------- stop teaching
function stopPage(main: Main, id: number) {
  const e = T.eng.find((x) => x.id === id && ["active", "accepted"].includes(x.status));
  if (!e) { main.innerHTML = `${back("/teacher-parent?tab=learners", "My learners")}${none2("learners", "These lessons are already closed", "", `<a class="bt" href="/teacher-parent?tab=learners">My learners</a>`)}`; return; }
  const booked = (e.sessions ?? []).filter(isUpcoming).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const back2 = Math.max(0, (e.sessions_paid || 0) - (e.sessions_used || 0));
  const who = payer(e)?.name.split(" ")[0] || first(e);
  const li = (ic: string, b: string, m: string) => `<li>${tile("#EEF1FD", IC(ic, 16).replace("<svg", '<svg style="color: #3451D9"'), 34)}<span class="gr"><b>${b}</b><span class="mu bl">${m}</span></span></li>`;
  main.innerHTML = `${back(`/teacher-parent?l=${e.id}`, esc(e.child.name))}${head(`Stop teaching ${esc(first(e))}?`, `${esc(e.subject)}, since ${esc(whenT(e.responded_at || e.created_at, false))}.`)}
<div class="gm"><div class="st1"><section class="card"><h2 style="font-size: 15px; margin-bottom: 6px">What happens</h2><ul class="rl">
${li("cal", booked.length ? `${plural(booked.length, "booked lesson")} ${booked.length === 1 ? "is" : "are"} cancelled` : "No booked lessons to cancel", booked.map((x) => esc(whenT(x.starts_at))).slice(0, 3).join(" and ") || "Nothing is booked")}
${li("back", back2 ? `${kes(back2 * rateOf(e))} goes back to ${esc(who)}` : "No money to give back", back2 ? `Eschool support refunds ${plural(back2, "lesson")} not taught` : "Every paid lesson was taught")}
${li("card", `You’re still paid for ${plural(e.sessions_used || 0, "lesson")}`, "The ones you’ve already taught")}</ul>
<label class="lab" for="stR" style="margin-top: 14px">Why are you stopping? ${esc(who)} will read this</label><textarea class="tin" id="stR" rows="4" maxlength="300" placeholder="Tell the parent why, in a sentence"></textarea>
<div class="act2"><button type="button" class="bt" style="background: #C42B2B; border-color: #C42B2B" data-a="stop" data-sure="stop">Stop teaching ${esc(first(e))}</button><a class="tx" href="/teacher-parent?l=${e.id}">Cancel</a></div></section></div>
<aside class="st1">${card("stTalk", "Talk first?", `<p class="mu" style="margin-bottom: 12px">A message to ${esc(who)} often sorts out a problem.</p><a class="bt q" href="/teacher-messages?u=${payer(e)?.id || e.child.id}">Message ${esc(who)}</a>`)}</aside></div>`;
  onAct(main, async (a) => {
    if (a !== "stop") return;
    const reason = (document.getElementById("stR") as HTMLTextAreaElement).value.trim();
    if (reason.length < 5) { toast("Tell the parent why, in a sentence."); (document.getElementById("stR") as HTMLElement).focus(); return; }
    if (!sure("stop", `This stops ${first(e)}’s lessons.`, `Yes, stop teaching ${first(e)}`)) return;
    try { await api.old(`/api/tutoring/${e.id}/teacher-end`, { method: "POST", body: { reason } }); later(`You stopped teaching ${first(e)}. ${who} has been told.`); go("/teacher-parent?tab=learners"); }
    catch (x) { toast(errMsg(x)); }
  });
}

// ---------------------------------------------------------------- Lessons
function lessonRow(x: { s: Session; e: Eng }, kind: "report" | "up" | "past") {
  const sj = subject(x.e.subject);
  const right = kind === "report" ? `<a class="bt" href="/teacher-parent?report=${x.s.id}">Add notes</a>`
    : kind === "up" ? `<a class="tx" href="/teacher-parent?cancel=${x.s.id}" aria-label="Cancel the lesson with ${esc(x.e.child.name)}, ${esc(whenT(x.s.starts_at))}" style="color: #5A6278">Cancel</a>${canJoin(x.s) ? `<button type="button" class="bt" data-a="join" data-v="${x.e.id}">${IC("video", 16)}Join call</button>` : ""}`
      : (() => { const [t, tone] = status(x.s); return tag(t, tone); })();
  return `<li>${tile(sj.color, sj.icon)}<span class="gr"><a href="/teacher-parent?l=${x.e.id}" style="color: #191E33; text-decoration: none; font-weight: 600">${esc(x.e.child.name)}</a><span class="mu bl">${esc(x.e.subject)}${x.s.topic ? `, ${esc(x.s.topic)}` : ""}</span></span><span class="gr mu">${esc(whenT(x.s.starts_at))}, ${x.s.minutes || 60} min</span>${right}</li>`;
}
function lessonsPage(main: Main, show: string) {
  const all = sessions();
  const report = all.filter((x) => needsReport(x.s)).sort((a, b) => b.s.starts_at.localeCompare(a.s.starts_at));
  const up = all.filter((x) => isUpcoming(x.s)).sort((a, b) => a.s.starts_at.localeCompare(b.s.starts_at));
  const past = all.filter((x) => !isUpcoming(x.s) && !needsReport(x.s) && x.s.status !== "cancelled").sort((a, b) => b.s.starts_at.localeCompare(a.s.starts_at));
  const month = dayEAT(new Date()).slice(0, 7);
  const done = all.filter((x) => x.s.status === "completed"), missed = all.filter((x) => x.s.status === "missed");
  const held = done.length + missed.length ? `${Math.round((done.length / (done.length + missed.length)) * 100)}%` : "New";
  const next = up[0];
  const sec = (id: string, t: string, list: typeof all, kind: "report" | "up" | "past", empty: string) => card(id, t, list.length ? `<ul class="rl">${list.map((x) => lessonRow(x, kind)).join("")}</ul>` : `<p class="mu">${empty}</p>`);
  const body = !all.length ? none2("lessons", "No lessons yet", "Once a family pays, book their first lesson here. You teach it in an Eschool call.", live().some((e) => e.sessions_left > 0) ? `<a class="bt" href="/teacher-parent?book=0">Book a lesson</a>` : `<a class="bt" href="/teacher-requests">See requests</a>`)
    : [show === "open" || show === "report" ? sec("lnR", "Needs a report", report, "report", "Every lesson has a report. Well done.") : "",
      show === "open" || show === "up" ? sec("lnU", "Coming up", up, "up", "Nothing booked.") : "",
      show === "open" || show === "past" ? sec("lnP", "Past", show === "open" ? past.slice(0, 8) : past, "past", "No past lessons yet.") : ""].join("");
  main.innerHTML = `${head("Lessons", "Eschool marks a lesson as taught when you were both on the call for most of it.", `<a class="bt q" href="/teacher-parent?details=1">${IC("edit", 16)}Lesson details</a><a class="bt" href="/teacher-parent?book=0">${IC("cal", 16)}Book a lesson</a>`)}
${kpis([[report.length, "Need notes"], [up.length, "Coming up"], [done.filter((x) => x.s.starts_at && dayEAT(dt(x.s.starts_at)!).startsWith(month)).length, "Taught this month"], [held, "Held as booked"], [done.length, "Taught in all"]])}
${tabs([["open", "All open"], ["report", "Needs a report"], ["up", "Coming up"], ["past", "Past"]], show)}
<div class="gm"><div class="st1">${body}</div><aside class="st1">
${card("lnN", "Next lesson", next ? `<div style="display: flex; align-items: center; gap: 12px; margin-bottom: 14px">${avatar(next.e.child.name, next.e.child.avatar_url, 42)}<span class="gr"><b>${esc(next.e.child.name)}</b><span class="mu bl">${esc(whenT(next.s.starts_at))}, ${esc(until(next.s.starts_at))}</span></span></div>${next.s.topic ? `<p class="mu" style="margin-bottom: 14px">${esc(next.s.topic)}</p>` : ""}<a class="bt q" href="/teacher-parent?l=${next.e.id}">See ${esc(first(next.e))}’s lessons</a>` : `<p class="mu">Nothing booked yet.</p>`)}
${card("lnC", "When it is being checked", `<p class="mu">A short call is checked by Eschool. There is nothing for you to do.</p>`)}
${card("lnD", "If a lesson did not happen", `<p class="mu">The parent gets that lesson’s money back, or books again.</p>`)}
${card("lnH", "How it works", `<a class="tx" href="/teacher-parent?how=1">From request to payday</a>`)}</aside></div>`;
  if (main.dataset.wired) return;
  main.dataset.wired = "1";
  onAct(main, (a, v) => {
    if (a === "tab") { history.replaceState(null, "", `/teacher-parent?tab=lessons${v === "open" ? "" : `&show=${v}`}`); lessonsPage(main, v); }
    else if (a === "join") { const e = T.eng.find((x) => x.id === Number(v)); if (e) joinCall(e); }
  });
}

// ---------------------------------------------------------------- a lesson report
const HOW = ["Very well", "Well", "Needs more practice", "Hard today"];
function reportPage(main: Main, sid: number) {
  const x = sessions().find((y) => y.s.id === sid);
  if (!x) { main.innerHTML = `${back("/teacher-parent?tab=lessons", "Lessons")}${none2("lessons", "Lesson not found", "", `<a class="bt" href="/teacher-parent?tab=lessons">Lessons</a>`)}`; return; }
  const { s, e } = x;
  const m = /\n?How it went: (.+)$/.exec(s.teacher_notes || "");
  let how = m ? m[1] : "";
  const covered = (s.teacher_notes || "").replace(/\n?How it went: .+$/, "");
  const sj = subject(e.subject);
  const [st, tone] = status(s);
  const next = (e.sessions ?? []).filter(isUpcoming).sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
  const p = payer(e);
  const endT = new Date(end(s)).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Africa/Nairobi" });
  const draw = () => {
    main.innerHTML = `${back("/teacher-parent?tab=lessons", "Lessons")}${head("Lesson report", `${esc(first(e))}${p ? ` and ${esc(p.name.split(" ")[0])}` : ""} will see this.`)}
<div class="gm"><div class="st1"><section class="card" style="flex-direction: row; display: flex; align-items: center; gap: 12px">${tile(sj.color, sj.icon)}<span class="gr"><b>${esc(e.child.name)}${s.topic ? `, ${esc(s.topic)}` : ""}</b><span class="mu bl">${esc(whenT(s.starts_at))} to ${esc(endT)}.${s.status === "completed" ? " Proved by the Eschool call." : ""}</span></span>${tag(st, tone)}</section>
<section class="card"><div class="hb"><label class="lab" for="rpC" style="margin: 0">What you covered</label><span class="mu" id="rpCn">${covered.length} of 900</span></div><textarea class="tin" id="rpC" rows="4" maxlength="900" placeholder="e.g. Covered ionic bonding. Strong on dot and cross, still mixing up charges.">${esc(covered)}</textarea>
<div class="hb" style="margin-top: 12px"><label class="lab" for="rpH" style="margin: 0">Homework</label><span class="mu" id="rpHn">${(s.homework || "").length} of 500</span></div><textarea class="tin" id="rpH" rows="3" maxlength="500" placeholder="e.g. Exercise 4B, questions 1 to 10">${esc(s.homework || "")}</textarea>
<p class="lab" style="margin: 14px 0 8px">How did it go?</p>${chips(HOW.map((h) => [h, h] as [string, string]), how, "how", "How did it go")}
<div class="act2"><button type="button" class="bt" data-a="save">Save report</button><a class="tx" href="/teacher-parent?tab=lessons">Back to lessons</a></div></section></div>
<aside class="st1">${card("rpSo", `${esc(first(e))} so far`, `<ul class="rl">${row("Lessons taught", String(e.sessions_used || 0))}${row("Next lesson", next ? esc(whenT(next.starts_at)) : "None booked")}${row("Paid lessons to book", String(e.sessions_left || 0))}</ul>`, e.sessions_left > 0 ? `<a class="tx" href="/teacher-parent?book=${e.id}">Book it</a>` : "")}
${card("rpG", "A good report", `<ul class="rl">${["Say what you covered in one or two sentences.", `Name one thing ${esc(first(e))} did well.`, "Give clear homework."].map((t, i) => `<li style="min-height: 0; padding: 8px 0">${tile("#EEF1FD", `<b style="color: #3451D9; font-size: 12px">${i + 1}</b>`, 24)}<span class="gr">${t}</span></li>`).join("")}</ul>`)}</aside></div>`;
  };
  draw();
  main.addEventListener("input", (ev) => {
    const t = ev.target as HTMLTextAreaElement;
    if (t.id === "rpC") document.getElementById("rpCn")!.textContent = `${t.value.length} of 900`;
    if (t.id === "rpH") document.getElementById("rpHn")!.textContent = `${t.value.length} of 500`;
  });
  onAct(main, async (a, v) => {
    if (a === "how") {
      how = how === v ? "" : v;
      document.querySelectorAll<HTMLElement>('[data-a="how"]').forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === how)));
    } else if (a === "save") {
      const c = (document.getElementById("rpC") as HTMLTextAreaElement).value.trim();
      const hw = (document.getElementById("rpH") as HTMLTextAreaElement).value.trim();
      if (c.length < 10) { toast("Write a short report for the parent (at least 10 characters)."); return; }
      try {
        // only asks the server for its notes message: whether a lesson was taught comes from the call
        await api.old(`/api/tutoring/sessions/${s.id}`, { method: "PATCH", body: { ...(s.status === "scheduled" ? { status: "completed" } : {}), teacher_notes: `${c}${how ? `\nHow it went: ${how}` : ""}`, homework: hw } });
        later("Report saved. The family can read it."); go("/teacher-parent?tab=lessons");
      } catch (x2) { toast(errMsg(x2)); }
    }
  });
}

// ---------------------------------------------------------------- cancel a lesson
function cancelPage(main: Main, sid: number) {
  const x = sessions().find((y) => y.s.id === sid);
  if (!x || !isUpcoming(x.s)) { main.innerHTML = `${back("/teacher-parent?tab=lessons", "Lessons")}${none2("lessons", "This lesson can’t be cancelled", "Only booked lessons that haven’t started can be cancelled.", `<a class="bt" href="/teacher-parent?tab=lessons">Lessons</a>`)}`; return; }
  const { s, e } = x;
  const sj = subject(e.subject);
  const p = payer(e);
  const who = p?.name.split(" ")[0] || first(e);
  const all = sessions(), done = all.filter((y) => y.s.status === "completed").length, missed = all.filter((y) => y.s.status === "missed").length;
  const pct = done + missed ? Math.round((done / (done + missed)) * 100) : 100;
  main.innerHTML = `${back("/teacher-parent?tab=lessons", "Lessons")}${head("Cancel this lesson?", "You can only cancel before a lesson starts.")}
<div class="gm"><div class="st1"><section class="card"><div style="display: flex; align-items: center; gap: 12px; margin-bottom: 14px">${tile(sj.color, sj.icon)}<span class="gr"><b>${esc(e.child.name)}${s.topic ? `, ${esc(s.topic)}` : ""}</b><span class="mu bl">${esc(e.subject)}, ${esc(whenT(s.starts_at))}</span></span></div>
<p style="display: flex; gap: 10px; background: #EEF1FD; border-radius: 10px; padding: 12px 14px; margin-bottom: 16px">${IC("cal", 17)}<span><b class="bl">It goes back to the parent to book again.</b>No money moves.</span></p>
<label class="lab" for="cnR">Tell them why (optional)</label><textarea class="tin" id="cnR" rows="3" maxlength="300" placeholder="I’m not well today. Could we move it to Saturday?"></textarea>
<div class="act2"><button type="button" class="bt" style="background: #C42B2B; border-color: #C42B2B" data-a="cancel" data-sure="cancel">Cancel the lesson</button><a class="tx" href="/teacher-parent?tab=lessons">Keep it</a></div></section></div>
<aside class="st1">${card("cnM", "Move it instead?", `<p class="mu" style="margin-bottom: 12px">Families like a new time better than a cancelled lesson.</p><a class="bt q" href="/teacher-messages?u=${p?.id || e.child.id}">Message ${esc(who)}</a>`)}
${card("cnRec", "Your record", `<div class="hb"><b>${pct}% held</b><span class="mu">${done} of ${done + missed}</span></div><span class="bar big" style="align-self: stretch" role="img" aria-label="${pct} percent"><i style="width: ${pct}%"></i></span><p class="mu">Booked lessons you really held.</p>`)}</aside></div>`;
  onAct(main, async (a) => {
    if (a !== "cancel") return;
    if (!sure("cancel", "This cancels the lesson.", "Yes, cancel it")) return;
    const why = (document.getElementById("cnR") as HTMLTextAreaElement).value.trim();
    try {
      await api.old(`/api/tutoring/sessions/${s.id}`, { method: "PATCH", body: { status: "cancelled" } });
      if (why) await api.old("/messages/send", { method: "POST", body: { receiver_id: p?.id || e.child.id, text: `I cancelled our ${e.subject} lesson on ${whenT(s.starts_at)}. ${why}` } }).catch(() => null);
      later(`Lesson cancelled. It goes back to ${who} to book again.`); go("/teacher-parent?tab=lessons");
    } catch (x2) { toast(errMsg(x2)); }
  });
}

// ---------------------------------------------------------------- availability ("Mon 16:00-20:00, Sat 09:00-13:00")
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
type Slot = { on: boolean; a: string; z: string };
function parseAvail(t = ""): Slot[] {
  const out = DAYS.map(() => ({ on: false, a: "16:00", z: "20:00" }));
  for (const m of t.matchAll(/(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\w*\s+(\d\d:\d\d)\s*-\s*(\d\d:\d\d)/g)) {
    const i = DAYS.findIndex((d) => d.startsWith(m[1]));
    if (i >= 0) out[i] = { on: true, a: m[2], z: m[3] };
  }
  return out;
}
const avText = (ss: Slot[]) => ss.map((x, i) => (x.on ? `${DAYS[i].slice(0, 3)} ${x.a}-${x.z}` : "")).filter(Boolean).join(", ");
const h12 = (t: string) => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
function freeTimes(ss: Slot[]) {
  const on = ss.map((x, i) => ({ ...x, i })).filter((x) => x.on);
  if (!on.length) return `<p class="mu">${T.prof.availability ? esc(T.prof.availability) : "You haven’t said when you teach."}</p>`;
  const groups: { from: number; to: number; a: string; z: string }[] = [];
  for (const x of on) { const g = groups[groups.length - 1]; if (g && g.to === x.i - 1 && g.a === x.a && g.z === x.z) g.to = x.i; else groups.push({ from: x.i, to: x.i, a: x.a, z: x.z }); }
  return `<ul class="rl">${groups.map((g) => row(g.from === g.to ? DAYS[g.from] : `${DAYS[g.from]} to ${DAYS[g.to]}`, `${h12(g.a)} to ${h12(g.z)}`)).join("")}</ul>`;
}

// ---------------------------------------------------------------- book a lesson
function bookPage(main: Main, id: number) {
  const can = T.eng.filter((e) => e.status === "active" && e.sessions_left > 0);
  if (!can.length) { main.innerHTML = `${back("/teacher-parent?tab=learners", "My learners")}${head("Book a lesson", "")}${none2("cal", "Nothing to book", "Every paid lesson is booked. When a family pays for more, you can book them here.", `<a class="bt" href="/teacher-parent?tab=learners">My learners</a>`)}`; return; }
  let e = can.find((x) => x.id === id) ?? can[0];
  const today = new Date();
  const dayOpts = Array.from({ length: 30 }, (_, i) => { const d = new Date(today.getTime() + (i + 1) * 864e5); return [dayEAT(d), d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Nairobi" })]; });
  let day = dayOpts[0][0], time = "16:00", minutes = e.session_minutes || 60, topic = "";
  const slots = parseAvail(T.prof.availability);
  const check = () => {
    const start = Date.parse(`${day}T${time}:00+03:00`), stop = start + minutes * 60000;
    const clash = sessions().find((x) => x.s.status === "scheduled" && (dt(x.s.starts_at)?.getTime() ?? 0) < stop && start < end(x.s));
    if (clash) return `<p class="say" role="status" style="background: #FDE5E5; border-radius: 10px; padding: 12px 14px; margin-top: 14px"><b class="bl">That time is taken.</b>You have ${esc(clash.e.child.name)} (${esc(clash.e.subject)}) at ${esc(whenT(clash.s.starts_at))}.</p>`;
    const wd = (new Date(`${day}T12:00:00+03:00`).getUTCDay() + 6) % 7;
    const sl = slots[wd];
    const out = slots.some((x) => x.on) && (!sl.on || time < sl.a || time >= sl.z);
    const nextThat = sessions().filter((x) => x.s.status === "scheduled" && x.s.starts_at && dayEAT(dt(x.s.starts_at)!) === day && (dt(x.s.starts_at)!.getTime() >= stop)).sort((a, b) => a.s.starts_at.localeCompare(b.s.starts_at))[0];
    return `<p class="say" role="status" style="background: ${out ? "#FFF1D2" : "#E7F6EC"}; border-radius: 10px; padding: 12px 14px; margin-top: 14px"><b class="bl">${out ? "That’s outside your usual times." : "You’re free at that time."}</b>${out ? "You can still book it." : nextThat ? `Next: ${esc(nextThat.e.child.name)} at ${esc(whenT(nextThat.s.starts_at).split(", ")[1])}.` : "Nothing else booked after it that day."}</p>`;
  };
  const draw = () => {
    const sj = (x: Eng) => subject(x.subject);
    main.innerHTML = `${back("/teacher-parent?tab=learners", "My learners")}${head("Book a lesson", "The family has already paid for it.")}
<div class="gm"><div class="st1"><section class="card"><p class="lab" style="margin-bottom: 8px">Who is it for?</p><div class="g3p">${can.map((x) => `<button type="button" class="card" data-a="who" data-v="${x.id}" aria-pressed="${x.id === e.id}" style="flex-direction: row; display: flex; align-items: center; gap: 10px; padding: 10px 12px; text-align: left; ${x.id === e.id ? "border: 2px solid #4361EE; background: #F3F5FF" : ""}">${tile(sj(x).color, sj(x).icon, 32)}<span class="gr"><b>${esc(x.child.name)}</b><span class="mu bl">${esc(x.subject)}, ${x.sessions_left} to book</span></span></button>`).join("")}</div>
<div class="g2" style="margin-top: 14px"><label class="lab">Date<select class="tin" id="bkD">${dayOpts.map(([v, t]) => `<option value="${v}"${v === day ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label><label class="lab">Start<input class="tin" type="time" id="bkT" value="${time}" step="300"></label></div>
<p class="lab" style="margin: 14px 0 8px">Length</p>${chips(LENGTHS.filter((n) => n >= 45).map((n) => [String(n), `${n} min`] as [string, string]), String(minutes), "len", "Length")}
<div class="hb" style="margin-top: 14px"><label class="lab" for="bkTop" style="margin: 0">Topic (optional)</label><span class="mu" id="bkTn">${topic.length} of 160</span></div><input class="tin" id="bkTop" maxlength="160" placeholder="e.g. Genetics: dominant and recessive" value="${esc(topic)}">
<div id="bkSay">${check()}</div>
<p class="mu" style="margin-top: 12px">${esc(first(e))} and the family are told straight away. You both join an Eschool call at lesson time, and Eschool sees from the call that the lesson happened.</p>
<div class="act2"><button type="button" class="bt" data-a="book">Book lesson</button><a class="tx" href="/teacher-parent?tab=lessons">Cancel</a></div></section></div>
<aside class="st1">${card("bkThis", "This lesson", `<ul class="rl">${row("Learner", esc(e.child.name))}${row("Length", `${minutes} minutes`)}${row("Family paid", kes(rateOf(e)))}${row("You get", kes(rateOf(e) * (1 - SHARE)))}</ul>`)}
${card("bkFree", "Your free times", freeTimes(slots), `<a class="tx" href="/teacher-parent?details=1">Change</a>`)}</aside></div>`;
  };
  draw();
  const say = () => { const b = document.getElementById("bkSay"); if (b) b.innerHTML = check(); };
  main.addEventListener("change", (ev) => {
    const t = ev.target as HTMLInputElement;
    if (t.id === "bkD") { day = t.value; say(); }
    if (t.id === "bkT") { time = t.value; say(); }
  });
  main.addEventListener("input", (ev) => {
    const t = ev.target as HTMLInputElement;
    if (t.id === "bkTop") { topic = t.value; document.getElementById("bkTn")!.textContent = `${topic.length} of 160`; }
    if (t.id === "bkT" && /^\d\d:\d\d$/.test(t.value)) { time = t.value; say(); }
  });
  onAct(main, async (a, v) => {
    if (a === "who") { e = can.find((x) => x.id === Number(v)) ?? e; minutes = e.session_minutes || minutes; draw(); }
    else if (a === "len") { minutes = Number(v); draw(); }
    else if (a === "book") {
      if (!/^\d\d:\d\d$/.test(time)) { toast("Choose the start time."); return; }
      const at = `${day}T${time}:00+03:00`;
      if (Date.parse(at) < Date.now() + 5 * 60000) { toast("Choose a time in the future."); return; }
      try {
        await api.old(`/api/tutoring/${e.id}/sessions`, { method: "POST", body: { starts_at: at, minutes, topic: topic.trim() } });
        later(`Lesson booked for ${whenT(new Date(at).toISOString())}. The family has been told.`); go("/teacher-parent?tab=lessons");
      } catch (x) { toast(errMsg(x)); }
    }
  });
}

// ---------------------------------------------------------------- lesson details (fee, place, length, times)
async function saveProfile(changes: Record<string, unknown>) {
  const q = T.prof;
  await api.old("/api/tutor-profile", {
    method: "POST",
    body: {
      headline: q.headline || "", bio: q.bio || "", subjects: listOf(q.subjects), levels: listOf(q.levels), qualifications: listOf(q.qualifications),
      experience_years: q.experience_years ?? null, rate: q.rate ?? null, session_minutes: q.session_minutes || 60, mode: q.mode || "online",
      location: q.location || "", availability: q.availability || "", accepting: q.accepting !== 0, ...changes,
    },
  });
  T.prof = (await api.old<{ profile?: Profile }>("/api/tutor-profile")).profile ?? T.prof;
}
function detailsPage(main: Main) {
  let fee = T.prof.rate ? String(T.prof.rate) : "", place = T.prof.location || "", len = T.prof.session_minutes || 60;
  const slots = parseAvail(T.prof.availability);
  const split = () => { const n = Number(fee) || 0; return `<ul class="rl">${row("The family pays", kes(n))}${row("Eschool’s 15%", kes(n * SHARE))}${row("You get", kes(n * (1 - SHARE)))}</ul>`; };
  const day = (x: Slot, i: number) => `<div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap; min-height: 48px"><label style="display: flex; align-items: center; gap: 11px; width: 150px; font-weight: 600; cursor: pointer"><input type="checkbox" data-day="${i}"${x.on ? " checked" : ""} aria-label="Teach on ${DAYS[i]}">${DAYS[i]}</label>${x.on ? `<input class="tin" type="time" style="margin: 0; max-width: 130px" aria-label="${DAYS[i]} from" data-from="${i}" value="${x.a}"><span class="mu">to</span><input class="tin" type="time" style="margin: 0; max-width: 130px" aria-label="${DAYS[i]} until" data-to="${i}" value="${x.z}">` : `<span class="mu">Not teaching</span>`}</div>`;
  const draw = () => {
    main.innerHTML = `${back("/teacher-parent?tab=learners", "My learners")}${head("Lesson details", "What families see before they ask.", `<button type="button" class="bt" data-a="save">Save details</button>`)}
<div class="gm"><div class="st1"><section class="card"><div class="g2"><label class="lab">Fee per lesson, KES<input class="tin" id="dtF" inputmode="numeric" value="${esc(fee)}" placeholder="700"></label><label class="lab">Where you’re based<input class="tin" id="dtL" maxlength="100" value="${esc(place)}" placeholder="Nairobi, Kenya"></label></div>
<p class="mu" style="margin: 6px 0 14px">Shown to parents only. You can change it when you accept a request.</p><p class="lab" style="margin-bottom: 8px">Usual length</p>${chips([45, 60, 90, 120].map((n) => [String(n), `${n} min`] as [string, string]), String(len), "len", "Usual length")}</section>
<section class="card"><h2 style="font-size: 15px; margin-bottom: 8px">When you’re available</h2><div id="dtDays">${slots.map(day).join("")}</div><p class="mu" style="margin-top: 10px">Families can only ask for times you’re available.</p></section></div>
<aside class="st1">${card("dtEach", "For each lesson", `<div id="dtSplit">${split()}</div>`)}${card("dtGood", "Good to know", `<p class="mu">Lessons are online in an Eschool call. Families can only ask for times you’re available.</p>`)}
${card("dtFam", "See it as a family", `<p class="mu" style="margin-bottom: 12px">Check how your page looks to parents.</p><a class="bt q" href="/teacher-profile?visitor=1">Open my public page</a>`)}</aside></div>`;
  };
  draw();
  main.addEventListener("input", (ev) => {
    const t = ev.target as HTMLInputElement;
    if (t.id === "dtF") { fee = t.value.replace(/[^\d]/g, ""); document.getElementById("dtSplit")!.innerHTML = split(); }
    if (t.id === "dtL") place = t.value;
    if (t.dataset.from) slots[Number(t.dataset.from)].a = t.value;
    if (t.dataset.to) slots[Number(t.dataset.to)].z = t.value;
  });
  main.addEventListener("change", (ev) => {
    const t = ev.target as HTMLInputElement;
    if (t.dataset.day) { slots[Number(t.dataset.day)].on = t.checked; document.getElementById("dtDays")!.innerHTML = slots.map(day).join(""); }
  });
  onAct(main, async (a, v) => {
    if (a === "len") { len = Number(v); document.querySelectorAll<HTMLElement>('[data-a="len"]').forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === v))); }
    else if (a === "save") {
      const n = Number(fee);
      if (!fee || n < LESSON_MIN || n > LESSON_MAX) { toast(`Set a fee from ${kes(LESSON_MIN)} to ${kes(LESSON_MAX)}.`); return; }
      const bad = slots.findIndex((x) => x.on && x.a >= x.z);
      if (bad >= 0) { toast(`On ${DAYS[bad]}, the end time must be after the start time.`); return; }
      try { await saveProfile({ rate: n, location: place.trim(), session_minutes: len, availability: avText(slots) }); toast("Lesson details saved"); }
      catch (x) { toast(errMsg(x)); }
    }
  });
}

// ---------------------------------------------------------------- from request to payday
function howPage(main: Main) {
  let fee = T.prof.rate ? String(T.prof.rate) : "700";
  const steps: [string, string, string][] = [["mail", "A family asks", "You get a notification and answer here."], ["card", "You accept with a fee", `From ${kes(LESSON_MIN)} to ${kes(LESSON_MAX)} a lesson.`],
    ["shield", "They pay Eschool", "With M-Pesa. Eschool checks the code and holds the money."], ["video", "You book and teach", "In an Eschool call, never Zoom or Meet, so the lesson is proved."], ["money", "You’re paid on the 1st", "Last month’s lessons, minus Eschool’s 15%."]];
  main.innerHTML = `${back("/teacher-requests", "Requests")}${head("From request to payday", "Five steps, the same for every teacher.", `<a class="bt" href="/teacher-parent?details=1">Set your fee</a>`)}
<div class="gm"><div class="st1"><section class="card"><ul class="rl">${steps.map(([i, b, m], n) => `<li>${tile("#EEF1FD", IC(i, 17).replace("<svg", '<svg style="color: #3451D9"'), 38)}<span class="gr"><b>${n + 1}. ${b}</b><span class="mu bl">${m}</span></span></li>`).join("")}</ul></section></div>
<aside class="st1">${card("hwNo", "If a lesson doesn’t happen", `<ul class="rl">${[["The learner was absent", "An admin decides"], ["You missed it", "The parent is refunded"], ["You both moved it", "Book it again"]].map(([b, m]) => `<li style="min-height: 0; padding: 9px 0"><span class="gr"><b>${b}</b><span class="mu bl">${m}</span></span></li>`).join("")}</ul>`)}
${card("hwGet", "What you get", `<label class="lab">Your fee, KES<input class="tin" id="hwF" inputmode="numeric" value="${esc(fee)}"></label><p style="margin-top: 10px"><b style="font-size: 24px" id="hwG">${kes((Number(fee) || 0) * (1 - SHARE))}</b> <span class="mu">for each lesson</span></p>`)}
${card("hwMore", "Read more", `<p class="mu" style="margin-bottom: 12px">The full rules are in your settings.</p><a class="bt q" href="/teacher-settings?s=policies">Teacher terms</a>`)}</aside></div>`;
  main.addEventListener("input", (ev) => {
    const t = ev.target as HTMLInputElement;
    if (t.id === "hwF") { fee = t.value.replace(/[^\d]/g, ""); document.getElementById("hwG")!.textContent = kes((Number(fee) || 0) * (1 - SHARE)); }
  });
}

// ---------------------------------------------------------------- Payments
type Pay = { id: number; amount: number; sessions: number; status: string; created_at: string; note?: string; e: Eng };
const PAY_WORD: Record<string, [string, "" | "gt" | "rt"]> = { pending: ["Being checked", ""], confirmed: ["Confirmed", "gt"], rejected: ["Not confirmed", "rt"], cancelled: ["Cancelled", ""], refunded: ["Refunded", ""] };
type Payout = { pay_day: number; share_pct: number; phone: string | null; this_month: { net: number; taught: number }; owed: { month: string; net: number; lessons?: number }[] };
async function payPage(main: Main) {
  const pays: Pay[] = T.eng.flatMap((e) => (e.payments ?? []).map((p) => ({ ...(p as Pay), e }))).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const po = await api.old<Payout>("/api/teacher/payout-info").catch(() => null);
  let f = "all";
  const month = dayEAT(new Date()).slice(0, 7);
  const sum = (xs: Pay[]) => xs.reduce((t, p) => t + Number(p.amount || 0), 0);
  const conf = pays.filter((p) => p.status === "confirmed");
  const nextPay = (() => {
    if (!po) return `<p class="mu">Couldn’t load your pay. Try again later.</p>`;
    const d = new Date(); const nx = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + (d.getUTCDate() >= (po.pay_day || 1) ? 1 : 0), po.pay_day || 1));
    const owed = (po.owed ?? []).reduce((t, m) => t + Number(m.net || 0), 0);
    return `<p><b style="font-size: 26px">${kes(owed + Number(po.this_month?.net || 0))}</b></p><p class="mu" style="margin: 6px 0 14px">${nx.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })}, ${po.phone ? "to your M-Pesa number" : "once you add an M-Pesa number"}. ${plural(po.this_month?.taught || 0, "lesson")} taught this month, minus Eschool’s ${po.share_pct || 15}%.</p><a class="bt q" href="/teacher-settings?s=earnings">See pay history</a>`;
  })();
  const lastBad = pays.find((p) => p.status === "rejected");
  const draw = () => {
    const list = pays.filter((p) => f === "all" || p.status === f);
    const tbl = list.length ? `<div class="tbw"><table class="tbl"><thead><tr><th>Who paid</th><th>For</th><th>Date</th><th>Status</th><th>Amount</th></tr></thead><tbody>${list.map((p) => {
      const who = payer(p.e)?.name || p.e.child.name;
      const [w, tone] = PAY_WORD[p.status] ?? [p.status, ""];
      return `<tr><td><span style="display: flex; align-items: center; gap: 10px">${avatar(who, null, 32)}<b>${esc(who)}</b></span></td><td>${plural(p.sessions || 0, "lesson")} for ${payer(p.e) ? esc(first(p.e)) : "themselves"}</td><td class="mu">${esc(/^(Today|Yesterday)/.test(whenT(p.created_at, false)) ? whenT(p.created_at) : whenT(p.created_at, false))}</td><td>${tag(w, tone)}</td><td><b>${kes(Number(p.amount || 0))}</b></td></tr>`;
    }).join("")}</tbody></table></div>` : `<p class="mu">${pays.length ? "No payments with that status." : "No payments yet. When a family pays for lessons, it shows here while Eschool checks it."}</p>`;
    main.innerHTML = `${head("Payments", "What families paid Eschool for your lessons.", `<a class="bt q" href="/teacher-settings?s=earnings">${IC("card", 16)}Earnings and pay</a>`)}
${kpis([[kes(sum(conf.filter((p) => (p.created_at || "").startsWith(month)))), "Confirmed this month"], [kes(sum(pays.filter((p) => p.status === "pending"))), "Being checked"], [conf.reduce((t, p) => t + (p.sessions || 0), 0), "Lessons paid for"], [kes(sum(conf)), "Confirmed, all time"]])}
<div class="gm"><div class="st1"><section class="card">${chips([["all", "All"], ["confirmed", "Confirmed"], ["pending", "Being checked"], ["rejected", "Not confirmed"]], f, "f", "Status")}<div style="margin-top: 14px">${tbl}</div></section></div>
<aside class="st1">${card("pyNext", "Your next pay", nextPay)}${lastBad ? card("pyBad", "Not confirmed?", `<p class="mu">${esc(lastBad.note || `${payer(lastBad.e)?.name || lastBad.e.child.name}’s payment code didn’t match. They can pay again; there is nothing for you to do.`)}</p>`) : card("pyHow", "How paying works", `<p class="mu">Families pay Eschool, never you, and only after you accept. Eschool checks each payment, keeps 15% and pays you on the 1st.</p>`)}</aside></div>`;
  };
  draw();
  onAct(main, (a, v) => { if (a === "f") { f = v; draw(); } });
}

