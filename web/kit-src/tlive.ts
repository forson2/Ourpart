// Live classes on the teacher website, drawn as the teacher design's screens: Live classes (Web-Live, Web-Live-past,
// Web-Live-empty), Plan a class (Web-Plan-class) and Class ended (Web-Studio-ended). Same data as the app
// (/api/live-classes?mine=1). Classes are taught in the Eschool studio (/teacher-live/studio/<id>), never Zoom or Meet.
//   /teacher-live            coming up; ?tab=past past classes; ?plan=1 plan a class (&again=<id> copies one)
//   /teacher-live?ended=<id> how a class went
import { dt, plural } from "@/lib/teacher";

import { api, type Shell } from "./api";
import { IC, back, card, errMsg, failPage, head, none2, onAct } from "./licons";
import { subject } from "./tdash";
import { teacherFrame, toast } from "./tframe";
import { chips, dayEAT, kpis, later, row, tabs, tag, takeLater, tile, timeEAT, whenT } from "./tshared";
import { esc } from "./ui";

type Cls = {
  id: number; title: string; subject: string; grade: string; start: string; durationMin: number; state?: string; description?: string;
  topics?: string[]; peak_viewers?: number; went_live_at?: string | null; ended_at?: string | null; reminders?: number; joined?: number; messages?: number;
};
const L = { list: [] as Cls[], subjects: {} as Record<string, string>, skew: 0, sure: 0 };
const now = () => Date.now() + L.skew;
const endOf = (c: Cls) => (dt(c.start)?.getTime() ?? 0) + (c.durationMin || 60) * 60000;
const isPast = (c: Cls) => c.state === "ended" || (c.state !== "live" && endOf(c) + 15 * 60000 < now());
const subName = (k: string) => L.subjects[k] || k.charAt(0).toUpperCase() + k.slice(1);
const studio = (id: number) => `/teacher-live/studio/${id}`;
const GRADES = Array.from({ length: 12 }, (_, i) => `Grade ${i + 1}`);

async function load() {
  const d = await api.old<{ live_classes: Cls[]; subjects?: Record<string, string>; server_time?: string }>("/api/live-classes?mine=1");
  L.list = d.live_classes ?? [];
  L.subjects = d.subjects ?? {};
  L.skew = d.server_time ? Date.parse(d.server_time) - Date.now() : 0;
}

export async function renderTeacherLiveWeb(root: HTMLElement, s: Shell) {
  const q = new URLSearchParams(location.search);
  const main = teacherFrame(root, s, "live", "/teacher-live", "Live classes");
  main.innerHTML = `<p class="mu" aria-live="polite" style="margin-top: 12px">Loading your classes…</p>`;
  try { await load(); } catch (e) { failPage(main, "Live classes", e); return; }
  const t0 = takeLater(); if (t0) toast(t0);
  if (q.get("plan")) return planPage(main, Number(q.get("again") || 0), q.get("now") === "1");
  if (q.get("ended")) return endedPage(main, Number(q.get("ended")));
  listPage(main, q.get("tab") === "past" ? "past" : "up");
}

// ---------------------------------------------------------------- the list
function numbers() {
  const past = L.list.filter((c) => isPast(c) && c.went_live_at);
  const month = now() - 30 * 864e5;
  return `<ul class="rl">${row("Taught", String(past.length))}${row("Most at once", plural(Math.max(0, ...past.map((c) => c.peak_viewers || 0)), "learner"))}${row("Joined, last 30 days", String(past.filter((c) => (dt(c.start)?.getTime() ?? 0) >= month).reduce((t, c) => t + (c.joined || 0), 0)))}</ul>`;
}
const HOW: [string, string][] = [["Open the studio early", "Check your camera and microphone."], ["Press Go live", "Learners with a reminder are told."], ["Teach", "Share your screen and answer the chat."], ["Press End class", "If you forget, it ends by itself after 15 minutes."]];
function listPage(main: HTMLElement, tab: string) {
  main.dataset.tab = tab;
  const up = L.list.filter((c) => !isPast(c)).sort((a, b) => a.start.localeCompare(b.start));
  const past = L.list.filter(isPast).sort((a, b) => b.start.localeCompare(a.start));
  const upRow = (c: Cls, i: number) => {
    const sj = subject(subName(c.subject));
    const on = c.state === "live";
    return `<section class="card" style="flex-direction: row; display: flex; align-items: center; gap: 14px">${tile(sj.color, sj.icon)}<span class="gr"><b>${esc(c.title)}</b><span class="mu bl">${esc(c.grade)}, ${esc(whenT(c.start))}, ${c.durationMin} min</span><span class="mu bl">${on ? "Live now" : plural(c.reminders || 0, "reminder")} set</span></span>
<a class="bt${i === 0 || on ? "" : " q"}" href="${studio(c.id)}">${IC("video", 16)}${on ? "Back to the studio" : "Open studio"}</a><button type="button" class="ib" aria-label="Copy the watch link for ${esc(c.title)}" data-a="copy" data-v="${c.id}">${IC("link", 17)}</button><button type="button" class="ib" aria-label="Delete ${esc(c.title)}" data-a="del" data-v="${c.id}">${IC("trash", 17)}</button></section>`;
  };
  const pastRow = (c: Cls) => {
    const sj = subject(subName(c.subject));
    const taught = !!c.went_live_at;
    return `<li>${tile(sj.color, sj.icon)}<span class="gr"><a href="/teacher-live?ended=${c.id}" style="color: #191E33; text-decoration: none; font-weight: 600">${esc(c.title)}</a><span class="mu bl">${esc(c.grade)}, ${esc(whenT(c.start, false))}</span></span><span class="gr mu">${taught ? `${c.joined || 0} joined, ${c.peak_viewers || 0} at once, ${c.messages || 0} messages` : "You did not go live. You can still teach it."}</span>${taught ? "" : tag("Not taught", "rt")}<a class="bt q" href="/teacher-live?plan=1&again=${c.id}">Plan again</a></li>`;
  };
  const empty = !L.list.length;
  const body = empty ? `<section class="card"><h2 style="font-size: 17px; margin-bottom: 6px">Teach your first live class</h2><p class="mu" style="margin-bottom: 16px">Up to 30 learners watch, chat and raise hands. It all happens inside Eschool.</p><ol class="rl" style="list-style: none; padding: 0">${HOW.map(([b, m], i) => `<li>${tile("#EEF1FD", `<b style="color: #3451D9">${i + 1}</b>`, 34)}<span class="gr"><b>${b}</b><span class="mu bl">${m}</span></span></li>`).join("")}</ol><div class="act2"><a class="bt" href="/teacher-live?plan=1">${IC("cal", 16)}Plan a class</a><a class="bt q" href="/teacher-live?plan=1&now=1">${IC("video", 16)}Go live now</a></div></section>`
    : tab === "past" ? (past.length ? card("lvP", "Past classes", `<ul class="rl">${past.map(pastRow).join("")}</ul>`) : `<p class="mu card">No past classes yet.</p>`)
      : (up.length ? up.map(upRow).join("") : none2("live", "Nothing planned", "Plan a class, or go live now.", `<a class="bt" href="/teacher-live?plan=1">Plan a class</a>`));
  main.innerHTML = `${head("Live classes", "Teach live inside Eschool. Up to 30 learners can watch at once.", `<a class="bt q" href="/teacher-live?plan=1">${IC("cal", 16)}Plan a class</a><a class="bt" href="/teacher-live?plan=1&now=1">${IC("video", 16)}Go live now</a>`)}
${empty ? "" : tabs([["up", "Coming up"], ["past", "Past"]], tab)}
<div class="gm"><div class="st1">${body}</div><aside class="st1">${empty ? "" : card("lvN", "Your live classes", numbers(), `<a class="tx" href="/teacher-progress?tab=live">Numbers</a>`)}
${card("lvH", "How it works", `<ol class="rl" style="list-style: none; padding: 0">${HOW.map(([b, m], i) => `<li style="min-height: 0; padding: 9px 0; align-items: flex-start"><b style="width: 18px">${i + 1}</b><span class="gr"><b>${b}</b><span class="mu bl">${m}</span></span></li>`).join("")}</ol>`)}</aside></div>`;
  if (main.dataset.wired) return;
  main.dataset.wired = "1";
  onAct(main, async (a, v) => {
    const id = Number(v);
    const tab = main.dataset.tab || "up";
    if (a === "tab") { main.dataset.tab = v; history.replaceState(null, "", v === "past" ? "/teacher-live?tab=past" : "/teacher-live"); listPage(main, v); }
    else if (a === "copy") {
      const url = `${location.origin}/live?c=${id}`;
      try { await navigator.clipboard.writeText(url); toast("Watch link copied. Learners open it to see the class."); } catch { toast(url); }
    } else if (a === "del") {
      const c = L.list.find((x) => x.id === id);
      if (L.sure !== id) { L.sure = id; toast(`Tap delete again to remove “${c?.title}”. Learners with a reminder are told.`); return; }
      L.sure = 0;
      try { await api.old(`/api/live-classes/${id}`, { method: "DELETE" }); L.list = L.list.filter((x) => x.id !== id); toast("Class deleted"); listPage(main, tab); }
      catch (e) { toast(errMsg(e)); }
    }
  });
}

// ---------------------------------------------------------------- plan a class
function planPage(main: HTMLElement, again: number, startNow: boolean) {
  const src = L.list.find((c) => c.id === again);
  const keys = Object.keys(L.subjects);
  const f = {
    title: src?.title || "", subject: src?.subject || keys[0] || "math", grade: src?.grade || "Grade 10", now: startNow,
    day: dayEAT(new Date(now() + 864e5)), time: "17:00", minutes: src?.durationMin || 60, desc: src?.description || "", topics: (src?.topics || []).join("\n"),
  };
  const days = Array.from({ length: 60 }, (_, i) => { const d = new Date(now() + i * 864e5); return [dayEAT(d), d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Nairobi" })]; });
  const preview = () => {
    const sj = subject(subName(f.subject));
    const tp = f.topics.split("\n").map((t) => t.trim()).filter(Boolean).slice(0, 8);
    const at = f.now ? "Live now" : `${f.grade}, ${whenT(new Date(`${f.day}T${f.time}:00+03:00`).toISOString())}`;
    return `<div style="border-radius: 12px; overflow: hidden; border: 1px solid #E6E9F2"><div style="background: ${sj.color}; color: #FFFFFF; padding: 22px 16px; font-weight: 650; font-size: 16px">${esc(f.title || "Your class title")}</div><div style="padding: 14px 16px"><p class="mu">${esc(f.now ? `${f.grade}, live now` : at)}</p>${f.desc ? `<p style="margin: 6px 0">${esc(f.desc)}</p>` : ""}${tp.length ? `<b class="bl" style="margin: 10px 0 4px">What you’ll cover</b>${tp.map((t) => `<span class="mu bl">${esc(t)}</span>`).join("")}` : ""}</div></div>`;
  };
  const opt = (k: boolean, b: string, m: string) => `<button type="button" class="card" data-a="when" data-v="${k ? "now" : "later"}" aria-pressed="${f.now === k}" style="flex-direction: row; display: flex; align-items: center; gap: 12px; padding: 12px 14px; text-align: left; ${f.now === k ? "border: 2px solid #4361EE; background: #F3F5FF" : ""}"><i class="rdo" style="width: 18px; height: 18px; border-radius: 50%; border: 2px solid ${f.now === k ? "#4361EE" : "#BCC3D4"}; box-shadow: inset 0 0 0 3px #FFFFFF; background: ${f.now === k ? "#4361EE" : "#FFFFFF"}; flex: none"></i><span class="gr"><b class="bl">${b}</b><span class="mu">${m}</span></span></button>`;
  const draw = () => {
    const n = f.topics.split("\n").filter((t) => t.trim()).length;
    main.innerHTML = `${back("/teacher-live", "Live classes")}${head("Plan a class", "Up to 30 learners can watch, chat and raise hands.")}
<div class="gm"><div class="st1"><section class="card"><label class="lab">Title<input class="tin" id="pcT" maxlength="120" value="${esc(f.title)}" placeholder="Rates of reaction"></label>
<div class="g2"><label class="lab">Subject<select class="tin" id="pcS">${keys.map((k) => `<option value="${k}"${k === f.subject ? " selected" : ""}>${esc(subName(k))}</option>`).join("")}</select></label><label class="lab">Grade<select class="tin" id="pcG">${GRADES.map((g) => `<option${g === f.grade ? " selected" : ""}>${g}</option>`).join("")}</select></label></div>
<p class="lab" style="margin: 14px 0 8px">When</p><div class="g2">${opt(true, "Right now", "Opens the studio straight away")}${opt(false, "Schedule it", "Learners can set a reminder")}</div>
${f.now ? "" : `<div class="g2" style="margin-top: 12px"><label class="lab">Date<select class="tin" id="pcD">${days.map(([v, t]) => `<option value="${v}"${v === f.day ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label><label class="lab">Start<input class="tin" type="time" id="pcH" value="${f.time}" step="300"></label></div>`}
<p class="lab" style="margin: 14px 0 8px">Length</p>${chips([30, 45, 60, 90].map((m) => [String(m), `${m} min`] as [string, string]), String(f.minutes), "len", "Length")}
<label class="lab" style="margin-top: 14px">What it’s about<textarea class="tin" id="pcA" rows="3" maxlength="600" placeholder="Why some reactions are fast and others slow.">${esc(f.desc)}</textarea></label>
<div class="hb" style="margin-top: 12px"><label class="lab" for="pcP" style="margin: 0">Topics, one per line</label><span class="mu" id="pcPn">${n} of 8</span></div><textarea class="tin" id="pcP" rows="4" placeholder="Collision theory&#10;Temperature and concentration">${esc(f.topics)}</textarea>
<p class="mu" id="pcErr" role="alert" style="color: #C42B2B; margin-top: 8px"></p>
<div class="act2"><button type="button" class="bt" data-a="save">${f.now ? `${IC("video", 16)}Open the studio` : "Plan the class"}</button><a class="tx" href="/teacher-live">Cancel</a></div></section></div>
<aside class="st1">${card("pcHow", "How learners see it", `<div id="pcPrev">${preview()}</div>`)}</aside></div>`;
  };
  draw();
  const upd = () => { const p = document.getElementById("pcPrev"); if (p) p.innerHTML = preview(); };
  main.addEventListener("input", (ev) => {
    const t = ev.target as HTMLInputElement;
    if (t.id === "pcT") f.title = t.value;
    else if (t.id === "pcA") f.desc = t.value;
    else if (t.id === "pcP") { f.topics = t.value; document.getElementById("pcPn")!.textContent = `${t.value.split("\n").filter((x) => x.trim()).length} of 8`; }
    else if (t.id === "pcH") f.time = t.value;
    upd();
  });
  main.addEventListener("change", (ev) => {
    const t = ev.target as HTMLInputElement;
    if (t.id === "pcS") f.subject = t.value; else if (t.id === "pcG") f.grade = t.value; else if (t.id === "pcD") f.day = t.value; else if (t.id === "pcH") f.time = t.value;
    upd();
  });
  onAct(main, async (a, v) => {
    if (a === "when") { f.now = v === "now"; draw(); }
    else if (a === "len") { f.minutes = Number(v); document.querySelectorAll<HTMLElement>('[data-a="len"]').forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === v))); }
    else if (a === "save") {
      const err = (t: string) => { document.getElementById("pcErr")!.textContent = t; };
      const topics = f.topics.split("\n").map((t) => t.trim()).filter(Boolean);
      if (!f.title.trim()) { err("Give the class a title."); (document.getElementById("pcT") as HTMLElement).focus(); return; }
      if (topics.length > 8) { err("Up to 8 topics."); return; }
      const start = f.now ? new Date(now()) : new Date(`${f.day}T${f.time}:00+03:00`);
      if (!f.now && (Number.isNaN(start.getTime()) || start.getTime() + f.minutes * 60000 < now())) { err("That time has already passed."); return; }
      try {
        const d = await api.old<{ live_class: Cls }>("/api/live-classes", { method: "POST", body: { title: f.title.trim(), subject: f.subject, grade: f.grade, description: f.desc.trim(), topics, duration: f.minutes, start: start.toISOString() } });
        if (f.now) { location.href = studio(d.live_class.id); return; }
        later(`Class planned for ${whenT(start.toISOString())}. Learners can set a reminder.`); location.href = "/teacher-live";
      } catch (e) { err(errMsg(e)); }
    }
  });
}

// ---------------------------------------------------------------- how a class went
function endedPage(main: HTMLElement, id: number) {
  const c = L.list.find((x) => x.id === id);
  if (!c) { main.innerHTML = `${back("/teacher-live", "Live classes")}${none2("live", "Class not found", "", `<a class="bt" href="/teacher-live">Live classes</a>`)}`; return; }
  const st = dt(c.went_live_at), en = dt(c.ended_at);
  const mins = st && en ? Math.max(0, Math.round((en.getTime() - st.getTime()) / 60000)) : 0;
  main.innerHTML = `${back("/teacher-live?tab=past", "Live classes")}${head(c.went_live_at ? "Class ended" : "This class didn’t happen", `${esc(c.title)}. ${esc(whenT(c.start, false))}${st && en ? `, ${esc(timeEAT(c.went_live_at))} to ${esc(timeEAT(c.ended_at))}` : ""}.`, `<a class="bt" href="/teacher-live?plan=1&again=${c.id}">${IC("cal", 16)}Plan the next class</a>`)}
${c.went_live_at ? kpis([[`${mins} min`, "Live"], [c.joined || 0, "Learners joined"], [c.peak_viewers || 0, "Most at once"], [c.messages || 0, "Chat messages"]]) : ""}
<div class="gm"><div class="st1">${card("enW", "What happened", c.went_live_at ? `<p class="mu">${plural(c.joined || 0, "learner")} joined and up to ${c.peak_viewers || 0} watched at once. ${c.messages ? `They sent ${plural(c.messages, "chat message")}.` : "Nobody wrote in the chat."}</p>` : `<p class="mu">You didn’t go live, so no learner was taught. You can plan it again.</p>`)}</div>
<aside class="st1">${card("enRec", "Recording", `<p class="mu">Kept for Eschool. Only admins can watch it.</p>`)}${card("enR", "Ratings", `<p class="mu">Learners rate a class after it ends. You see their ratings in Progress.</p>`, `<a class="tx" href="/teacher-progress?tab=live">Progress</a>`)}</aside></div>`;
}
