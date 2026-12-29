import { kitPage } from "@/legacy/shell/kitPage";
import { forwardToOldApp } from "@/lib/legacy";

/** /admin-live: the admin design's "Live classes (website)" screen (drawn in the browser, see legacy/shell/kitPage.ts). The original page is still at ?old=1. */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  if (q.has("old")) return forwardToOldApp(request, "/admin-live");
  return kitPage("admin-live", "/admin-live", "Live classes", "admin");
}
