// Settings, Help, Notifications and Search on the teacher website, drawn as the teacher design's screens: Settings with
// Profile, Teaching, Earnings, Notifications, Security, Privacy, Appearance and Policies (Web-Settings, Web-Set-*),
// What families see (Web-Set-visible), Help with My tickets, Questions and Contact us (Web-Help, Web-Help-empty,
// Web-Help-questions, Web-Contact), a ticket (Web-Ticket), Notifications (Web-Notifications) and Search (Web-Search).
// Same data as the app: /api/profile/details, /api/tutor-profile, /api/teacher/payout-info, /api/notification-prefs,
// /api/account/*, /api/settings, /api/privacy, /api/complaints, /api/notifications. Money is in KES with its status;
// Eschool keeps 15% and pays on the 1st.
//   /teacher-settings?s=profile|teaching|earnings|notifications|security|privacy|appearance|policies|visible
//   /teacher-support?tab=tickets|questions|contact  ?t=<ticket>      /notifications      /search?q=
import { setThemeMode } from "./theme";
import { skLines, skeleton } from "../src/lib/skeleton";
import { TEACHER_CATEGORIES, TEACHER_FAQ, TEACHER_PRIORITIES, statusOf, type Ticket } from "@/lib/support";
import { getCourses } from "@/lib/courses";
import { listOf, money, plural, type Eng, type Profile } from "@/lib/teacher";

import { api, type Shell } from "./api";
import { IC, avatar, back, card, errMsg, failPage, head, onAct } from "./licons";
import { subject } from "./tdash";
import { teacherFrame, toast } from "./tframe";
import { later, row, tabs, tag, takeLater, tile, whenT } from "./tshared";
import { esc } from "./ui";

const sw = (label: string, on: boolean, a: string, v = "") => `<button type="button" role="switch" class="togl" aria-label="${esc(label)}" aria-checked="${on}" data-a="${a}" data-v="${esc(v)}"></button>`;
const radio = (name: string, val: string, cur: string, b: string, m = "") => `<label style="display: flex; gap: 12px; align-items: flex-start; padding: 9px 0; cursor: pointer"><input type="radio" name="${name}" value="${val}"${val === cur ? " checked" : ""} style="margin-top: 3px; accent-color: #4361EE"><span class="gr"><b class="bl" style="font-weight: 600">${b}</b>${m ? `<span class="mu">${m}</span>` : ""}</span></label>`;
const formObj = (f: HTMLFormElement) => { const o: Record<string, string> = {}; new FormData(f).forEach((v, k) => { o[k] = String(v); }); return o; };
const SECTIONS: [string, string, string][] = [["profile", "Profile", "users"], ["teaching", "Teaching", "users"], ["earnings", "Earnings", "card"], ["notifications", "Notifications", "bell"], ["security", "Security", "shield"], ["privacy", "Privacy", "lock"], ["appearance", "Appearance", "eye"], ["policies", "Policies", "file"]];
const ZONES: [string, string][] = [["Africa/Nairobi", "East Africa Time (Nairobi)"], ["Africa/Kampala", "East Africa Time (Kampala)"], ["Africa/Dar_es_Salaam", "East Africa Time (Dar es Salaam)"], ["Africa/Kigali", "Central Africa Time (Kigali)"], ["Africa/Lagos", "West Africa Time (Lagos)"], ["Africa/Johannesburg", "South Africa Time"], ["Europe/London", "London"], ["Asia/Dubai", "Dubai"]];
type Details = { details: Record<string, string> };
type Payout = { currency: string; mpesa_available: boolean; phone: string | null; pay_day: number; share_pct: number; this_month: { net: number; gross?: number; taught: number; waiting?: number; fee?: number }; owed: { month: string; lessons?: number; net: number; gross?: number }[]; paid: { month: string; lessons?: number; net: number; gross?: number; reference?: string; paid_at?: string }[] };
type NP = { categories: { key: string; desc: string }[]; prefs: Record<string, boolean> };
type Priv = { privacy: Record<string, string | boolean> };
type Sec = { checks: { ok: boolean; label: string }[] };
const NOTE_NAMES: Record<string, [string, string]> = { messages: ["Messages", "When someone writes to you"], tutoring: ["Private teaching", "Requests, bookings and lesson reports"], reviews: ["Reviews", "When a learner or parent reviews you"], followers: ["Followers", "New followers and friends"], announcements: ["News from Eschool", ""] };
const MONTH = (m: string) => { const [y, mo] = m.split("-").map(Number); return new Date(Date.UTC(y, mo - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }); };

// ================================================================ Settings
export async function renderTeacherSettingsWeb(root: HTMLElement, s: Shell) {
  const main = teacherFrame(root, s, "settings", "/teacher-settings", "Settings");
  const q = new URLSearchParams(location.search);
  let sec = q.get("s") || location.hash.slice(1) || "profile";
  if (sec === "visible") return visiblePage(main);
  if (!SECTIONS.some(([k]) => k === sec)) sec = "profile";
  const D = { det: null as Details | null, prof: {} as Profile, po: null as Payout | null, eng: [] as Eng[], np: null as NP | null, priv: null as Priv | null, acc: null as { account: { loginNotifications?: boolean; sessionTimeoutMinutes?: number } } | null, sec: null as Sec | null, tap: "", pct: 0 };
  const loadAll = async () => {
    const [det, tp] = await Promise.all([api.old<Details>("/api/profile/details"), api.old<{ profile?: Profile }>("/api/tutor-profile").catch(() => ({ profile: {} as Profile }))]);
    D.det = det; D.prof = tp.profile ?? {};
    const d = det.details, p = D.prof;
    const have = [d.firstname, d.lastname, d.phone, d.city, p.headline, p.bio, listOf(p.subjects).length, listOf(p.levels).length, p.rate, p.availability];
    D.pct = Math.round((have.filter(Boolean).length / have.length) * 100);
  };
  const load = async () => {
    if (sec === "earnings") [D.po, D.eng] = await Promise.all([api.old<Payout>("/api/teacher/payout-info"), api.old<{ engagements: Eng[] }>("/api/tutoring/teacher").then((x) => x.engagements ?? []).catch(() => [])]);
    if (sec === "notifications") D.np = await api.old<NP>("/api/notification-prefs");
    if (sec === "privacy") D.priv = await api.old<Priv>("/api/privacy");
    if (sec === "security") [D.acc, D.sec] = await Promise.all([api.old<typeof D.acc & object>("/api/settings"), api.old<Sec>("/api/account/security").catch(() => null)]);
  };
  const section = (): string => {
    const d = D.det!.details, p = D.prof;
    if (sec === "profile") {
      const f = (k: string, l: string, type = "text", extra = "") => `<label class="lab">${l}<input class="tin" name="${k}" type="${type}" value="${esc(d[k] || "")}" ${extra}></label>`;
      return `<form class="card" id="stP"><h2 style="margin-bottom: 12px">Personal details</h2><div class="g2" style="gap: 14px">${f("firstname", "First name", "text", 'maxlength="40" required')}${f("lastname", "Last name", "text", 'maxlength="40" required')}<div>${f("phone", "Phone", "tel", 'maxlength="20" placeholder="0712 345 678"')}<p class="mu">Families never see this</p></div>${f("city", "Town or city", "text", 'maxlength="60"')}</div>
<label class="lab" style="margin-top: 14px">About you<textarea class="tin" name="bio" rows="3" maxlength="500">${esc(d.bio || "")}</textarea></label>
<label class="lab" style="margin-top: 14px; max-width: 320px">Time zone<select class="tin" name="timezone">${ZONES.map(([k, l]) => `<option value="${k}"${k === (d.timezone || "Africa/Nairobi") ? " selected" : ""}>${l}</option>`).join("")}</select></label>
<p class="mu" style="margin-top: 12px">Email: <b style="color: #191E33">${esc(d.email)}</b>. You sign in with it.</p><div class="act2"><button class="bt">Save changes</button></div></form>`;
    }
    if (sec === "teaching") {
      const on = p.accepting !== 0;
      return `${card("stTk", "Taking new learners", `<div class="hb"><span class="gr"><b>Parents can send you requests</b><span class="mu bl">${on ? "Turn off when you are full" : "New requests are paused. Families you teach aren’t affected."}</span></span>${sw("Taking new learners", on, "take")}</div>`)}
${card("stPl", "Private lessons", `<ul class="rl">${row("Fee, shown to parents only", p.rate ? money(p.rate) : "Not set")}${row("Length", `${p.session_minutes || 60} minutes`)}${row("Based in", esc(p.location || "Not added"))}${row("When you are available", esc(p.availability || "Not added yet"))}</ul>`, `<a class="tx" href="/teacher-parent?details=1">Edit</a>`)}
${card("stTp", "Teaching profile", `<ul class="rl"><li><span class="gr"><b>Headline, subjects and qualifications</b><span class="mu bl">What families read first</span></span><a class="pill" href="/teacher-profile?edit=1">Edit</a></li><li><span class="gr"><b>What families see</b><span class="mu bl">Look at your page as a parent does</span></span><a class="pill" href="/teacher-profile?visitor=1">Open</a></li><li><span class="gr"><b>What is public and what isn’t</b><span class="mu bl">The rules for your page</span></span><a class="pill" href="/teacher-settings?s=visible">Read</a></li></ul>`)}`;
    }
    if (sec === "earnings" && D.po) {
      const po = D.po, owed = po.owed ?? [];
      const nx = (() => { const t = new Date(); return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + (t.getUTCDate() >= (po.pay_day || 1) ? 1 : 0), po.pay_day || 1)); })();
      const due = owed.reduce((t, m) => t + Number(m.net || 0), 0) + Number(po.this_month?.net || 0);
      const gross = owed.reduce((t, m) => t + Number(m.gross || 0), 0) + Number(po.this_month?.gross || 0);
      const live = D.eng.filter((e) => e.status === "active");
      const booked = live.reduce((t, e) => t + (e.sessions_booked || 0), 0), left = live.reduce((t, e) => t + (e.sessions_left || 0), 0);
      const checking = live.flatMap((e) => e.sessions ?? []).filter((x) => x.status === "review").length;
      const fee = (n: number) => money(Math.round(n * Number(D.prof.rate || 0)));
      const hist: [string, number, number, number, string, "" | "gt"][] = [
        [`${new Date().toLocaleDateString("en-GB", { month: "long", timeZone: "Africa/Nairobi" })}, so far`, po.this_month?.taught || 0, Number(po.this_month?.gross || 0), Number(po.this_month?.net || 0), "Waiting", ""],
        ...owed.map((m) => [MONTH(m.month), m.lessons || 0, Number(m.gross || 0), Number(m.net || 0), "Waiting", ""] as [string, number, number, number, string, ""]),
        ...(po.paid ?? []).map((m) => [MONTH(m.month), m.lessons || 0, Number(m.gross || 0), Number(m.net || 0), m.paid_at ? `Paid ${whenT(m.paid_at, false)}` : "Paid", "gt"] as [string, number, number, number, string, "gt"]),
      ];
      return `<section class="card" style="flex-direction: row; display: flex; align-items: center; gap: 16px; background: #4361EE; color: #FFFFFF; flex-wrap: wrap">${tile("rgba(255,255,255,.18)", IC("card", 18), 40)}<span class="gr"><span class="bl">Next pay, ${nx.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })}</span><b class="bl" style="font-size: 24px">${money(due)}</b></span><span style="text-align: right; opacity: .92">${plural(po.this_month?.taught || 0, "lesson")} this month${gross ? `, ${money(gross)}` : ""}<br>minus Eschool’s ${po.share_pct || 15}%${gross ? `, ${money(Math.round(gross * (po.share_pct || 15) / 100))}` : ""}</span></section>
${card("seW", "Waiting for lessons to be taught", `<ul class="rl">${row(plural(booked, "lesson") + " booked", fee(booked))}${row(plural(left, "lesson") + " to book", fee(left))}${row(plural(checking, "lesson") + " being checked", fee(checking))}</ul>`)}
<form class="card" id="stPay"><h2 style="margin-bottom: 10px">Where we send your pay</h2>${po.mpesa_available ? `<label class="lab">M-Pesa number</label><div style="display: flex; gap: 10px; flex-wrap: wrap"><input class="tin" name="phone" type="tel" maxlength="16" value="${esc(po.phone || "")}" placeholder="0712 345 678" style="margin: 0; max-width: 260px" aria-label="M-Pesa number"><button class="bt">Save number</button></div><p class="mu" style="margin-top: 8px">Only you and the Eschool team can see it.</p>` : `<p class="mu">Eschool will tell you how pay is sent where you live.</p>`}</form>
${card("seH", "Pay history", `<div class="tbw"><table class="tbl"><thead><tr><th>Month</th><th>Lessons</th><th>Families paid</th><th>Status</th><th>You got</th></tr></thead><tbody>${hist.map(([m, l, g, n, st, tone]) => `<tr><td><b>${esc(m)}</b></td><td>${l}</td><td>${money(g)}</td><td>${tag(st, tone)}</td><td><b>${money(n)}</b></td></tr>`).join("")}</tbody></table></div><p class="mu" style="margin-top: 10px">Families pay Eschool, never you. Eschool keeps ${po.share_pct || 15}% and pays you on the ${po.pay_day === 1 ? "1st" : po.pay_day} of each month.</p>`)}`;
    }
    if (sec === "notifications" && D.np) {
      return `${card("snY", "You choose", `<ul class="rl">${D.np.categories.map((c) => { const [t, m] = NOTE_NAMES[c.key] ?? [c.key, c.desc]; return `<li><span class="gr"><b>${esc(t)}</b>${m ? `<span class="mu bl">${esc(m)}</span>` : ""}</span>${sw(t, D.np!.prefs[c.key] !== false, "np", c.key)}</li>`; }).join("")}</ul>`)}
${card("snA", "Always on", `<ul class="rl">${row("Payments", "Confirmed or not confirmed")}${row("Help", "Replies to your tickets")}${row("Account security", "Password changes and sign-ins")}</ul>`)}`;
    }
    if (sec === "security") {
      const acc = D.acc?.account ?? {};
      return `<form class="card" id="stPw"><h2 style="margin-bottom: 12px">Change password</h2><div style="display: grid; gap: 12px; max-width: 360px"><label class="lab">Current password<input class="tin" name="current" type="password" autocomplete="current-password" required></label><label class="lab">New password<input class="tin" name="next" type="password" autocomplete="new-password" minlength="8" placeholder="At least 8 characters" required></label><label class="lab">New password again<input class="tin" name="again" type="password" autocomplete="new-password" minlength="8" required></label></div><p class="err" role="alert" id="pwE" style="margin-top: 8px"></p><div class="act2"><button class="bt">Change password</button></div></form>
${card("ssS", "Sign-in", `<ul class="rl"><li><span class="gr"><b>Sign-in alerts</b><span class="mu bl">Tell me when a new device signs in</span></span>${sw("Sign-in alerts", acc.loginNotifications !== false, "alerts")}</li><li><span class="gr"><b>Sign out when idle</b><span class="mu bl">After 30 minutes, with a 1-minute warning</span></span>${sw("Sign out when idle", (acc.sessionTimeoutMinutes ?? 30) > 0, "idle")}</li></ul>`)}
${card("ssD", "All devices", `<div class="hb"><span class="mu">Sign out everywhere, including this one.</span><button type="button" class="pill" style="color: #C42B2B" data-a="allOut">${D.tap === "all" ? "Tap again to sign out" : "Sign out everywhere"}</button></div>`)}`;
    }
    if (sec === "privacy" && D.priv) {
      const pv = D.priv.privacy;
      return `${card("spP", "Who can see your profile", `<form id="pvVis">${radio("vis", "everyone", String(pv.profile_visibility), "Everyone", "Best, so families can find you")}${radio("vis", "teachers", String(pv.profile_visibility), "Teachers only")}${radio("vis", "private", String(pv.profile_visibility), "Only me")}</form>`)}
${card("spM", "Who can message and call you", `<form id="pvMsg">${radio("msg", "everyone", String(pv.messages_from), "Everyone")}${radio("msg", "following", String(pv.messages_from), "People I follow")}${radio("msg", "teachers", String(pv.messages_from), "Teachers only")}</form><p class="mu" style="margin-top: 6px">Families you already teach can always write to you.</p>`)}
${card("spD", "Search and data", `<ul class="rl"><li><span class="gr"><b>Show me in search</b><span class="mu bl">Families can find you by name</span></span>${sw("Show me in search", pv.searchable !== false, "pv", "searchable")}</li><li><span class="gr"><b>Download my data</b><span class="mu bl">One file with everything</span></span><a class="pill" href="/api/privacy/export" download>Download</a></li></ul>`)}`;
    }
    if (sec === "appearance") {
      const k = (n: string) => `settings.${n}.${s.email}`;
      const m0 = localStorage.getItem(k("themeMode")) || "light", size = localStorage.getItem(k("fontSize")) || "16";
      const mode = m0 === "auto" ? "system" : m0;
      const th = (v: string, l: string, bg: string) => `<button type="button" data-a="mode" data-v="${v}" aria-pressed="${mode === v}" style="border: ${mode === v ? "2px solid #4361EE" : "1px solid #E1E5EF"}; border-radius: 12px; padding: 8px; background: #FFFFFF; width: 140px; cursor: pointer"><span data-nodark style="display: block; height: 52px; border-radius: 8px; background: ${bg}; border: 1px solid #E1E5EF"></span><b class="bl" style="margin-top: 8px">${l}</b></button>`;
      return `${card("saT", "Theme", `<div style="display: flex; gap: 12px; flex-wrap: wrap">${th("light", "Light", "#F4F6FB")}${th("dark", "Dark", "#131A2E")}${th("system", "Same as device", "linear-gradient(90deg, #F4F6FB 50%, #131A2E 50%)")}</div>`)}
${card("saS", "Text size", `<div class="seg" role="group" aria-label="Text size" style="width: max-content; margin: 0 0 12px">${[["14", "Small"], ["16", "Default"], ["18", "Large"], ["20", "Extra large"]].map(([v, l]) => `<button type="button" aria-pressed="${size === v}" data-a="size" data-v="${v}">${l}</button>`).join("")}</div><p style="font-size: ${size}px">This is how your pages will look.</p>`)}`;
    }
    if (sec === "policies") {
      return `${card("plT", "Teacher terms of service", `<ul class="rl">${["Lessons happen in Eschool calls, never Zoom or Meet.", "Families pay Eschool. Eschool pays you once a month and keeps 15%.", "If you stop teaching a family, lessons not taught are refunded."].map((t) => `<li style="min-height: 0; padding: 9px 0">${IC("check", 16)}<span class="gr">${t}</span></li>`).join("")}</ul><a class="bt q" style="margin-top: 12px" href="/policies#terms">Read the full terms</a>`)}
${card("plP", "Privacy policy", `<p class="mu" style="margin-bottom: 12px">What Eschool keeps about you, who sees it and how long it is kept.</p><a class="bt q" href="/policies#privacy">Read the privacy policy</a>`)}`;
    }
    return skLines(3);
  };
  const draw = () => {
    main.innerHTML = head("Settings", `Your profile is ${D.pct}% complete.`) + `<div style="display: grid; grid-template-columns: 200px minmax(0, 1fr); gap: 20px; align-items: start"><nav aria-label="Settings sections" style="display: grid; gap: 2px">${SECTIONS.map(([k, l, ic]) => `<button type="button" data-a="sec" data-v="${k}" aria-current="${k === sec ? "page" : "false"}" style="display: flex; align-items: center; gap: 10px; padding: 9px 12px; border-radius: 10px; border: ${k === sec ? "1px solid #E1E5EF" : "1px solid transparent"}; background: ${k === sec ? "#FFFFFF" : "transparent"}; color: ${k === sec ? "#3451D9" : "#191E33"}; font-weight: ${k === sec ? 650 : 500}; text-align: left; cursor: pointer">${IC(ic, 16)}${l}</button>`).join("")}</nav><div class="st1">${section()}</div></div>`;
  };
  try { await loadAll(); await load(); } catch (e) { failPage(main, "Settings", e); return; }
  const t0 = takeLater(); if (t0) toast(t0);
  draw();
  main.addEventListener("submit", async (ev) => {
    ev.preventDefault(); const f = ev.target as HTMLFormElement; const d = formObj(f);
    try {
      if (f.id === "stP") {
        if (!d.firstname.trim() || !d.lastname.trim()) { toast("Add your first and last name."); return; }
        await api.old("/api/profile/details", { method: "POST", body: { firstname: d.firstname.trim(), lastname: d.lastname.trim(), phone: d.phone.trim(), city: d.city.trim(), bio: d.bio.trim(), timezone: d.timezone } });
        await loadAll(); toast("Changes saved"); draw();
      } else if (f.id === "stPay") {
        const phone = (d.phone || "").replace(/\s/g, "");
        if (!/^(\+?254|0)?7\d{8}$|^(\+?254|0)?1\d{8}$/.test(phone)) { toast("Enter an M-Pesa number like 0712 345 678."); return; }
        D.po = await api.old<Payout>("/api/teacher/payout-info", { method: "POST", body: { phone } }); toast("M-Pesa number saved"); draw();
      } else if (f.id === "stPw") {
        const e = document.getElementById("pwE")!;
        if (d.next !== d.again) { e.textContent = "The new passwords don’t match."; return; }
        const r = await api.old<{ message?: string }>("/api/account/change-password", { method: "POST", body: { currentPassword: d.current, newPassword: d.next } }); f.reset(); e.textContent = ""; toast(r.message || "Password changed");
      }
    } catch (x) { const e = f.querySelector(".err"); if (e) e.textContent = errMsg(x); else toast(errMsg(x)); }
  });
  main.addEventListener("change", async (ev) => {
    const t = ev.target as HTMLInputElement;
    try {
      if (t.name === "vis") { D.priv = await api.old<Priv>("/api/privacy", { method: "POST", body: { profile_visibility: t.value } }); toast("Saved"); }
      else if (t.name === "msg") { D.priv = await api.old<Priv>("/api/privacy", { method: "POST", body: { messages_from: t.value } }); toast("Saved"); }
    } catch (e) { toast(errMsg(e)); }
  });
  onAct(main, async (a, v, el) => {
    const on = el.getAttribute("aria-checked") !== "true";
    try {
      if (a === "sec") { sec = v; D.tap = ""; history.replaceState(null, "", `/teacher-settings?s=${v}`); await load(); }
      else if (a === "take") {
        const p = D.prof;
        await api.old("/api/tutor-profile", { method: "POST", body: { headline: p.headline || "", bio: p.bio || "", subjects: listOf(p.subjects), levels: listOf(p.levels), qualifications: listOf(p.qualifications), experience_years: p.experience_years ?? null, rate: p.rate ?? null, session_minutes: p.session_minutes || 60, mode: p.mode || "online", location: p.location || "", availability: p.availability || "", accepting: on } });
        D.prof = { ...p, accepting: on ? 1 : 0 }; toast(on ? "You’re taking new learners." : "New requests are paused. Families you teach aren’t affected.");
      } else if (a === "np") { D.np = await api.old<NP>("/api/notification-prefs", { method: "POST", body: { [v]: on } }); toast("Saved"); }
      else if (a === "pv") { D.priv = await api.old<Priv>("/api/privacy", { method: "POST", body: { [v]: on } }); toast("Saved"); }
      else if (a === "alerts") { await api.old("/api/settings", { method: "POST", body: { account: { loginNotifications: on } } }); D.acc = { account: { ...(D.acc?.account ?? {}), loginNotifications: on } }; toast("Saved"); }
      else if (a === "idle") { await api.old("/api/settings", { method: "POST", body: { account: { sessionTimeoutMinutes: on ? 30 : 0 } } }); D.acc = { account: { ...(D.acc?.account ?? {}), sessionTimeoutMinutes: on ? 30 : 0 } }; toast("Saved"); }
      else if (a === "allOut") {
        if (D.tap !== "all") { D.tap = "all"; toast("Tap again to sign out on every device, this one too."); draw(); return; }
        await api.old("/api/account/devices/signout-others", { method: "POST" }).catch(() => undefined);
        location.href = "/logout"; return;
      } else if (a === "size" || a === "mode") {
        if (a === "mode") setThemeMode(v as "light" | "dark" | "system");
        else {
          try { localStorage.setItem(`settings.fontSize.${s.email}`, v); } catch { /* private window */ }
          await api.old("/api/settings", { method: "POST", body: { account: { appearance: { fontSize: Number(v) } } } }).catch(() => undefined);
        }
        if (a === "size") document.documentElement.style.fontSize = `${v}px`;
        toast("Saved");
      } else return;
      draw();
    } catch (e) { toast(errMsg(e)); }
  });
}
function visiblePage(main: HTMLElement) {
  const li = (ok: boolean, t: string) => `<li style="min-height: 0; padding: 10px 0">${ok ? `<span style="color: #14713A">${IC("check", 17)}</span>` : `<span style="color: #C42B2B">${IC("x", 17)}</span>`}<span class="gr">${t}</span></li>`;
  main.innerHTML = `${back("/teacher-settings?s=teaching", "Settings")}${head("What families see", "So you always know what is public.", `<a class="bt q" href="/teacher-profile?visitor=1">${IC("eye", 16)}See my public page</a>`)}
<div class="g2">${card("vCan", "They can see", `<ul class="rl">${li(true, "Your name, headline, subjects, grades and qualifications")}${li(true, "Your public resources and live classes")}${li(true, "Your rating, reviews and answers")}${li(true, "Parents only: your lesson fee, length and availability")}</ul>`)}${card("vNo", "They never see", `<ul class="rl">${li(false, "Your email, phone number or home address")}${li(false, "Resources set to “Only me”")}${li(false, "Your schedule, notes and day marks")}${li(false, "Your settings, sign-in history or other families you teach")}</ul>`)}</div>
<p class="say" role="note" style="display: flex; gap: 10px; background: #EEF1FD; border-radius: 12px; padding: 12px 14px; margin-top: 16px">${IC("shield", 17)}<span><b class="bl">Keep it that way.</b>Never put your phone number or email in your profile or messages.</span></p>`;
}

// ================================================================ Help
const fmt = (t: string) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\[(.+?)\]\(@?(\/?[^)]*)\)/g, (_m, l, h) => `<a class="tx" href="${h.startsWith("/") ? h : `/${h}`}">${l}</a>`).replace(/\n- /g, "<br>• ").replace(/\n/g, "<br>");
const REPLY: [string, string][] = [["Urgent", "A few hours"], ["Payouts", "Same day"], ["Everything else", "1 working day"]];
export async function renderTeacherSupportWeb(root: HTMLElement, s: Shell) {
  const main = teacherFrame(root, s, "help", "/teacher-support", "Help");
  const q = new URLSearchParams(location.search);
  const H = { tab: q.get("tab") || "", qq: "", topic: "", open: -1, tickets: [] as Ticket[], pri: "medium", cat: q.get("topic") || "tutoring" };
  const loadT = async () => { H.tickets = (await api.old<{ complaints: Ticket[] }>("/api/complaints/mine").catch(() => ({ complaints: [] as Ticket[] }))).complaints ?? []; };
  await loadT();
  const t0 = takeLater(); if (t0) toast(t0);
  if (q.get("t")) return ticketPage(main, H.tickets, Number(q.get("t")), loadT);
  if (!H.tab) H.tab = H.tickets.length ? "tickets" : "empty";
  const aside = () => `${card("hpR", "Reply times", `<ul class="rl">${REPLY.map(([a, b]) => row(a, b)).join("")}</ul>`)}${card("hpD", "A child in danger?", `<p class="mu">Call your local emergency number first. Then send us an urgent ticket.</p>`)}`;
  const draw = () => {
    const T3: [string, string][] = [["tickets", "My tickets"], ["questions", "Questions"], ["contact", "Contact us"]];
    let body = "";
    if (H.tab === "empty") {
      const most = [7, 12, 8].map((i) => TEACHER_FAQ[i]).filter(Boolean);
      body = `<div class="gm"><div class="st1"><section class="card">${tile("#EEF1FD", IC("help", 22).replace("<svg", '<svg style="color: #3451D9"'), 48)}<h2 style="font-size: 22px; margin: 14px 0 6px">You haven’t sent any tickets</h2><p class="mu" style="margin-bottom: 16px">When you do, the team’s replies show here and in your notifications.</p><div class="act2" style="margin: 0"><button type="button" class="bt" data-a="tab" data-v="contact">New ticket</button><button type="button" class="bt q" data-a="tab" data-v="questions">Read the questions</button></div></section></div>
<aside class="st1">${card("hpM", "Asked most", `<ul class="rl">${most.map((x) => `<li><span class="gr"><b>${esc(x[1])}</b></span><button type="button" class="pill" data-a="read" data-v="${TEACHER_FAQ.indexOf(x)}">Read</button></li>`).join("")}</ul>`)}</aside></div>`;
    } else if (H.tab === "tickets") {
      body = `<div class="gm"><div class="st1">${card("hpT", "My tickets", H.tickets.length ? `<ul class="rl">${H.tickets.map((t) => { const st = statusOf(t); return `<li><span class="gr"><b>${esc(t.subject)}</b><span class="mu bl">${esc(TEACHER_CATEGORIES.find((c) => c.v === t.category)?.short || t.category)}, ${esc(whenT(t.created_at, false))}</span></span>${t.new_reply ? tag("New reply", "nt2") : tag(st.label, st.tone === "resolved" ? "gt" : "")}<a class="pill" href="/teacher-support?t=${t.id}">Open</a></li>`; }).join("")}</ul>` : `<p class="mu">No tickets yet.</p>`)}</div><aside class="st1">${aside()}</aside></div>`;
    } else if (H.tab === "questions") {
      const qq = H.qq.trim().toLowerCase();
      const shown = TEACHER_FAQ.map((x, i) => ({ x, i })).filter(({ x }) => (!H.topic || x[0] === H.topic) && (!qq || `${x[1]} ${x[2]}`.toLowerCase().includes(qq)));
      const topics: [string, string][] = [["", "All"], ["tutoring", "Private teaching"], ["live", "Live classes"], ["profile", "Profile"], ["uploads", "Uploads"], ["schedule", "Schedule"], ["account", "Account"]];
      body = `<label class="fld" style="max-width: 520px; margin-bottom: 12px">${IC("search", 16)}<input type="search" id="hpQ" aria-label="Search the questions" placeholder="Try payout, studio or review" value="${esc(H.qq)}"></label><div class="chs" style="margin-bottom: 14px">${topics.map(([k, l]) => `<button type="button" class="ch" aria-pressed="${H.topic === k}" data-a="topic" data-v="${k}">${l}</button>`).join("")}</div>
<div class="gm"><div class="st1"><section class="card">${shown.length ? shown.map(({ x, i }) => `<div style="border-bottom: 1px solid #EEF0F6"><button type="button" data-a="qa" data-v="${i}" aria-expanded="${H.open === i}" style="display: flex; width: 100%; justify-content: space-between; align-items: center; padding: 13px 2px; font-weight: 600; background: none; border: 0; text-align: left; cursor: pointer; color: #191E33">${esc(x[1])}<span aria-hidden="true">${H.open === i ? "−" : "+"}</span></button>${H.open === i ? `<p class="mu" style="padding: 0 2px 14px">${fmt(x[2])}</p>` : ""}</div>`).join("") : `<p class="mu">No question matches. <button type="button" class="tx" data-a="tab" data-v="contact">Ask the team</button></p>`}</section></div><aside class="st1">${aside()}</aside></div>`;
    } else {
      const pr = TEACHER_PRIORITIES.find((p) => p.v === H.pri)!;
      body = `<div class="gm"><div class="st1"><form class="card" id="hpF"><h2 style="margin-bottom: 12px">Tell us about it</h2><label class="lab">Topic<select class="tin" name="category">${TEACHER_CATEGORIES.map((c) => `<option value="${c.v}"${c.v === H.cat ? " selected" : ""}>${esc(c.l)}</option>`).join("")}</select></label>
<label class="lab" style="margin-top: 12px">Subject<input class="tin" name="subject" maxlength="120" required placeholder="About my December payout"></label>
<p class="lab" style="margin: 14px 0 8px">How urgent is it?</p><div class="seg" role="group" aria-label="How urgent is it?" style="width: max-content; margin: 0">${TEACHER_PRIORITIES.map((p) => `<button type="button" aria-pressed="${H.pri === p.v}" data-a="pri" data-v="${p.v}">${p.l}</button>`).join("")}</div><p class="mu" id="hpPd" style="margin-top: 6px">${esc(pr.d)}.</p>
<label class="lab" style="margin-top: 14px">What happened?<textarea class="tin" name="description" rows="5" maxlength="2000" placeholder="Tell us what happened"></textarea></label><p class="err" role="alert" id="hpE" style="margin-top: 6px"></p>
<div class="act2"><button class="bt">Send ticket</button></div><p class="mu">Only you and the Eschool support team can see this.</p></form></div><aside class="st1">${aside()}</aside></div>`;
    }
    main.innerHTML = head("Help", "Answers to common questions, and a direct line to the Eschool team.", `<button type="button" class="bt" data-a="tab" data-v="contact">${IC("plus", 16)}New ticket</button>`) + (H.tab === "empty" ? "" : tabs(T3, H.tab)) + body;
  };
  draw();
  main.addEventListener("input", (ev) => { const el = ev.target as HTMLInputElement; if (el.id === "hpQ") { H.qq = el.value; H.open = -1; draw(); const i = document.getElementById("hpQ") as HTMLInputElement; i.focus(); i.setSelectionRange(i.value.length, i.value.length); } });
  main.addEventListener("change", (ev) => { const el = ev.target as HTMLSelectElement; if (el.name === "category") H.cat = el.value; });
  main.addEventListener("submit", async (ev) => {
    ev.preventDefault(); const f = ev.target as HTMLFormElement; const d = formObj(f);
    const err = document.getElementById("hpE")!;
    if (!d.subject.trim()) { err.textContent = "Give your ticket a subject."; return; }
    if (d.description.trim().length < 10) { err.textContent = "Tell us a little more (10 letters or more)."; return; }
    try {
      const r = await api.old<{ complaint?: { id: number } }>("/api/complaints", { method: "POST", body: { subject: d.subject.trim(), category: d.category, priority: H.pri, description: d.description.trim() } });
      later("Ticket sent. The team’s reply shows here and in your notifications.");
      location.href = r.complaint?.id ? `/teacher-support?t=${r.complaint.id}` : "/teacher-support?tab=tickets";
    } catch (e) { err.textContent = errMsg(e); }
  });
  onAct(main, (a, v) => {
    if (a === "tab") { H.tab = v; history.replaceState(null, "", `/teacher-support?tab=${v}`); }
    else if (a === "topic") H.topic = v;
    else if (a === "qa") H.open = H.open === Number(v) ? -1 : Number(v);
    else if (a === "read") { H.tab = "questions"; H.open = Number(v); }
    else if (a === "pri") {
      // only the buttons change, so what was typed stays
      H.pri = v;
      document.querySelectorAll<HTMLElement>('[data-a="pri"]').forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
      document.getElementById("hpPd")!.textContent = `${TEACHER_PRIORITIES.find((x) => x.v === v)?.d ?? ""}.`;
      return;
    } else return;
    draw();
  });
}
function ticketPage(main: HTMLElement, list: Ticket[], id: number, reload: () => Promise<void>) {
  let t = list.find((x) => x.id === id);
  if (!t) { location.href = "/teacher-support?tab=tickets"; return; }
  if (t.new_reply) api.old(`/api/complaints/${id}/seen`, { method: "POST" }).catch(() => undefined);
  const draw = () => {
    const st = statusOf(t!);
    const cat = TEACHER_CATEGORIES.find((c) => c.v === t!.category);
    // the server adds "--- Added <date> ---" before each thing added later: one bubble each
    const bits = t!.description.split(/\n*-{3}\s*Added (.+?)\s*-{3}\n?/);
    const mine = [{ text: bits[0], at: `You, ${whenT(t!.created_at)}` }];
    for (let i = 1; i < bits.length; i += 2) mine.push({ text: bits[i + 1] || "", at: `You, ${bits[i].replace(/\s*\(.*\)$/, "")}` });
    main.innerHTML = `${back("/teacher-support?tab=tickets", "Help")}${head(esc(t!.subject), `${esc(cat?.short || t!.category)}. Sent ${esc(whenT(t!.created_at, false).toLowerCase())}.`, st.tone !== "resolved" ? `<button type="button" class="bt" data-a="close">Mark as solved</button>` : "")}
<div class="gm"><div class="st1"><section class="card">${mine.filter((m) => m.text.trim()).map((m) => `<div class="bb me2" style="align-self: flex-end; max-width: 80%; margin-bottom: 10px"><p style="background: #4361EE; color: #FFFFFF; border-radius: 14px 4px 14px 14px; padding: 10px 14px">${esc(m.text.trim()).replace(/\n/g, "<br>")}</p><span class="mu">${esc(m.at)}</span></div>`).join("")}
${t!.response ? `<div class="bb" style="max-width: 80%; margin-top: 14px"><p style="background: #F4F6FB; border-radius: 4px 14px 14px 14px; padding: 10px 14px">${esc(t!.response).replace(/\n/g, "<br>")}</p><span class="mu">Eschool support${t!.response_date ? `, ${esc(whenT(t!.response_date))}` : ""}</span></div>` : `<p class="mu" style="margin-top: 14px">The team hasn’t answered yet.</p>`}</section>
${st.tone !== "resolved" ? `<form class="card" id="tkAdd"><label class="lab" for="tkT">Add more</label><textarea class="tin" id="tkT" name="text" rows="4" maxlength="1000"></textarea><div class="act2"><button class="bt">Send</button></div></form>` : `<p class="mu card">This ticket is solved. Send a new one if something else comes up.</p>`}</div>
<aside class="st1">${card("tkI", "This ticket", `<ul class="rl">${row("Status", st.label)}${row("About", esc(cat?.short || t!.category))}${row("How urgent", esc(TEACHER_PRIORITIES.find((p) => p.v === t!.priority)?.l || t!.priority))}</ul>`)}${card("tkG", "Good to know", `<p class="mu">The team’s reply also shows in your notifications.</p>`)}</aside></div>`;
  };
  draw();
  main.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const txt = (document.getElementById("tkT") as HTMLTextAreaElement).value.trim();
    if (!txt) { toast("Write something first."); return; }
    try { await api.old(`/api/complaints/${id}/add`, { method: "POST", body: { text: txt } }); await reload(); t = (await api.old<{ complaints: Ticket[] }>("/api/complaints/mine")).complaints.find((x) => x.id === id) ?? t; toast("Added to your ticket"); draw(); }
    catch (e) { toast(errMsg(e)); }
  });
  onAct(main, async (a) => {
    if (a !== "close") return;
    try { await api.old(`/api/complaints/${id}/close`, { method: "POST" }); t = { ...t!, status: "resolved" }; toast("Marked as solved"); draw(); } catch (e) { toast(errMsg(e)); }
  });
}

// ================================================================ Notifications
type N = { id: number; title: string; message: string; time: string; read: boolean; icon: string; link: string | null };
export async function renderTeacherNotificationsWeb(root: HTMLElement, s: Shell) {
  const main = teacherFrame(root, s, "", "/notifications", "Notifications");
  let list: N[] = [], only = false;
  try { const d = await api.old<N[]>("/api/notifications"); list = Array.isArray(d) ? d : []; } catch (e) { failPage(main, "Notifications", e); return; }
  const key = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(d);
  const draw = () => {
    const show = list.filter((n) => !only || !n.read);
    const today = key(new Date()), yest = key(new Date(Date.now() - 864e5));
    const g: [string, N[]][] = [["Today", show.filter((n) => key(new Date(n.time)) === today)], ["Yesterday", show.filter((n) => key(new Date(n.time)) === yest)], ["Earlier", show.filter((n) => ![today, yest].includes(key(new Date(n.time))))]];
    const unread = list.filter((n) => !n.read).length;
    const time = (n: N) => { const k = key(new Date(n.time)); return k === today || k === yest ? new Date(n.time).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Africa/Nairobi" }) : whenT(n.time, false); };
    main.innerHTML = head("Notifications", unread ? `${unread} unread` : "All caught up.", `${unread ? `<button type="button" class="bt q" data-a="all">Mark all as read</button>` : ""}<a class="bt q" href="/teacher-settings?s=notifications">${IC("edit", 15)}Settings</a>`)
      + tabs([["0", "All"], ["1", "Unread"]], only ? "1" : "0", "only")
      + (show.length ? g.filter(([, x]) => x.length).map(([t, x]) => `<h2 style="font-size: 15px; margin: 6px 0 10px">${t}</h2><section class="card" style="padding: 4px 16px; margin-bottom: 16px; max-width: 760px"><ul class="rl">${x.map((n) => `<li data-a="open" data-v="${n.id}" style="cursor: pointer">${tile("#EEF1FD", `<i class="fas ${esc(n.icon || "fa-bell")}" aria-hidden="true" style="color: #3451D9; font-size: 15px"></i>`, 34)}<span class="gr"><b>${esc(n.title)}</b><span class="mu bl">${esc(n.message)}</span></span><span class="mu">${esc(time(n))}</span>${n.read ? "" : `<i aria-label="Unread" style="width: 8px; height: 8px; border-radius: 50%; background: #4361EE"></i>`}<span aria-hidden="true" class="mu">›</span></li>`).join("")}</ul></section>`).join("")
        : `<section class="card" style="max-width: 760px; text-align: center; padding: 40px">${IC("bell", 28).replace("<svg", '<svg style="margin: 0 auto 10px; color: #3451D9"')}<b class="bl" style="font-size: 16px">${only ? "No unread notifications" : "No notifications yet"}</b><p class="mu">Requests, payments, reviews and replies from the team show here.</p></section>`);
  };
  draw();
  onAct(main, async (a, v) => {
    try {
      if (a === "only") only = v === "1";
      else if (a === "all") { await api.old("/notifications/read-all", { method: "POST" }); list.forEach((n) => (n.read = true)); toast("All marked as read"); }
      else if (a === "open") { const n = list.find((x) => x.id === Number(v)); if (!n) return; if (!n.read) { await api.old(`/notifications/${n.id}/read`, { method: "POST" }).catch(() => undefined); n.read = true; } if (n.link) { location.href = n.link; return; } }
      else return;
      draw();
    } catch (e) { toast(errMsg(e)); }
  });
}

// ================================================================ Search
type C = { id: string; name: string; grade?: string; modules: unknown[] };
export async function renderTeacherSearchWeb(root: HTMLElement, s: Shell) {
  const main = teacherFrame(root, s, "", "/search", "Search");
  const [cat, eng, lc] = await Promise.all([
    getCourses(api).catch(() => ({ courses: [] as C[] })),
    api.old<{ engagements: Eng[] }>("/api/tutoring/teacher").then((d) => d.engagements ?? []).catch(() => [] as Eng[]),
    api.old<{ live_classes: { id: number; title: string; subject: string; start: string }[] }>("/api/live-classes?mine=1").then((d) => d.live_classes ?? []).catch(() => []),
  ]);
  let q = new URLSearchParams(location.search).get("q") || "";
  let people: { id: number; name: string; avatar_url?: string | null; role?: string }[] = [];
  const rk = `recentSearch.${s.email}`;
  const recent = (() => { try { return JSON.parse(localStorage.getItem(rk) || "[]") as string[]; } catch { return [] as string[]; } })();
  const draw = () => {
    const t = q.trim().toLowerCase();
    const res: string[] = [];
    if (t) {
      for (const e of eng) if (`${e.child.name} ${e.subject} ${e.parent?.name || ""}`.toLowerCase().includes(t)) { const sj = subject(e.subject); res.push(`<li>${tile(sj.color, sj.icon, 36)}<span class="gr"><b>${esc(e.child.name)}</b><span class="mu bl">${esc(e.subject)}, your learner</span></span><a class="pill" href="/teacher-parent?l=${e.id}">Open</a></li>`); }
      for (const c of lc) if (`${c.title} ${c.subject}`.toLowerCase().includes(t)) res.push(`<li>${tile("#3451D9", IC("video", 16), 36)}<span class="gr"><b>${esc(c.title)}</b><span class="mu bl">Live class, ${esc(whenT(c.start, false))}</span></span><a class="pill" href="/teacher-live/studio/${c.id}">Open</a></li>`);
      for (const c of (cat.courses as C[])) if (`${c.name} ${c.grade || ""} ${c.id}`.toLowerCase().includes(t)) { const sj = subject(c.name); res.push(`<li>${tile(sj.color, sj.icon, 36)}<span class="gr"><b>${esc(c.name)}</b><span class="mu bl">${plural(c.modules.length, "module")}</span></span><a class="pill" href="/courses/${esc(c.id)}">Open</a></li>`); }
      for (const p of people) if (!eng.some((e) => e.child.id === p.id)) res.push(`<li>${avatar(p.name, p.avatar_url, 36)}<span class="gr"><b>${esc(p.name)}</b><span class="mu bl">${esc(({ teacher: "Teacher", parent: "Parent", student: "Learner" } as Record<string, string>)[p.role || ""] || "")}</span></span><a class="pill" href="/teacher-messages?u=${p.id}">Message</a></li>`);
    }
    main.innerHTML = `${back("/teacher-dashboard", "Dashboard")}${head("Search", "Courses, learners and classes.")}<label class="fld" style="max-width: 560px; margin-bottom: 16px">${IC("search", 16)}<input type="search" id="sQ" aria-label="Search" placeholder="Chemistry, a learner’s name…" value="${esc(q)}" autocomplete="off"></label>
<div class="gm"><div class="st1">${t ? card("srR", plural(res.length, "result"), res.length ? `<ul class="rl">${res.slice(0, 30).join("")}</ul>` : `<p class="mu">Nothing matches “${esc(q)}”. Try a subject or a learner’s first name.</p>`) : `<p class="mu card">Type a subject, a learner’s name or a class.</p>`}</div>
<aside class="st1">${recent.length ? card("srL", "Looked for recently", `<ul class="rl">${recent.slice(0, 6).map((r) => `<li><span class="gr">${esc(r)}</span><button type="button" class="pill" data-a="again" data-v="${esc(r)}">Search</button></li>`).join("")}</ul>`) : ""}</aside></div>`;
  };
  let tq = 0;
  const run = async () => {
    people = q.trim().length >= 2 ? await api.old<typeof people>(`/messages/search_users?q=${encodeURIComponent(q.trim())}`).catch(() => []) : [];
    draw(); const i = document.getElementById("sQ") as HTMLInputElement; i.focus(); i.setSelectionRange(i.value.length, i.value.length);
  };
  await run();
  main.addEventListener("input", (ev) => {
    const el = ev.target as HTMLInputElement; if (el.id !== "sQ") return; q = el.value; history.replaceState(null, "", q ? `/search?q=${encodeURIComponent(q)}` : "/search");
    clearTimeout(tq); tq = window.setTimeout(() => { if (q.trim().length >= 3) { const r = [q.trim(), ...recent.filter((x) => x !== q.trim())].slice(0, 8); try { localStorage.setItem(rk, JSON.stringify(r)); } catch { /* private window */ } } void run(); }, 300);
  });
  onAct(main, (a, v) => { if (a === "again") { q = v; void run(); } });
}
