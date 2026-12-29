import { kitPage } from "@/legacy/shell/kitPage";
import { forwardToOldApp } from "@/lib/legacy";

/** /admin-planner: the admin design's "Learning planner (website)" screen (drawn in the browser, see legacy/shell/kitPage.ts). The original page is still at ?old=1. */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  if (q.has("old")) return forwardToOldApp(request, "/admin-planner");
  return kitPage("admin-planner", "/admin-planner", "Learning planner", "admin");
}
