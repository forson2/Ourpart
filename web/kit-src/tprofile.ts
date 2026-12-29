// The teacher's profile on the website, drawn as the teacher design's screens: Profile with Overview, Reviews, Badges
// and Rankings (Web-Profile, Web-Profile-reviews, Web-Profile-badges, Web-Profile-rankings), a new teacher's profile
// (Web-Profile-new), what families see (Web-Profile-visitor), Edit profile (Web-Profile-edit) and answering a review
// (Web-Review-reply). Same data as the app: /api/users/<id>/teacher-overview, /teacher-badges, /ratings and
// /api/tutor-profile. The fee and availability are shown to parents only.
//   /teacher-profile[?tab=reviews|badges|rankings]  ?visitor=1  ?edit=1  ?reply=<review>
import { listOf, money, plural, type Profile } from "@/lib/teacher";

import { api, type Shell } from "./api";
import { IC, avatar, back, card, errMsg, failPage, head, onAct } from "./licons";
import { subject } from "./tdash";
import { teacherFrame, toast } from "./tframe";
import { badgeArt, legendArt } from "./trank";
import { later, row, tabs, tag, takeLater, tile, whenT } from "./tshared";
import { esc } from "./ui";

type About = { headline: string; bio: string; subjects: string[]; levels: string[]; qualifications: string[]; experience_label: string; experience_years: number; accepting: boolean; has_profile: boolean; rate: number | null; session_minutes?: number; joined_at?: string; availability?: string; location?: string };
type Ov = { about: About; stats: { lessons_done: number; private_students: number; attendance_rate: number | null; rating_avg: number; rating_count: number }; checklist: { key: string; label: string; done: boolean; href?: string }[] };
type Badge = Parameters<typeof badgeArt>[0];
type Legend = Parameters<typeof legendArt>[0];
type Bd = { badges: Badge[]; legends: Legend[]; level: { name: string; points: number; next?: { name: string; points: number } | null }; rank: number | null; of: number; score: number; subjects: Record<string, { rank: number | null; of: number }>; dp: { name: string } };
type Review = { id: number; reviewer_name: string; reviewer_role?: string; reviewer_avatar_url?: string | null; stars: number; comment: string; created_at: string; reply?: string | null };
type Rt = { average: number; count: number; distribution: Record<string, number>; reviews: Review[]; can_reply: boolean };
const P = { s: null as unknown as Shell, ov: null as Ov | null, bd: null as Bd | null, rt: null as Rt | null, prof: {} as Profile, all: [] as string[], sure: "" };
const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const stars = (n: number) => `<span aria-label="${n} of 5 stars" style="color: #E2A400; letter-spacing: 1px">${"★".repeat(Math.round(n))}<span style="color: #D5DAE6">${"★".repeat(5 - Math.round(n))}</span></span>`;
const name = () => `${P.s.firstname} ${P.s.lastname}`.trim();
const ROLE: Record<string, string> = { student: "Learner", learner: "Learner", parent: "Parent", teacher: "Teacher" };
const grades = (ls: string[]) => {
  const n = ls.map((g) => Number(/\d+/.exec(g)?.[0] || 0)).filter(Boolean).sort((a, b) => a - b);
  return n.length > 1 && n[n.length - 1] - n[0] === n.length - 1 ? `${n[0]} to ${n[n.length - 1]}` : ls.join(", ");
};

async function load(uid: number) {
  const [ov, bd, rt, tp] = await Promise.all([
    api.old<Ov>(`/api/users/${uid}/teacher-overview`),
    api.old<Bd>(`/api/users/${uid}/teacher-badges`).catch(() => null),
    api.old<Rt>(`/api/users/${uid}/ratings`).catch(() => ({ average: 0, count: 0, distribution: {}, reviews: [], can_reply: false }) as Rt),
    api.old<{ profile?: Profile; subjects?: string[] }>("/api/tutor-profile").catch(() => ({ profile: {} as Profile, subjects: [] as string[] })),
  ]);
  P.ov = ov; P.bd = bd; P.rt = rt; P.prof = tp.profile ?? {}; P.all = tp.subjects ?? [];
}

export async function renderTeacherProfileWeb(root: HTMLElement, s: Shell) {
  P.s = s;
  const q = new URLSearchParams(location.search);
  const main = teacherFrame(root, s, q.get("visitor") ? "visitor" : "profile", "/teacher-profile", "Profile");
  main.innerHTML = `<p class="mu" aria-live="polite" style="margin-top: 12px">Loading your profile…</p>`;
  try { await load(Number(s.user_id)); } catch (e) { failPage(main, "Profile", e); return; }
  const t0 = takeLater(); if (t0) toast(t0);
  if (q.get("edit")) return editPage(main);
  if (q.get("reply")) return replyPage(main, Number(q.get("reply")));
  if (q.get("visitor")) return visitorPage(main);
  const fresh = (!P.ov!.about.has_profile || (!P.ov!.about.headline && !P.ov!.about.bio)) && !P.ov!.stats.lessons_done;
  if (fresh && !q.get("tab")) return newPage(main);
  let tab = ["reviews", "badges", "rankings"].includes(q.get("tab") || "") ? q.get("tab")! : "overview";
  const draw = () => { main.innerHTML = header(true) + tabs([["overview", "Overview"], ["reviews", "Reviews"], ["badges", "Badges"], ["rankings", "Rankings"]], tab) + (tab === "reviews" ? reviews() : tab === "badges" ? badges() : tab === "rankings" ? rankings() : overview()); };
  draw();
  onAct(main, (a, v) => { if (a === "tab") { tab = v; history.replaceState(null, "", v === "overview" ? "/teacher-profile" : `/teacher-profile?tab=${v}`); draw(); } });
}

function header(own: boolean) {
  const a = P.ov!.about, st = P.ov!.stats;
  const pic = P.s.avatar_url ? `<img src="${esc(P.s.avatar_url)}" alt="" width="78" height="78" style="border-radius: 14px; flex: none">` : avatar(name(), null, 78);
  const num = (n: string, l: string) => `<span style="text-align: center"><b class="bl" style="font-size: 22px">${n}</b><span class="mu">${l}</span></span>`;
  return `<section class="card" style="flex-direction: row; display: flex; gap: 18px; align-items: center; flex-wrap: wrap">${pic}<span class="gr" style="min-width: 220px"><h1 style="font-size: 22px">${esc(name())}</h1><span class="mu bl">${esc(a.headline || "Teacher")}</span><span style="display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px">${a.subjects.map((x) => tag(x)).join("")}${a.accepting ? tag("Taking private learners", "gt") : tag("Not taking new learners")}</span>
${own ? `<span style="display: flex; gap: 8px; margin-top: 12px"><a class="bt q" href="/teacher-profile?edit=1">${IC("edit", 15)}Edit profile</a><a class="bt q" href="/teacher-profile?visitor=1">What families see</a></span>` : ""}</span>
<span style="display: flex; gap: 26px">${num(String(st.lessons_done), "Lessons")}${num(st.attendance_rate == null ? "New" : `${Math.round(st.attendance_rate)}%`, "Held")}${num(st.rating_count ? st.rating_avg.toFixed(1) : "None", "Rating")}${num(P.bd?.rank ? ord(P.bd.rank) : "None", "Ranking")}</span></section>`;
}
function strength() {
  const c = P.ov!.checklist, done = c.filter((x) => x.done).length, pct = c.length ? Math.round((done / c.length) * 100) : 100;
  const next = c.find((x) => !x.done);
  return card("pfS", "Profile strength", `<b class="bl" style="font-size: 22px">${pct}%</b><span class="bar big" style="align-self: stretch" role="img" aria-label="${pct} percent"><i style="width: ${pct}%; background: #4361EE"></i></span><p class="mu">${next ? `Still to add: ${esc(next.label.toLowerCase())}.` : "Looking great."}</p>${next ? `<a class="bt q" style="margin-top: 10px" href="${esc(next.href && !next.href.includes("settings") ? next.href : "/teacher-profile?edit=1")}">Add it</a>` : ""}`);
}
function lessonsCard(edit = true) {
  const a = P.ov!.about;
  return card("pfL", "Private lessons", a.rate ? `<p><b style="font-size: 24px">${money(a.rate)}</b> <span class="mu">a lesson</span></p><p class="mu">${a.session_minutes || 60} minutes, online in an Eschool call.</p>` : `<p class="mu">Not set up yet. Families can ask once you set a fee.</p>`, edit ? `<a class="tx" href="/teacher-parent?details=1">Edit</a>` : "");
}
function reviewRow(r: Review, own: boolean) {
  return `<li style="flex-direction: column; align-items: stretch; gap: 6px; padding: 14px 0"><span style="display: flex; align-items: center; gap: 10px">${avatar(r.reviewer_name, r.reviewer_avatar_url, 34)}<span class="gr"><b>${esc(r.reviewer_name)}</b><span class="mu bl">${esc(ROLE[r.reviewer_role || ""] || "Family")}, ${esc(whenT(r.created_at, false))}</span></span>${stars(r.stars)}</span>${r.comment ? `<p>${esc(r.comment)}</p>` : ""}
${r.reply ? `<div style="background: #F4F6FB; border-radius: 10px; padding: 10px 12px"><span class="hb"><b>Your answer</b>${own ? `<a class="tx" href="/teacher-profile?reply=${r.id}">Change</a>` : ""}</span><p>${esc(r.reply)}</p></div>` : own && P.rt!.can_reply ? `<a class="pill" style="align-self: flex-start" href="/teacher-profile?reply=${r.id}">Answer</a>` : ""}</li>`;
}
function overview() {
  const a = P.ov!.about, rt = P.rt!;
  return `<div class="gm"><div class="st1">${card("pfA", "About me", `${a.bio ? `<p style="margin-bottom: 10px">${esc(a.bio)}</p>` : `<p class="mu" style="margin-bottom: 10px">Say how you teach, so families know what to expect.</p>`}<ul class="rl">${row("Subjects", esc(a.subjects.join(", ") || "Not added"))}${row("Grades", esc(grades(a.levels) || "Not added"))}${row("Qualifications", esc(a.qualifications.join(", ") || "Not added"))}${row("Experience", esc(a.experience_label || "New"))}</ul>`, `<a class="tx" href="/teacher-profile?edit=1">Edit</a>`)}
${card("pfR", "Latest reviews", rt.reviews.length ? `<ul class="rl">${rt.reviews.slice(0, 3).map((r) => reviewRow(r, true)).join("")}</ul>` : `<p class="mu">No reviews yet. Parents and learners you teach can review you.</p>`, rt.reviews.length ? `<a class="tx" href="/teacher-profile?tab=reviews">All reviews</a>` : "")}</div>
<aside class="st1">${strength()}${lessonsCard()}</aside></div>`;
}
function dist() {
  const rt = P.rt!, max = Math.max(1, ...[1, 2, 3, 4, 5].map((k) => rt.distribution[String(k)] || 0));
  return `<p style="margin-bottom: 8px"><b style="font-size: 26px">${rt.count ? rt.average.toFixed(1) : "0"}</b> <span class="mu">${plural(rt.count, "rating")}</span></p>${[5, 4, 3, 2, 1].map((k) => { const n = rt.distribution[String(k)] || 0; return `<div style="display: flex; align-items: center; gap: 8px; font-size: 13px"><span style="width: 10px">${k}</span><span class="bar" style="flex: 1; margin: 6px 0"><i style="width: ${(n / max) * 100}%; background: #E2A400"></i></span><span class="mu" style="width: 26px; text-align: right">${n}</span></div>`; }).join("")}`;
}
function reviews() {
  const rt = P.rt!;
  return `<div class="gm"><div class="st1">${card("pvR", "Reviews", rt.reviews.length ? `<ul class="rl">${rt.reviews.map((r) => reviewRow(r, true)).join("")}</ul>` : `<p class="mu">No reviews yet.</p>`)}</div>
<aside class="st1">${card("pvY", "Your rating", dist())}${card("pvH", "Answering helps", `<p class="mu">Families read your answers. Keep them short and kind.</p>`)}</aside></div>`;
}
function badges() {
  const b = P.bd;
  if (!b) return `<p class="mu card">Badges couldn’t load. Try again later.</p>`;
  const got = b.badges.filter((x) => x.tier > 0);
  return `<div class="gm"><div class="st1">${card("pbE", "Badges earned", got.length ? `<div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; text-align: center">${got.map((x) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 4px">${badgeArt(x)}<b>${esc(x.name)}</b><span class="mu">${esc(x.tier_label || "")}</span></div>`).join("")}</div>` : `<p class="mu">None yet. Teach lessons, hold them as booked and get good reviews.</p>`, `<a class="tx" href="/teacher-rankings?tab=badges">See progress</a>`)}</div>
<aside class="st1">${card("pbP", "Your profile picture", `<div style="display: flex; gap: 12px; align-items: center">${P.s.avatar_url ? `<img src="${esc(P.s.avatar_url)}" alt="" width="44" height="44" style="border-radius: 10px">` : ""}<span class="gr"><b>${esc(b.dp?.name || "Eschool Educator")}</b><span class="mu bl">Changes when you earn a Legend</span></span></div>`)}
${card("pbL", "Legends to earn", `<div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; justify-items: center">${b.legends.map((l) => `<a href="/teacher-rankings?legend=${esc(l.key)}" title="${esc(l.name)}" aria-label="${esc(l.name)}">${legendArt(l, 40)}</a>`).join("")}</div>`, `<a class="tx" href="/teacher-rankings?tab=legends">What they need</a>`)}</aside></div>`;
}
function rankings() {
  const b = P.bd;
  if (!b) return `<p class="mu card">Rankings couldn’t load. Try again later.</p>`;
  return `<div class="gm"><div class="st1">${card("prP", "Your place", `<ul class="rl"><li>${tile("#EEF1FD", IC("star", 16).replace("<svg", '<svg style="color: #3451D9"'), 34)}<span class="gr"><b>All teachers</b><span class="mu bl">${plural(b.of, "teacher")}, score ${b.score.toFixed(1)}</span></span><b>${b.rank ? ord(b.rank) : "Not yet"}</b></li>${Object.entries(b.subjects).map(([n, x]) => { const sj = subject(n); return `<li>${tile(sj.color, sj.icon, 34)}<span class="gr"><b>${esc(n)}</b><span class="mu bl">${plural(x.of, "teacher")}</span></span><b>${x.rank ? ord(x.rank) : "Not yet"}</b></li>`; }).join("")}</ul>`, `<a class="tx" href="/teacher-rankings?tab=all">See all teachers</a>`)}</div>
<aside class="st1">${card("prL", "Your level", `<b class="bl" style="font-size: 20px">${esc(b.level.name)}</b><p class="mu">${b.level.next ? `${plural(Math.max(0, b.level.next.points - b.level.points), "more badge point")} for ${esc(b.level.next.name)}.` : "The top level."}</p>`, `<a class="tx" href="/teacher-rankings">My ranking</a>`)}</aside></div>`;
}

// ---------------------------------------------------------------- a new teacher
function newPage(main: HTMLElement) {
  const c = P.ov!.checklist, done = c.filter((x) => x.done).length, pct = c.length ? Math.round((done / c.length) * 100) : 0;
  const pic = P.s.avatar_url ? `<img src="${esc(P.s.avatar_url)}" alt="" width="64" height="64" style="border-radius: 50%">` : avatar(name(), null, 64);
  const href = (x: Ov["checklist"][number]) => (x.key === "rate" ? "/teacher-parent?details=1" : x.key === "live" ? "/teacher-live?plan=1" : x.key === "photo" ? "/teacher-settings" : "/teacher-profile?edit=1");
  main.innerHTML = `<section class="card" style="flex-direction: row; display: flex; gap: 16px; align-items: center; flex-wrap: wrap">${pic}<span class="gr"><h1 style="font-size: 22px">${esc(name())}</h1><span class="mu bl">Teacher</span><span style="margin-top: 6px">${tag("Just joined", "nt2")}</span></span><span style="display: flex; flex-direction: column; align-items: flex-end; gap: 8px"><span class="mu">Joined ${esc(whenT(P.ov!.about.joined_at, false).toLowerCase())}</span><a class="bt" href="/teacher-profile?edit=1">${IC("edit", 15)}Add your details</a></span></section>
<div class="gm"><div class="st1">${card("pnF", "Finish your profile", `<div class="hb"><b>${pct}%</b><span class="mu">${plural(c.length - done, "thing")} to add</span></div><span class="bar big" style="align-self: stretch" role="img" aria-label="${pct} percent"><i style="width: ${pct}%; background: #4361EE"></i></span><ul class="rl">${c.map((x) => `<li><i style="width: 18px; height: 18px; border-radius: 50%; border: 2px solid ${x.done ? "#14713A" : "#BCC3D4"}; background: ${x.done ? "#14713A" : "transparent"}; flex: none"></i><span class="gr"><b>${esc(x.label)}</b></span>${x.done ? `<span class="mu">Done</span>` : `<a class="pill" href="${href(x)}" aria-label="Add ${esc(x.label)}">Add</a>`}</li>`).join("")}</ul>`)}
<div class="g2">${card("pnB", "Badges", `<b class="bl">None yet</b><p class="mu">Teach lessons, hold them as booked and get good reviews.</p>`)}${card("pnR", "Reviews", `<b class="bl">None yet</b><p class="mu">Parents and learners you teach can review you here.</p>`)}</div></div>
<aside class="st1">${card("pnW", "What families see for now", `<p class="mu">${P.ov!.about.headline ? esc(P.ov!.about.headline) : "This teacher hasn’t added their details yet."}</p><p class="mu" style="margin-top: 6px">${P.ov!.about.rate ? `Lessons at ${money(P.ov!.about.rate)}.` : "Private lessons aren’t set up either, so nobody can ask you."}</p>`)}
${card("pnY", "Why finish it?", `<p class="mu">Families can only ask teachers with a headline, a subject and a fee.</p>`)}</aside></div>`;
}

// ---------------------------------------------------------------- what families see
function visitorPage(main: HTMLElement) {
  const a = P.ov!.about, st = P.ov!.stats, rt = P.rt!;
  const since = a.joined_at ? Math.floor((Date.now() - Date.parse(a.joined_at)) / (365 * 864e5)) : 0;
  let tab = "overview";
  const draw = () => {
    const body = tab === "reviews" ? card("vsR", "Reviews", rt.reviews.length ? `<ul class="rl">${rt.reviews.map((r) => reviewRow(r, false)).join("")}</ul>` : `<p class="mu">No reviews yet.</p>`)
      : tab === "badges" ? card("vsB", "Badges", (P.bd?.badges.filter((x) => x.tier > 0).length ? `<div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; text-align: center">${P.bd!.badges.filter((x) => x.tier > 0).map((x) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 4px">${badgeArt(x)}<b>${esc(x.name)}</b></div>`).join("")}</div>` : `<p class="mu">No badges yet.</p>`))
        : tab === "rankings" ? card("vsK", "Rankings", `<ul class="rl">${row("All teachers", P.bd?.rank ? `${ord(P.bd.rank)} of ${P.bd.of}` : "Not ranked yet")}${Object.entries(P.bd?.subjects ?? {}).map(([n, x]) => row(esc(n), x.rank ? `${ord(x.rank)} of ${x.of}` : "Not yet")).join("")}</ul>`)
          : `${card("vsA", "About", `<p>${esc(a.bio || "This teacher hasn’t written about themselves yet.")}</p>`)}${card("vsT", "Teaches", `<ul class="rl">${row("Subjects", esc(a.subjects.join(", ") || "Not added"))}${row("Grades", esc(grades(a.levels) || "Not added"))}${row("Qualifications", esc(a.qualifications.join(", ") || "Not added"))}</ul>`)}`;
    main.innerHTML = `<p class="say" role="note" style="display: flex; gap: 10px; background: #EEF1FD; border-radius: 12px; padding: 12px 14px; margin-bottom: 14px">${IC("eye", 17)}<span><b class="bl">This is what families see.</b>Your fee and availability are shown to parents only.</span></p>${back("/teacher-profile", "My profile")}
<section class="card" style="flex-direction: row; display: flex; gap: 16px; align-items: center; flex-wrap: wrap">${P.s.avatar_url ? `<img src="${esc(P.s.avatar_url)}" alt="" width="64" height="64" style="border-radius: 50%">` : avatar(name(), null, 64)}<span class="gr"><h1 style="font-size: 22px">${esc(name())}</h1><span class="mu bl">${esc(a.headline || "Teacher")}</span><span style="display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px">${a.subjects.map((x) => tag(x)).join("")}${a.accepting ? tag("Taking new learners", "gt") : ""}</span></span><span style="display: flex; flex-direction: column; align-items: flex-end; gap: 8px"><span class="mu">On Eschool for ${since ? plural(since, "year") : "under a year"}</span><span style="display: flex; gap: 8px"><button type="button" class="bt" data-a="self">Ask for lessons</button><button type="button" class="bt q" data-a="self">${IC("chat", 15)}Message</button></span></span></section>
<div class="kpi"><div><b>${st.lessons_done}</b><span class="mu">Lessons taught</span></div><div><b>${st.attendance_rate == null ? "New" : `${Math.round(st.attendance_rate)}%`}</b><span class="mu">Lessons held</span></div><div><b>${st.rating_count ? st.rating_avg.toFixed(1) : "None"}</b><span class="mu">Rating, of 5</span></div><div><b>${P.bd?.rank ? ord(P.bd.rank) : "New"}</b><span class="mu">${P.bd?.of ? `Of ${P.bd.of} teachers` : "Ranking"}</span></div></div>
${tabs([["overview", "Overview"], ["badges", "Badges"], ["rankings", "Rankings"], ["reviews", "Reviews"]], tab)}
<div class="gm"><div class="st1">${body}</div><aside class="st1">${a.rate ? card("vsL", "Private lessons", `<p><b style="font-size: 24px">${money(a.rate)}</b> <span class="mu">a lesson</span></p><p class="mu" style="margin-bottom: 12px">${a.session_minutes || 60} minutes, online in an Eschool call</p><button type="button" class="bt" data-a="self">Ask for lessons</button>`) : ""}${card("vsRt", "Rating", dist())}</aside></div>`;
  };
  draw();
  onAct(main, (x, v) => { if (x === "tab") { tab = v; draw(); } else if (x === "self") toast("This is your own page. Families see these buttons."); });
}

// ---------------------------------------------------------------- edit profile
const GRADES = Array.from({ length: 12 }, (_, i) => `Grade ${i + 1}`);
function editPage(main: HTMLElement) {
  const p = P.prof;
  const v = { headline: p.headline || "", bio: p.bio || "", subjects: listOf(p.subjects), levels: listOf(p.levels), quals: listOf(p.qualifications).join("\n"), years: p.experience_years == null ? "" : String(p.experience_years) };
  const subs = [...new Set([...P.all, ...v.subjects])];
  const preview = () => `<div style="display: flex; gap: 10px; align-items: center; margin-bottom: 8px">${avatar(name(), P.s.avatar_url, 38)}<span class="gr"><b>${esc(name())}</b><span class="mu bl">${esc(v.headline || "Your headline")}</span></span></div><p class="mu">${esc(v.bio || "What you write about yourself shows here.")}</p><p class="mu" style="margin-top: 8px">${esc(v.subjects.join(", "))}${v.levels.length ? `<br>${esc(grades(v.levels))}` : ""}</p>`;
  const pct = () => { const k = [v.headline, v.bio.length >= 40, v.subjects.length, v.levels.length, v.quals.trim(), p.rate].filter(Boolean).length; return Math.round((k / 6) * 100); };
  const side = () => `${card("peH", "How families see it", preview())}${card("peS", "Profile strength", `<div class="hb"><b>${pct()}%</b><span class="mu">${pct() === 100 ? "Looking great" : "Keep going"}</span></div><span class="bar big" style="align-self: stretch"><i style="width: ${pct()}%; background: #4361EE"></i></span>`)}`;
  main.innerHTML = `${back("/teacher-profile", "My profile")}${head("Edit profile", "Families read this before they ask you to teach.", `<button type="button" class="bt" data-a="save">Save profile</button>`)}
<div class="gm"><div class="st1"><section class="card"><label class="lab">Headline<input class="tin" id="peHl" maxlength="120" value="${esc(v.headline)}" placeholder="Making Chemistry click"></label>
<div class="hb" style="margin-top: 12px"><label class="lab" for="peB" style="margin: 0">About you</label><span class="mu" id="peBn">${v.bio.length} of 600</span></div><textarea class="tin" id="peB" rows="5" maxlength="600" placeholder="How you teach, what learners can expect, results you’re proud of.">${esc(v.bio)}</textarea><p class="mu">How you teach, what learners can expect, results you’re proud of.</p>
<p class="lab" style="margin: 14px 0 8px">Subjects</p><div class="chs" role="group" aria-label="Subjects">${subs.map((x) => `<button type="button" class="ch" aria-pressed="${v.subjects.includes(x)}" data-a="sub" data-v="${esc(x)}">${esc(x)}</button>`).join("")}</div>
<p class="lab" style="margin: 14px 0 8px">Grades</p><div class="chs" role="group" aria-label="Grades">${GRADES.map((x) => `<button type="button" class="ch" aria-pressed="${v.levels.includes(x)}" data-a="lvl" data-v="${x}">${x}</button>`).join("")}</div>
<div class="g2" style="margin-top: 14px"><label class="lab">Years teaching<input class="tin" id="peY" inputmode="numeric" maxlength="2" value="${esc(v.years)}" placeholder="5"></label><span></span></div>
<label class="lab" style="margin-top: 12px">Qualifications, one per line<textarea class="tin" id="peQ" rows="3" placeholder="B.Ed Science, Kenyatta University&#10;TSC registered">${esc(v.quals)}</textarea></label>
<p class="mu" style="margin-top: 8px">Your fee and times are in <a class="tx" href="/teacher-parent?details=1">Lesson details</a>.</p></section></div><aside class="st1" id="peSide">${side()}</aside></div>`;
  const upd = () => { document.getElementById("peSide")!.innerHTML = side(); };
  main.addEventListener("input", (ev) => {
    const t = ev.target as HTMLInputElement;
    if (t.id === "peHl") v.headline = t.value; else if (t.id === "peB") { v.bio = t.value; document.getElementById("peBn")!.textContent = `${t.value.length} of 600`; } else if (t.id === "peQ") v.quals = t.value; else if (t.id === "peY") v.years = t.value.replace(/\D/g, ""); else return;
    upd();
  });
  onAct(main, async (a, x, el) => {
    if (a === "sub" || a === "lvl") {
      const list = a === "sub" ? v.subjects : v.levels;
      const i = list.indexOf(x); if (i >= 0) list.splice(i, 1); else list.push(x);
      el.setAttribute("aria-pressed", String(i < 0)); upd();
    } else if (a === "save") {
      if (!v.headline.trim()) { toast("Add a headline, one line about how you teach."); return; }
      if (!v.subjects.length) { toast("Choose at least one subject."); return; }
      try {
        await api.old("/api/tutor-profile", { method: "POST", body: { headline: v.headline.trim(), bio: v.bio.trim(), subjects: v.subjects, levels: v.levels.sort((m, n) => Number(m.slice(6)) - Number(n.slice(6))), qualifications: v.quals.split("\n").map((s) => s.trim()).filter(Boolean),
          experience_years: v.years ? Number(v.years) : null, rate: p.rate ?? null, session_minutes: p.session_minutes || 60, mode: p.mode || "online", location: p.location || "", availability: p.availability || "", accepting: p.accepting !== 0 } });
        later("Profile saved. Families see it now."); location.href = "/teacher-profile";
      } catch (e) { toast(errMsg(e)); }
    }
  });
}

// ---------------------------------------------------------------- answer a review
function replyPage(main: HTMLElement, id: number) {
  const r = P.rt!.reviews.find((x) => x.id === id);
  if (!r) { location.href = "/teacher-profile?tab=reviews"; return; }
  main.innerHTML = `${back("/teacher-profile?tab=reviews", "My reviews")}${head("Answer a review", "Everyone can read your answer.")}
<div class="gm"><div class="st1"><section class="card"><span style="display: flex; align-items: center; gap: 10px">${avatar(r.reviewer_name, r.reviewer_avatar_url, 34)}<span class="gr"><b>${esc(r.reviewer_name)}</b><span class="mu bl">${esc(ROLE[r.reviewer_role || ""] || "Family")}, ${esc(whenT(r.created_at, false))}</span></span>${stars(r.stars)}</span><p style="border-left: 3px solid #C9D2F5; padding-left: 12px; margin-top: 12px; font-size: 16px">${esc(r.comment || "No comment, just stars.")}</p></section>
<section class="card"><div class="hb"><label class="lab" for="rrT" style="margin: 0">Your answer</label><span class="mu" id="rrN">${(r.reply || "").length} of 400</span></div><textarea class="tin" id="rrT" rows="4" maxlength="400" placeholder="Thank you ${esc(r.reviewer_name.split(" ")[0])}…">${esc(r.reply || "")}</textarea><p class="mu">Thank them, or answer what they raised.</p>
<div class="act2"><button type="button" class="bt" data-a="post">Post answer</button>${r.reply ? `<button type="button" class="tx" style="color: #C42B2B" data-a="del" data-sure="del">Remove my answer</button>` : ""}<a class="tx" href="/teacher-profile?tab=reviews">Cancel</a></div></section></div>
<aside class="st1">${card("rrG", "A good answer", `<ul class="rl">${["Thank them by name.", "Say one thing you enjoyed teaching.", "Never share a learner’s grades."].map((t) => `<li style="min-height: 0; padding: 9px 0">${t}</li>`).join("")}</ul>`)}${card("rrX", "Removing an answer", `<p class="mu">It disappears from your public profile. The review stays.</p>`)}</aside></div>`;
  main.addEventListener("input", (ev) => { const t = ev.target as HTMLTextAreaElement; if (t.id === "rrT") document.getElementById("rrN")!.textContent = `${t.value.length} of 400`; });
  onAct(main, async (a, _v, el) => {
    try {
      if (a === "post") {
        const t = (document.getElementById("rrT") as HTMLTextAreaElement).value.trim();
        if (!t) { toast("Write your answer first."); return; }
        await api.old(`/api/ratings/${id}/reply`, { method: "POST", body: { reply: t } });
        later("Answer posted. Everyone can read it."); location.href = "/teacher-profile?tab=reviews";
      } else if (a === "del") {
        if (P.sure !== "del") { P.sure = "del"; el.textContent = "Yes, remove it"; toast("Tap again to remove your answer."); return; }
        await api.old(`/api/ratings/${id}/reply`, { method: "POST", body: { reply: "" } });
        later("Answer removed. The review stays."); location.href = "/teacher-profile?tab=reviews";
      }
    } catch (e) { toast(errMsg(e)); }
  });
}
