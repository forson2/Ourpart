// The last learner design screens: Web-Progress-report (/progres?report=1), Web-Bio (/profile?bio=1),
// Web-Report (/messages?u=<id>&report=1), Web-Paused (/paused, and the banner on every page while paused),
// Web-Switch-account (/switch-account) and Web-Privacy-policy / Web-Terms (/policies, public: see web/src/app/policies).
import { api, type Shell } from "./api";
import { learnerFrame, toast } from "./lframe";
import { IC, avatar, back, card, errMsg, failPage, head, onAct, plural } from "./licons";
import { esc } from "./ui";

type Pause = { paused: boolean; quiet: boolean; until: string | null; message: string; parents: { id: number; name: string }[] };
const untilText = (u: string | null) => (u ? new Date(u).toLocaleString("en-GB", { timeZone: "Africa/Nairobi", weekday: "long", hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase() : "");
const getPause = () => api.old<Pause>("/api/learner/pause").catch(() => null);

/** A banner on every learner page while a parent has paused Eschool (messages and calls stop; your work stays). */
export async function pauseBanner() {
  const p = await getPause();
  const main = document.getElementById("main");
  if (!p?.paused || !main || document.getElementById("esPause")) return;
  main.insertAdjacentHTML("afterbegin", `<div class="say w" id="esPause" role="status" style="margin: 0 0 16px">${IC("clock", 18)}<span class="gr"><b>Eschool is paused${p.until ? ` until ${untilText(p.until)}` : ""}.</b>You can still learn. Messages and calls to friends are off for now. <a class="tx" href="/paused">What this means</a></span></div>`);
}

// ---------------------------------------------------------------- progress report
type LP = { stats: { ep: number; level: number; ep_week: number; courses: { name: string; progress: number }[]; modules_completed: number; avg_score: number; score_grade: string; active_days: number; best_quiz_streak: number; quiz_streak: number; courses_enrolled: number; courses_completed: number; assessments?: number } };
export async function renderReportCard(main: HTMLElement, s: Shell) {
  let p: LP, ep: { week?: { earned?: number; goal?: number | null } } | null, pz: Pause | null;
  try { [p, ep, pz] = await Promise.all([api.old<LP>(`/api/users/${s.user_id}/learner-profile`), api.old<{ week?: { earned?: number; goal?: number | null } }>("/api/ep/summary").catch(() => null), getPause()]); }
  catch (e) { failPage(main, "Progress report", e); return; }
  const st = { ep: 0, level: 1, ep_week: 0, courses: [], modules_completed: 0, avg_score: 0, score_grade: "", active_days: 0, best_quiz_streak: 0, quiz_streak: 0, courses_enrolled: 0, courses_completed: 0, ...((p.stats || {}) as Partial<LP["stats"]>) } as LP["stats"];
  const now = new Date().toLocaleString("en-GB", { timeZone: "Africa/Nairobi", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
  const name = `${s.firstname || ""} ${s.lastname || ""}`.trim();
  const avg = st.courses.length ? Math.round(st.courses.reduce((a, c) => a + c.progress, 0) / st.courses.length) : 0;
  const rows: [string, string][] = [["Overall progress", `${avg}%`], ["Modules passed", String(st.modules_completed)], ["Courses", `${st.courses_completed} of ${st.courses_enrolled} finished`], ["Overall grade", st.score_grade ? `${st.score_grade} (${st.avg_score}%)` : "No grade yet"], ["Quiz streak", `${plural(st.quiz_streak, "day")}, best ${st.best_quiz_streak}`], ["EP this week", `${ep?.week?.earned ?? st.ep_week}${ep?.week?.goal ? ` of ${ep.week.goal}` : ""}`], ["EP all time", `${st.ep.toLocaleString("en-GB")}, Level ${st.level}`], ["Days active", String(st.active_days)]];
  const parent = pz?.parents[0];
  main.innerHTML = back("/progres", "Progress") + head("Progress report", "Ready to print or send to a parent.", `${parent ? `<button type="button" class="bt q" data-a="send">${IC("send", 15)}Send to ${esc(parent.name.split(" ")[0])}</button>` : ""}<button type="button" class="bt" data-a="print">${IC("download", 15)}Download</button>`)
    + `<section class="card" id="report" style="max-width: 860px; margin: 0 auto; padding: 32px 36px"><div class="hb"><span><b class="bl" style="font-size: 22px">Progress report</b><span class="mu">${now}, Nairobi time</span></span><b style="display: flex; gap: 8px; align-items: center">${IC("target", 16)}Eschool</b></div><i style="display: block; height: 2px; background: #191E33; margin: 16px 0"></i>
<p style="margin-bottom: 14px">Learner: <b>${esc(name)}</b></p><div class="g2" style="gap: 0 28px">${rows.map(([k, v]) => `<p class="hb" style="padding: 9px 0; border-bottom: 1px solid #EEF0F6"><span class="mu">${k}</span><b>${esc(v)}</b></p>`).join("")}</div>
<h2 style="margin: 22px 0 10px">By subject</h2>${st.courses.length ? `<ul class="rl">${st.courses.map((c) => `<li><span class="gr"><b>${esc(c.name.replace(/^Grade \d+\s*/, ""))}</b></span><span class="bar" style="flex: 0 1 320px; margin: 0 14px"><i style="width: ${c.progress}%; background: #4361EE"></i></span><b style="width: 44px; text-align: right">${c.progress}%</b></li>`).join("")}</ul>` : `<p class="mu">No courses started yet.</p>`}
<p class="mu" style="margin-top: 18px; font-size: 12.5px">Made by Eschool from ${esc(name.split(" ")[0])}'s own results. Grades come from module tests and quizzes.</p></section>
<style>@media print{.side,.top,#tfNotes,.bk,.ph,#esPause{display:none!important}.app,.body,main{display:block!important;padding:0!important;background:#fff!important}#report{border:0!important;box-shadow:none!important}}</style>`;
  onAct(main, async (a) => {
    if (a === "print") window.print();
    else if (a === "send" && parent) {
      const text = `My Eschool progress report (${now}): ${rows.map(([k, v]) => `${k}: ${v}`).join("; ")}.${st.courses.length ? ` By subject: ${st.courses.map((c) => `${c.name.replace(/^Grade \d+\s*/, "")} ${c.progress}%`).join(", ")}.` : ""}`;
      try { await api.old("/messages/send", { method: "POST", body: { receiver_id: parent.id, text } }); toast(`Sent to ${parent.name}`); } catch (e) { toast(errMsg(e)); }
    }
  });
}

// ---------------------------------------------------------------- edit bio
export async function renderBioPage(main: HTMLElement, s: Shell) {
  let d: { details: Record<string, string> };
  try { d = await api.old("/api/profile/details"); } catch (e) { failPage(main, "Edit bio", e); return; }
  const name = `${s.firstname || ""} ${s.lastname || ""}`.trim();
  const draw = (bio: string) => {
    main.innerHTML = back("/profile", "Profile") + head("Edit bio", "Other learners see this on your profile.")
      + `<div class="gm"><form class="card" id="bioF"><label class="lab">About you<textarea id="bioT" name="bio" maxlength="300" style="height: 110px">${esc(bio)}</textarea></label><p class="mu" id="bioN" style="margin-top: 6px">${bio.length} of 300 characters</p><p class="err" role="alert" id="bioE"></p><div class="act2"><button class="bt">Save</button><a class="tx" href="/profile">Cancel</a></div></form>
<aside class="st1">${card("hos", "How others see it", `<div style="display: flex; gap: 11px; align-items: flex-start">${avatar(name, s.avatar_url)}<span><b class="bl">${esc(name)}</b><span class="mu">${esc([d.details.grade_level, d.details.country === "KE" ? "Kenya" : ""].filter(Boolean).join(", "))}</span><span class="bl" id="bioP" style="margin-top: 4px">${esc(bio || "Nothing written yet.")}</span></span></div>`)}${card("ss", "Stay safe", `<p class="mu">Don't share phone numbers, addresses or social media names.</p>`)}</aside></div>`;
  };
  draw(d.details.bio || "");
  main.addEventListener("input", (ev) => { const t = ev.target as HTMLTextAreaElement; if (t.id !== "bioT") return; document.getElementById("bioN")!.textContent = `${t.value.length} of 300 characters`; document.getElementById("bioP")!.textContent = t.value || "Nothing written yet."; });
  main.addEventListener("submit", async (ev) => {
    ev.preventDefault(); const bio = (document.getElementById("bioT") as HTMLTextAreaElement).value.trim();
    if (/\b\d{9,}\b|\+?\d[\d\s-]{8,}\d|@[a-z0-9_]{3,}|https?:\/\//i.test(bio)) { document.getElementById("bioE")!.textContent = "Take out phone numbers, links and social media names to stay safe."; return; }
    try { await api.old("/api/profile/details", { method: "POST", body: { bio } }); sessionStorage.setItem("esToast", "Bio saved"); location.href = "/profile"; }
    catch (e) { document.getElementById("bioE")!.textContent = errMsg(e); }
  });
}

// ---------------------------------------------------------------- report a person
const REASONS = ["Unkind or bullying", "Made me feel unsafe or uncomfortable", "Asked for personal details, photos or to meet", "Spam or someone I don\u2019t know", "Something else"];
export async function renderReportPerson(main: HTMLElement, id: number) {
  let u: { user: { name: string } };
  try { u = await api.old(`/messages/user/${id}`); } catch (e) { failPage(main, "Report", e); return; }
  const first = u.user.name.split(" ")[0];
  let pick = "";
  const draw = (more = "") => {
    main.innerHTML = back(`${location.pathname}?u=${id}&options=1`, esc(u.user.name)) + head("What happened?", `${esc(first)} won't be told who reported them.`)
      + `<div class="gm"><section class="card"><div role="radiogroup" aria-label="What happened" style="display: flex; flex-direction: column; gap: 9px">${REASONS.map((r) => `<button type="button" class="op" role="radio" aria-checked="${pick === r}" data-a="pick" data-v="${esc(r)}" style="${pick === r ? "border-color: #4361EE; background: #EEF2FE" : ""}">${esc(r)}</button>`).join("")}</div>
<label class="lab" style="margin-top: 16px">Tell us more (optional)<textarea id="rpMore" maxlength="300">${esc(more)}</textarea></label><label style="display: flex; gap: 8px; align-items: center; margin-top: 12px"><input type="checkbox" id="rpBlock" checked> Also block ${esc(first)}</label>
<p class="err" role="alert" id="rpE" style="margin-top: 8px"></p><div class="act2"><button type="button" class="bt" data-a="send"${pick ? "" : " disabled"}>Send report</button><a class="tx" href="/messages?u=${id}">Cancel</a></div></section>
<aside class="st1">${card("ifd", "If you feel in danger", `<p class="mu">Tell a parent, a teacher or another adult you trust straight away.</p>`)}${card("wsc", "What staff can see", `<p class="mu">The last 20 messages, only to look into this.</p>`)}</aside></div>`;
  };
  draw();
  onAct(main, async (a, v) => {
    const more = (document.getElementById("rpMore") as HTMLTextAreaElement | null)?.value || "";
    if (a === "pick") { pick = v; draw(more); }
    else if (a === "send") {
      try {
        const r = await api.old<{ blocked: boolean }>(`/messages/report/${id}`, { method: "POST", body: { reason: more.trim() ? `${pick}: ${more.trim()}`.slice(0, 400) : pick, block: (document.getElementById("rpBlock") as HTMLInputElement).checked } });
        sessionStorage.setItem("esToast", r.blocked ? `Report sent and ${first} is blocked` : "Report sent. Thank you for telling us.");
        location.href = `${location.pathname}?u=${id}&options=1`;
      } catch (e) { document.getElementById("rpE")!.textContent = errMsg(e); }
    }
  });
}

// ---------------------------------------------------------------- bare pages: paused, switch account
const bare = (root: HTMLElement, inner: string) => {
  root.innerHTML = `<div class="bare"><div class="half"><section class="art" aria-label="Eschool"><img src="/legacy/kit/auth-art.svg" alt="" style="position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: top"><a href="/dashboard" style="position: absolute; left: 40px; top: 32px; display: flex; align-items: center; gap: 10px; font-size: 21px; font-weight: 650; color: #fff; text-decoration: none"><svg aria-hidden="true" width="30" height="30" viewBox="0 0 28 28"><polygon points="14,4 27,11 14,18 1,11" fill="#fff"></polygon><path d="M6 15v6c4 4 12 4 16 0v-6l-8 4z" fill="#fff"></path></svg>Eschool</a><div style="position: absolute; left: 40px; right: 40px; bottom: 44px"><p style="font-size: 50px; line-height: 54px; font-weight: 700; letter-spacing: -.03em; margin: 0">Education<br>is a right.</p></div></section><main class="fm" id="main"><div>${inner}</div></main></div></div><p role="status" class="toast" id="bareToast" hidden></p>`;
  return root.querySelector("main")!;
};
const bareToast = (t: string) => { const el = document.getElementById("bareToast"); if (!el) return; el.textContent = t; el.hidden = false; setTimeout(() => (el.hidden = true), 3200); };

export async function renderPausedWeb(root: HTMLElement) {
  const p = await getPause();
  if (!p?.paused) { const m = bare(root, `<h1>Eschool isn't paused</h1><p class="mu" style="margin: 4px 0 18px">Everything is open for you.</p><a class="bt" href="/dashboard">Go to my dashboard</a>`); void m; return; }
  const parent = p.parents[0];
  const main = bare(root, `<i class="tile" style="width: 52px; height: 52px; border-radius: 14px; background: #EEF1FE; color: #4361EE; margin-bottom: 16px">${IC("clock", 22)}</i><h1>Eschool is paused</h1><p class="mu" style="font-size: 14.5px; line-height: 21px; margin: 4px 0 16px">${esc(parent?.name.split(" ")[0] || "Your parent")} paused Eschool for now.${p.until ? ` It opens again ${untilText(p.until)}.` : ""}</p>
${p.message ? `<div class="say" style="margin: 0 0 14px"><span class="gr"><b>Their note</b>“${esc(p.message)}”</span></div>` : ""}<div class="say g" style="margin: 0 0 18px">${IC("ok", 18)}<span class="gr"><b>Your work is safe.</b>Courses, quizzes and your streak still work. Messages and calls to friends are off until then.</span></div>
${parent ? `<form id="askF"><label class="lab">Ask ${esc(parent.name.split(" ")[0])} for more time<textarea name="text" maxlength="300" placeholder="Can I message my study group about tomorrow's test?"></textarea></label><button class="bt" style="width: 100%; margin-top: 12px; justify-content: center">Send to ${esc(parent.name.split(" ")[0])}</button></form>` : ""}
<a class="bt q" href="/switch-account" style="width: 100%; margin-top: 10px; justify-content: center; box-sizing: border-box">Switch account</a><a class="bt q" href="/support?tab=contact" style="width: 100%; margin-top: 10px; justify-content: center; box-sizing: border-box">Contact support</a><p style="margin-top: 14px"><a class="tx" href="/dashboard">Back to my dashboard</a></p>`);
  main.addEventListener("submit", async (ev) => {
    ev.preventDefault(); const t = String(new FormData(ev.target as HTMLFormElement).get("text") || "").trim();
    if (!t) { bareToast("Write what you'd like to ask."); return; }
    try { await api.old("/messages/send", { method: "POST", body: { receiver_id: parent!.id, text: t } }); (ev.target as HTMLFormElement).reset(); bareToast(`Sent to ${parent!.name}`); }
    catch (e) { bareToast(errMsg(e)); }
  });
}

type Acc = { id: number; name: string; initials: string; email_masked: string; avatar_url: string | null; current: boolean };
export async function renderSwitchWeb(root: HTMLElement) {
  let list: Acc[] = [];
  const load = async () => { list = (await api.old<{ accounts: Acc[] }>("/api/accounts").catch(() => ({ accounts: [] as Acc[] }))).accounts; };
  await load();
  let adding = false;
  const draw = (msg = "") => {
    const main = bare(root, `<a class="bk" href="/dashboard">${IC("back", 15)}Dashboard</a><h1>Who is learning now?</h1><p class="mu" style="font-size: 14.5px; margin: 4px 0 18px">Accounts on this computer.</p>
<ul class="rl">${list.map((a) => `<li${a.current ? "" : ` data-a="go" data-v="${a.id}" style="cursor: pointer"`}>${avatar(a.name, a.avatar_url)}<span class="gr"><b>${esc(a.name)}</b><span class="mu bl">${esc(a.email_masked)}</span></span>${a.current ? `<span class="tag gt">You now</span>` : `<button type="button" class="pill" data-a="go" data-v="${a.id}">Switch</button>`}</li>`).join("")}</ul>
${adding ? `<form id="addF" style="margin-top: 16px"><label class="lab">Email<input type="email" name="email" autocomplete="username" required></label><label class="lab" style="margin-top: 12px">Password<span class="pw"><input type="password" name="password" autocomplete="current-password" required><button type="button" data-a="pw">Show</button></span></label><p class="errt" role="alert">${esc(msg)}</p><div class="act2"><button class="bt">Add account</button><button type="button" class="tx" data-a="add">Cancel</button></div><p class="mu" style="margin-top: 8px">Only learner accounts can be added. Each one keeps its own work.</p></form>` : `<button type="button" class="tx" style="display: inline-flex; align-items: center; gap: 6px; margin-top: 12px" data-a="add">${IC("userPlus", 15)}Add account</button>`}
<p class="mu" style="margin-top: 18px; font-size: 12.5px">On a shared computer, sign out when you're done: <a class="tx" href="/logout">Sign out</a>.</p>`);
    void main;
  };
  draw();
  root.addEventListener("click", async (ev) => {
    const el = (ev.target as HTMLElement).closest<HTMLElement>("[data-a]"); if (!el) return;
    if (el.dataset.a === "add") { adding = !adding; draw(); }
    else if (el.dataset.a === "pw") { const i = el.parentElement!.querySelector("input")!; i.type = i.type === "password" ? "text" : "password"; el.textContent = i.type === "password" ? "Show" : "Hide"; }
    else if (el.dataset.a === "go") {
      try { await api.old(`/api/accounts/switch/${el.dataset.v}`, { method: "POST" }); location.href = "/dashboard"; } catch (e) { bareToast(errMsg(e)); }
    }
  });
  root.addEventListener("submit", async (ev) => {
    ev.preventDefault(); const f = new FormData(ev.target as HTMLFormElement);
    try { await api.old("/api/accounts/add", { method: "POST", body: { email: String(f.get("email") || "").trim(), password: String(f.get("password") || "") } }); adding = false; await load(); draw(); bareToast("Account added"); }
    catch (e) { draw(errMsg(e)); }
  });
}
export const _frame = learnerFrame;
