import "server-only";

import { FAVICON_LINK } from "@/lib/brand";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ROLE_HOME, type Role } from "@eschool/shared";
import { skeletonPage } from "@/lib/skeleton";

import { apiFetch } from "@/lib/session";

type Shell = {
  user_id: number; firstname: string; lastname: string; email: string; role: Role; avatar_url: string | null;
  country_name: string; course_ids: string[] | null; quote_text: string; quote_author: string;
};

/** The page script and its fonts change together; bump this when either changes. */
const V = 49;
/** Pages drawn from the newer website designs, with the design's own styles. */
const DESIGN_CSS: Record<string, string> = { dashboard: "learner-web.css", courses: "learner-web.css", progres: "learner-web.css", goals: "learner-web.css", leaderboard: "learner-web.css", points: "learner-web.css", achievements: "learner-web.css", "teacher-dashboard": "teacher-web.css", "teacher-requests": "teacher-web.css", "teacher-schedule": "teacher-web.css", "teacher-parent": "teacher-web.css", "teacher-live": "teacher-web.css", "teacher-messages": "teacher-web.css", "teacher-progress": "teacher-web.css", "teacher-rankings": "teacher-web.css", "teacher-profile": "teacher-web.css", "teacher-settings": "teacher-web.css", "teacher-support": "teacher-web.css", "teacher-notifications": "teacher-web.css", "teacher-search": "teacher-web.css", "admin-dashboard": "admin-web.css", "admin-users": "admin-web.css", "admin-payments": "admin-web.css", admin_support: "admin-web.css", admin_messages: "admin-web.css", "admin-activity": "admin-web.css", "admin-live": "admin-web.css", "admin-planner": "admin-web.css", admin_resources: "admin-web.css", "admin-reviews": "admin-web.css", "admin-announcements": "admin-web.css", "admin-settings": "admin-web.css", "parent-dashboard": "admin-web.css", "parent-children": "admin-web.css", "parent-message": "admin-web.css", "parent-progress": "admin-web.css", "parent-teacher": "admin-web.css", "parent-goals": "admin-web.css", "parent-controls": "admin-web.css", "parent-link": "admin-web.css", "parent-settings": "admin-web.css", "parent-support": "admin-web.css", "admin-notifications": "admin-web.css", "parent-notifications": "admin-web.css" };

/**
 * A learner, teacher or admin page drawn from the learner design's website row (kit-src, bundled to /legacy/kit/learner-web.js): the
 * server checks who is signed in and hands the page its starting data; the browser draws the design and fills it
 * from the same API as the app. The old app's extras for signed-in pages (calls, time zone) are added as before.
 */
export async function kitPage(page: string, path: string, title: string, role: Role = "student", fallback?: () => Promise<Response>, alt: Partial<Record<Role, string>> = {}): Promise<Response> {
  const shellRes = await apiFetch("/learner-shell");
  // signed out, or someone this page isn't drawn for: the old page answers when there is one
  if ((shellRes.status === 401 || shellRes.status === 403) && fallback) return fallback();
  if (shellRes.status === 401 || shellRes.status === 403) redirect("/session-ended");
  if (!shellRes.ok) throw new Error(`API answered ${shellRes.status}`);
  const s: Shell = await shellRes.json();
  // a page some other role has its own design of (a teacher's Notifications and Search)
  if (alt[s.role]) { page = alt[s.role]!; role = s.role; }
  const css = DESIGN_CSS[page] ?? "learner-web.css";
  if (s.role !== role && fallback) return fallback();
  if (s.role !== role) redirect(ROLE_HOME[s.role]);

  // the page's starting data, safe inside a <script> (no "</script>" can close it early)
  const boot = JSON.stringify(s).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title} · Eschool</title>
${FAVICON_LINK}
<link rel="stylesheet" href="/vendor/fontawesome-6.4.0/css/all.min.css">
<link rel="stylesheet" href="/legacy/kit/brand.css?v=${V}">${css ? `\n<link rel="preload" href="/legacy/kit/fonts/Figtree.woff2" as="font" type="font/woff2" crossorigin>\n<link rel="stylesheet" href="/legacy/kit/${css}?v=${V}">` : ""}
<link rel="stylesheet" href="/legacy/kit/motion.css?v=${V}">
<link rel="stylesheet" href="/legacy/kit/dark-brand.css?v=${V}">${css ? `\n<link rel="stylesheet" href="/legacy/kit/dark-${css}?v=${V}">` : ""}
<link rel="stylesheet" href="/legacy/kit/dark-motion.css?v=${V}">
<style>
@font-face{font-family:Gabarito;src:url(/legacy/kit/fonts/Gabarito_500Medium.ttf) format("truetype");font-weight:500;font-display:swap}
@font-face{font-family:Gabarito;src:url(/legacy/kit/fonts/Gabarito_600SemiBold.ttf) format("truetype");font-weight:600;font-display:swap}
@font-face{font-family:Gabarito;src:url(/legacy/kit/fonts/Gabarito_700Bold.ttf) format("truetype");font-weight:700 900;font-display:swap}
@font-face{font-family:"Open Sans";src:url(/legacy/kit/fonts/OpenSans_400Regular.ttf) format("truetype");font-weight:400;font-display:swap}
@font-face{font-family:"Open Sans";src:url(/legacy/kit/fonts/OpenSans_600SemiBold.ttf) format("truetype");font-weight:600;font-display:swap}
@font-face{font-family:"Open Sans";src:url(/legacy/kit/fonts/OpenSans_700Bold.ttf) format("truetype");font-weight:700 800;font-display:swap}
body{margin:0;background:${css ? "#F7F8FB" : "#F1F4FC"}}
html[data-theme=dark] body{background:#000000;color:#E2E5EE}
html[data-theme=dark] a:not([class]){color:#8FA2FF}
html[data-theme=dark] body .sk:not(.skpick .sk){background-color:#17171B !important;background-image:linear-gradient(90deg,rgba(255,255,255,0) 0,rgba(255,255,255,.07) 50%,rgba(255,255,255,0) 100%) !important;background-size:220px 100%;background-repeat:no-repeat;background-position:-220px 0}
html[data-theme=dark] .pick,html[data-theme=dark] .pban{background:#3B57DE !important;color:#fff}
html[data-theme=dark] body .pick .p3 a,html[data-theme=dark] body .pban a.bt.w,html[data-theme=dark] body .pban .bt.w,html[data-theme=dark] body .pban a.bt{background:#fff !important;color:#2F49C9 !important;border-color:#fff !important}
html[data-theme=dark] .pick .p3 a:hover,html[data-theme=dark] .pban .bt.w:hover{background:#E8ECFE !important}
a{color:#3451D9}a:hover{color:#14193B}
a,button{transition:transform .15s ease-out}
a:active,button:active{transform:scale(.97)}
:focus-visible{outline:3px solid #4361EE;outline-offset:2px}
.kw-nav:hover{background:#EDF0F9 !important}
.kw-nav[aria-current="page"]:hover{background:#E4EAFD !important}
.kw-tile:hover,.kw-card:hover{box-shadow:inset 0 0 0 1.5px #4361EE}
.kw-day:hover{background:#EDF0F9 !important}
.kw-row:hover{background:#F1F4FC}
button:disabled{opacity:.6;cursor:default}
@media (prefers-reduced-motion:reduce){a,button{transition:none}a:active,button:active{transform:none}}
</style>
<script>window.__ES = ${boot};
(function(){try{var m=localStorage.getItem("settings.themeMode."+(window.__ES.email||""));var d=m==="dark"||((m==="auto"||m==="system")&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.setAttribute("data-theme",d?"dark":"light")}catch(e){}})();</script>
</head>
<body>
<div id="kwRoot" data-page="${page}">${skeletonPage(page)}</div>
<noscript><p style="padding:24px;font-family:sans-serif">Eschool needs JavaScript turned on.</p></noscript>
<script src="/legacy/kit/learner-web.js?v=${V}" defer></script>
<script src="/eschool-calls.js?v=3" defer></script>
</body>
</html>`;
  const sticky = (await cookies()).get("es_sticky");
  const done = await apiFetch(`/page-extras?path=${encodeURIComponent(path)}`, {
    method: "POST", body: html,
    headers: { "Content-Type": "text/html; charset=utf-8", ...(sticky ? { Cookie: `es_sticky=${sticky.value}` } : {}) },
  });
  if (!done.ok) throw new Error(`API answered ${done.status}`);
  return new Response(await done.text(), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
