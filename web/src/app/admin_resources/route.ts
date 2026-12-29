import { kitPage } from "@/legacy/shell/kitPage";
import { forwardToOldApp } from "@/lib/legacy";

/** /admin_resources: the admin design's "Resources (website)" screen (drawn in the browser, see legacy/shell/kitPage.ts). The original page is still at ?old=1. */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  if (q.has("old")) return forwardToOldApp(request, "/admin_resources");
  return kitPage("admin_resources", "/admin_resources", "Resources", "admin");
}
