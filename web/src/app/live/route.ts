import * as Page from "@/legacy/shell/Live";
import { kitPage } from "@/legacy/shell/kitPage";
import { oldLearnerRoute } from "@/legacy/shell/oldLearnerRoute";

/**
 * Live classes: the learner design's screens (the list, a class, rating one), drawn in the browser (see
 * legacy/shell/kitPage.ts). Watching a class (?watch=<id>) is still the old classroom, and the old page is at ?old=1.
 */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  if (!q.get("watch") && q.get("old") !== "1") return kitPage("live", "/live", "Live classes");
  const r = await oldLearnerRoute(request, "/live", Page);
  if (!q.get("watch") || !(r.headers.get("content-type") || "").includes("text/html")) return r;
  // the classroom in the learner design's look (public/legacy/kit/classroom-skin.css)
  const html = (await r.text()).replace("</head>", '<link rel="stylesheet" href="/legacy/kit/classroom-skin.css?v=3"></head>');
  const headers = new Headers(r.headers);
  headers.delete("content-length");
  return new Response(html, { status: r.status, headers });
}
