// Rankings on the teacher website, drawn as the teacher design's screens: My ranking (Web-Rankings, and
// Web-Rankings-new before the first held lesson), All teachers (Web-Leaderboard), How it works (Web-Rank-how, with
// "Try it"), Badges (Web-Rank-badges), Legends (Web-Legends) and one Legend (Web-Legend). Same data as the app
// (/api/teacher/rankings, /api/users/<id>/teacher-badges). Every teacher is ranked by the same rules.
//   /teacher-rankings[?tab=all|how|badges|legends][&legend=<key>]
import { plural } from "@/lib/teacher";

import { api, type Shell } from "./api";
import { IC, avatar, back, card, failPage, head, onAct } from "./licons";
import { subject } from "./tdash";
import { teacherFrame } from "./tframe";
import { tabs, tile } from "./tshared";
import { crest, medal } from "./brand";
import { esc } from "./ui";

type Badge = { key: string; name: string; icon: string; tier: number; tier_label: string | null; tier_color: string | null; value: number; unit: string; what: string; ladder: number[]; next?: { label: string; need: number; percent: number; missing: string[] } | null };
type Req = { label: string; have: number; need: number; percent: number; done: boolean };
type Legend = { key: string; name: string; quote: string; color: string; earned: boolean; percent: number; requirements: Req[]; holders?: number };
type Level = { index: number; name: string; points: number; next?: { name: string; percent: number; points: number; score: number } | null };
type Tier = { key: string; label: string; color: string; points: number; min_score: number };
type T = { id: number; name: string; initials?: string; avatar_url?: string | null; subjects: string[]; score: number; rank: number; level: Level; learners: number; lessons: number; parent_avg: number | null; reviews: number; is_me: boolean;
  score_parts: { quality: number; reliability: number; experience: number; ratings: number }; score_reasons?: string[]; attendance: number | null; years: number; badge_count: number; legends?: Legend[]; badges?: Badge[] };
type R = { me: T; teachers: T[]; total: number; subjects: string[]; levels: { name: string; points: number; score: number }[]; tiers: Tier[] };
type B = { badges: Badge[]; legends: Legend[]; level: Level; tiers: Tier[]; rank: number | null; of: number; score: number; subjects: Record<string, { rank: number | null; of: number }>; dp: { name: string } };
const K = { r: null as R | null, b: null as B | null, subj: "" };
const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const n1 = (x: number) => (Math.round((x || 0) * 10) / 10).toFixed(1);

/** A badge, drawn as the old teacher pages did: a medal in its tier's colour, grey and locked until earned (brand.ts). */
export function badgeArt(b: Badge, px = 44) {
  return medal({ icon: b.icon, tier: b.tier, tier_label: b.tier ? b.tier_label : null, unlocked: b.tier > 0 }, px, false);
}
/** A Legend: its picture, the locked version with a gold lock until earned (as on the old pages). */
export function legendArt(l: Legend, px = 44) {
  return crest(`/teacher-legend/${encodeURIComponent(l.key)}.svg${l.earned ? "" : "?locked=1"}`, l.earned, px);
}

export async function renderTeacherRankingsWeb(root: HTMLElement, s: Shell) {
  const q = new URLSearchParams(location.search);
  const h = location.hash;
  let tab = q.get("tab") || (h === "#trLevelsH" ? "badges" : h === "#tlTitle" ? "legends" : "mine");
  if (q.get("legend")) tab = "legends";
  const active = tab === "badges" ? "badges" : tab === "legends" ? "legends" : "rankings";
  const main = teacherFrame(root, s, active, "/teacher-rankings", tab === "badges" ? "Badges" : tab === "legends" ? "Legends" : "Rankings");
  main.innerHTML = `<p class="mu" aria-live="polite" style="margin-top: 12px">Loading the rankings…</p>`;
  try {
    [K.r, K.b] = await Promise.all([api.old<R>("/api/teacher/rankings"), api.old<B>(`/api/users/${s.user_id}/teacher-badges`)]);
  } catch (e) { failPage(main, "Rankings", e); return; }
  if (q.get("legend")) return legendPage(main, q.get("legend")!);
  const draw = async () => {
    if (tab === "badges") return badgesPage(main);
    if (tab === "legends") return legendsPage(main);
    if (tab === "all") return allPage(main);
    if (tab === "how") return howPage(main);
    return minePage(main);
  };
  await draw();
  onAct(main, async (a, v) => {
    if (a === "tab") { tab = v; history.replaceState(null, "", v === "mine" ? "/teacher-rankings" : `/teacher-rankings?tab=${v}`); await draw(); }
  });
  main.addEventListener("change", async (ev) => {
    const t = ev.target as HTMLSelectElement;
    if (t.id === "rkSubj") { K.subj = t.value; K.r = await api.old<R>(`/api/teacher/rankings${K.subj ? `?subject=${encodeURIComponent(K.subj)}` : ""}`); allPage(main); }
  });
}
const T3: [string, string][] = [["mine", "My ranking"], ["all", "All teachers"], ["how", "How it works"]];

// ---------------------------------------------------------------- my ranking
function minePage(main: HTMLElement) {
  const { me, total, levels, teachers } = K.r!;
  const b = K.b!;
  const earned = b.badges.filter((x) => x.tier > 0);
  if (!me.score && !me.lessons) {
    const first = b.badges.slice(0, 3);
    main.innerHTML = `${head("Rankings", "You are not ranked yet.", `<a class="bt q" href="/teacher-rankings?tab=how">How it works</a>`)}
<div class="gm"><div class="st1"><section class="card" style="flex-direction: row; display: flex; align-items: center; gap: 18px"><b style="font-size: 44px">0</b><span class="gr"><b class="bl" style="font-size: 18px">Everyone starts at 0</b><span class="mu">Your first held lesson starts your score.</span></span></section>
${card("rnS", "Start here", `<ul class="rl"><li>${tile("#EEF1FD", IC("card", 16).replace("<svg", '<svg style="color: #3451D9"'), 34)}<span class="gr"><b>Set your lesson fee</b><span class="mu bl">Families can ask you after this</span></span><a class="bt" href="/teacher-parent?details=1">Set fee</a></li><li>${tile("#EEF1FD", IC("video", 16).replace("<svg", '<svg style="color: #3451D9"'), 34)}<span class="gr"><b>Teach a live class</b><span class="mu bl">Learners rate it, and that counts</span></span><a class="bt q" href="/teacher-live?plan=1">Plan one</a></li></ul>`)}
${card("rnB", "First badges to earn", `<div class="g3p" style="text-align: center">${first.map((x) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 6px">${badgeArt(x)}<b>${esc(x.name)}</b><span class="mu">${esc(x.next?.missing?.[0] || x.what)}</span></div>`).join("")}</div>`, `<a class="tx" href="/teacher-rankings?tab=badges">All badges</a>`)}</div>
<aside class="st1">${card("rnT", "Top 3 this month", `<ul class="rl">${teachers.slice(0, 3).map((t, i) => `<li><b style="width: 16px">${i + 1}</b>${avatar(t.name, t.avatar_url, 34)}<span class="gr"><b>${esc(t.name)}</b><span class="mu bl">${esc(t.subjects[0] || "")}</span></span><b>${n1(t.score)}</b></li>`).join("")}</ul>`, `<a class="tx" href="/teacher-rankings?tab=all">All teachers</a>`)}
${(() => { const l = b.legends.find((x) => !x.holders) || b.legends[b.legends.length - 1]; return l ? card("rnL", "A Legend nobody has", `<div style="display: flex; align-items: center; gap: 12px">${legendArt(l)}<span class="gr"><b>${esc(l.name)}</b><span class="mu bl">No teacher holds this yet</span></span></div>`, `<a class="tx" href="/teacher-rankings?tab=legends">Legends</a>`) : ""; })()}</aside></div>`;
    return;
  }
  const pct = Math.max(0, Math.min(100, (me.score / 10) * 100));
  const ring = `<svg width="110" height="110" viewBox="0 0 110 110" role="img" aria-label="Score ${n1(me.score)} of 10"><circle cx="55" cy="55" r="46" fill="none" stroke="#E6E9F2" stroke-width="10"/><circle cx="55" cy="55" r="46" fill="none" stroke="#4361EE" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(pct / 100) * 289} 289" transform="rotate(-90 55 55)"/><text x="55" y="62" text-anchor="middle" font-size="24" font-weight="700" fill="#191E33">${n1(me.score)}</text></svg>`;
  const part = (l: string, v: number, w: string, sub: string) => `<div><div class="hb"><b>${l}</b><b>${n1(v)}</b></div><span class="bar" style="align-self: stretch" role="img" aria-label="${Math.round(v * 10)} percent"><i style="width: ${v * 10}%; background: #4361EE"></i></span><span class="mu bl">${w}</span><span class="mu bl">${sub}</span></div>`;
  const lv = me.level;
  const subj = Object.entries(b.subjects);
  main.innerHTML = `${head("Rankings", "Teach more, keep your lessons and earn good reviews to climb.")}${tabs(T3, "mine")}
<div class="gm"><div class="st1"><section class="card" style="flex-direction: row; display: flex; align-items: center; gap: 22px; flex-wrap: wrap">${ring}<span class="gr"><span class="mu">Your Eschool score</span><b class="bl" style="font-size: 22px">${ord(me.rank)} of ${plural(total, "teacher")}</b><span>${esc(lv.name)} teacher</span></span><span style="display: flex; gap: 26px; text-align: center"><span><b class="bl" style="font-size: 20px">${earned.length}</b><span class="mu">Badges</span></span><span><b class="bl" style="font-size: 20px">${lv.points}</b><span class="mu">Badge points</span></span></span></section>
${card("rkH", "How your score is made", `<div class="g3p">${part("Quality", me.score_parts.quality, "60% of the score", me.score_parts.ratings ? `${n1((me.score_parts.quality || 0) / 2)} stars from ${plural(me.score_parts.ratings, "rating")}` : "No ratings yet")}${part("Reliability", me.score_parts.reliability, "20% of the score", me.attendance == null ? "No booked lessons yet" : `${Math.round(me.attendance)}% of lessons held`)}${part("Experience", me.score_parts.experience, "20% of the score", `${me.years ? plural(me.years, "year") : "Under a year"}, ${plural(me.lessons, "lesson")}`)}</div>`, `<a class="tx" href="/teacher-rankings?tab=how">What counts</a>`)}
${card("rkB", "Your badges", earned.length ? `<div class="g4p" style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; text-align: center">${earned.map((x) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 4px">${badgeArt(x)}<b>${esc(x.name)}</b><span class="mu">${esc(x.tier_label || "")}</span></div>`).join("")}</div>` : `<p class="mu">No badges yet. Your first comes with your first learners and lessons.</p>`, `<a class="tx" href="/teacher-rankings?tab=badges">All ${plural(b.badges.length, "badge")}</a>`)}</div>
<aside class="st1">${card("rkL", "Your level", `<b class="bl" style="font-size: 20px; margin-bottom: 8px">${esc(lv.name)}</b><span style="display: flex; gap: 4px; margin-bottom: 8px">${levels.slice(1).map((_, i) => `<i style="flex: 1; height: 6px; border-radius: 3px; background: ${i < lv.index ? "#4361EE" : "#E1E5EF"}"></i>`).join("")}</span>${lv.next ? `<p class="mu">${plural(Math.max(0, lv.next.points - lv.points), "more badge point")} for ${esc(lv.next.name)}${lv.next.score ? ` and a score of ${lv.next.score}` : ""}.</p>` : `<p class="mu">The top level.</p>`}
<ul class="rl" style="margin-top: 10px">${levels.map((l, i) => `<li style="min-height: 0; padding: 9px 0"><span class="gr"${i === lv.index ? ' style="font-weight: 650"' : ' class="gr mu"'}>${esc(l.name)}</span><span class="mu">${i === lv.index ? "You are here" : i === 0 ? "Start" : `${l.points} points${l.score ? `, score ${l.score}` : ""}`}</span></li>`).join("")}</ul>`)}
${subj.length ? card("rkS", "By subject", `<ul class="rl">${subj.map(([n, x]) => { const sj = subject(n); return `<li>${tile(sj.color, sj.icon, 34)}<span class="gr"><b>${esc(n)}</b><span class="mu bl">of ${plural(x.of, "teacher")}</span></span><b>${x.rank ? ord(x.rank) : "Not yet"}</b></li>`; }).join("")}</ul>`) : ""}</aside></div>`;
}

// ---------------------------------------------------------------- all teachers
function allPage(main: HTMLElement) {
  const { teachers, total, subjects } = K.r!;
  const shown = teachers.slice(0, 50);
  main.innerHTML = `${head("All teachers", `${plural(total, "teacher")}, ranked by the same rules.`, `<select class="tin" id="rkSubj" aria-label="Subject" style="margin: 0; width: auto"><option value="">All subjects</option>${subjects.map((x) => `<option${x === K.subj ? " selected" : ""}>${esc(x)}</option>`).join("")}</select>`)}${tabs(T3, "all")}
<section class="card"><div class="tbw"><table class="tbl"><thead><tr><th>Place</th><th>Teacher</th><th>Score</th><th>Level</th><th>Learners</th><th>Lessons</th><th>Parent reviews</th></tr></thead><tbody>${shown.map((t) => `<tr${t.is_me ? ' style="background: #EEF1FD"' : ""}><td>${t.rank}</td><td><span style="display: flex; align-items: center; gap: 10px">${avatar(t.name, t.avatar_url, 32)}<span class="gr"><b>${esc(t.name)}${t.is_me ? " (you)" : ""}</b><span class="mu bl">${esc(t.subjects.join(", "))}</span></span></span></td><td><b>${n1(t.score)}</b></td><td>${esc(t.level.name)}</td><td>${t.learners}</td><td>${t.lessons}</td><td>${t.parent_avg ? n1(t.parent_avg) : "None yet"}</td></tr>`).join("")}</tbody></table></div>
<p class="mu" style="margin-top: 12px">The top ${shown.length} of ${total}. When scores are equal, the teacher with more lessons comes first.</p></section>`;
}

// ---------------------------------------------------------------- how it works, with "Try it"
function howPage(main: HTMLElement) {
  const me = K.r!.me;
  let stars = me.score_parts.ratings ? Math.round((me.score_parts.quality / 2) * 10) / 10 : 4.5, held = me.attendance ?? 90, lessons = me.lessons || 20;
  const score = () => { const q = stars * 2, r = held / 10, e = (Math.min(1, (me.years || 1) / 3) * 0.5 + Math.min(1, lessons / 50) * 0.5) * 10; return 0.6 * q + 0.2 * r + 0.2 * e; };
  const line = (c: string, p: string, b: string, m: string) => `<li style="align-items: flex-start"><b style="color: ${c}; font-size: 22px; width: 70px">${p}</b><span class="gr"><b>${b}</b><span class="mu bl">${m}</span></span></li>`;
  main.innerHTML = `${back("/teacher-rankings", "Rankings")}${head("The same rules for every teacher", "Your score is out of 10 and everyone starts at 0.")}${tabs(T3, "how")}
<div class="gm"><div class="st1">${card("hwW", "What counts", `<span style="display: flex; gap: 4px; margin-bottom: 8px"><i style="flex: 6; height: 10px; border-radius: 5px; background: #4361EE"></i><i style="flex: 2; height: 10px; border-radius: 5px; background: #0E7C66"></i><i style="flex: 2; height: 10px; border-radius: 5px; background: #6D3FD1"></i></span><ul class="rl">${line("#4361EE", "60%", "Quality", "Reviews, live class ratings and private lesson ratings, averaged. 5 stars is 10.")}${line("#0E7C66", "20%", "Reliability", "Booked lessons really held, proved by the Eschool call. It’s 0 until your first booked lesson.")}${line("#6D3FD1", "20%", "Experience", "Half for time on Eschool (full at 3 years), half for lessons taught (full at 50).")}</ul>`)}
${card("hwT", "Try it", `<label class="lab">Average rating: <span id="tyS">${stars}</span> of 5<input type="range" id="tyStars" min="1" max="5" step="0.1" value="${stars}" style="width: 100%"></label><label class="lab">Booked lessons held: <span id="tyH">${held}</span>%<input type="range" id="tyHeld" min="0" max="100" step="1" value="${held}" style="width: 100%"></label><label class="lab">Lessons taught: <span id="tyL">${lessons}</span><input type="range" id="tyLes" min="0" max="100" step="1" value="${lessons}" style="width: 100%"></label>`)}</div>
<aside class="st1">${card("hwS", "That score would be", `<b style="font-size: 40px" id="tyOut">${n1(score())}</b><p class="mu">out of 10, with ${me.years ? plural(me.years, "year") : "under a year"} on Eschool</p>`)}${card("hwTie", "If two teachers tie", `<p class="mu">More lessons comes first, then more reviews.</p>`)}
${card("hwY", "Your ranking", `<p><b style="font-size: 22px">${n1(me.score)}</b> <span class="mu">${ord(me.rank)} of ${K.r!.total}</span></p><a class="bt q" style="margin-top: 10px" href="/teacher-rankings">See my ranking</a>`)}</aside></div>`;
  main.addEventListener("input", (ev) => {
    const t = ev.target as HTMLInputElement;
    if (t.id === "tyStars") { stars = Number(t.value); document.getElementById("tyS")!.textContent = String(stars); }
    else if (t.id === "tyHeld") { held = Number(t.value); document.getElementById("tyH")!.textContent = String(held); }
    else if (t.id === "tyLes") { lessons = Number(t.value); document.getElementById("tyL")!.textContent = String(lessons); }
    else return;
    document.getElementById("tyOut")!.textContent = n1(score());
  });
}

// ---------------------------------------------------------------- badges
function badgesPage(main: HTMLElement) {
  const b = K.b!;
  const earned = b.badges.filter((x) => x.tier > 0);
  const next = b.level.next;
  main.innerHTML = `${head("Badges", `${plural(earned.length, "badge")}, ${plural(b.level.points, "point")}. A badge you have earned is yours for good.`)}
<div class="gm"><div class="st1"><div class="g3p">${b.badges.map((x) => {
    const top = x.tier >= 5;
    return `<section class="card"><div style="display: flex; gap: 12px; align-items: flex-start">${badgeArt(x)}<span class="gr"><b class="bl" style="font-size: 15px">${esc(x.name)}</b><span class="mu">${x.tier ? `${esc(x.tier_label || "")}, ${plural(b.tiers[x.tier - 1]?.points || x.tier, "point")}` : "Not earned yet"}</span></span></div>
<p style="margin: 12px 0 6px">${esc(String(x.value))} ${esc(x.unit)}</p><span class="bar" style="align-self: stretch" role="img" aria-label="${x.next?.percent ?? 100} percent"><i style="width: ${top ? 100 : x.next?.percent ?? 0}%; background: #4361EE"></i></span><p class="mu" style="margin-top: 6px">${top ? "The top tier" : x.next ? `Next: ${esc(x.next.missing.join(", ") || `${x.next.need} ${x.unit}`)}` : ""}</p></section>`;
  }).join("")}</div></div>
<aside class="st1">${card("bdK", "Kinds of badge", `<ul class="rl">${b.tiers.map((t) => `<li style="min-height: 0; padding: 9px 0"><i style="width: 10px; height: 10px; transform: rotate(45deg); background: ${t.color}"></i><span class="gr"><b>${esc(t.label)}</b></span><span class="mu">${plural(t.points, "point")}</span><span class="mu" style="width: 74px; text-align: right">${t.min_score ? `Score ${t.min_score}` : "Any score"}</span></li>`).join("")}</ul>`)}
${next ? card("bdN", `Next level: ${esc(next.name)}`, `<p class="mu">You need ${plural(next.points, "badge point")} and have ${b.level.points}.${next.score ? ` A score of ${next.score} too.` : ""}</p>`, `<a class="tx" href="/teacher-rankings">Ranking</a>`) : ""}</aside></div>`;
}

// ---------------------------------------------------------------- legends
function reqRow(r: Req) {
  return `<div style="margin-top: 8px"><div class="hb"><span class="mu">${esc(r.label)}</span>${r.done ? `<b style="color: #14713A">Met</b>` : `<span class="mu">${esc(String(r.have))} of ${esc(String(r.need))}</span>`}</div><span class="bar" style="align-self: stretch" role="img" aria-label="${r.percent} percent"><i style="width: ${r.done ? 100 : r.percent}%; background: ${r.done ? "#14713A" : "#4361EE"}"></i></span></div>`;
}
function legendsPage(main: HTMLElement) {
  const b = K.b!;
  main.innerHTML = `${head("Legends", "The rarest honours. Each needs several hard things at once.")}
<div class="g3p">${b.legends.map((l) => `<a class="card" href="/teacher-rankings?legend=${esc(l.key)}" style="text-decoration: none; color: inherit"><div style="display: flex; gap: 12px; align-items: center">${legendArt(l, 48)}<span class="gr"><b class="bl" style="font-size: 15px">${esc(l.name)}</b><span class="mu">${esc(l.quote)}</span></span>${l.earned ? `<span class="tag gt">Earned</span>` : ""}</div>${l.requirements.map(reqRow).join("")}</a>`).join("")}</div>
<section class="card" style="flex-direction: row; display: flex; align-items: center; gap: 16px; background: #3451D9; color: #FFFFFF; margin-top: 16px">${K.r!.me.avatar_url ? `<img src="${esc(K.r!.me.avatar_url)}" alt="" width="44" height="44" style="border-radius: 50%; background: #FFFFFF">` : ""}<span class="gr"><b class="bl" style="font-size: 16px">Your picture is ${esc(b.dp?.name || "Eschool Educator")}</b><span style="opacity: .9">Every teacher starts with it. It changes by itself when you earn a Legend.</span></span><a class="bt q" href="/teacher-rankings?tab=badges">See your badges</a></section>`;
}
function legendPage(main: HTMLElement, key: string) {
  const l = K.b!.legends.find((x) => x.key === key);
  if (!l) { location.href = "/teacher-rankings?tab=legends"; return; }
  const holders = K.r!.me.legends?.find((x) => x.key === key)?.holders ?? 0;
  const left = l.requirements.filter((r) => !r.done);
  main.innerHTML = `${back("/teacher-rankings?tab=legends", "Legends")}${head(esc(l.name), esc(l.quote))}
<div class="gm"><div class="st1"><section class="card" style="flex-direction: row; display: flex; align-items: center; gap: 22px; flex-wrap: wrap">${legendArt(l, 110)}<span class="gr"><b class="bl" style="font-size: 22px">${l.earned ? "You hold this Legend" : l.percent >= 60 ? "You’re getting close" : "A long way to go, and worth it"}</b><span class="mu">${l.earned ? "It shows on your profile and your picture." : left.map((r) => esc(r.label)).join(". ")}.</span><span class="bar" style="align-self: stretch; margin-top: 10px" role="img" aria-label="${l.percent} percent"><i style="width: ${l.percent}%; background: #4361EE"></i></span><span class="mu">${l.percent}% of the way, on average</span></span></section>
${card("lgW", "What it needs", l.requirements.map(reqRow).join(""))}</div>
<aside class="st1">${card("lgH", "Who has it", `<p class="mu">${holders ? `${plural(holders, "teacher")} ${holders === 1 ? "holds" : "hold"} it.` : "No teacher holds this yet."}</p>`, `<a class="tx" href="/teacher-rankings?tab=all">All teachers</a>`)}
${card("lgF", "Get there faster", `<div style="display: grid; gap: 8px"><a class="bt q" href="/teacher-parent?book=0">Book paid lessons</a><a class="bt q" href="/teacher-requests">Answer requests</a></div>`)}</aside></div>`;
}
