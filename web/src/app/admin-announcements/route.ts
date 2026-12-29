import { kitPage } from "@/legacy/shell/kitPage";
import { forwardToOldApp } from "@/lib/legacy";

/** /admin-announcements: the admin design's "Announcements (website)" screen (drawn in the browser, see legacy/shell/kitPage.ts). The original page is still at ?old=1. */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  if (q.has("old")) return forwardToOldApp(request, "/admin-announcements");
  return kitPage("admin-announcements", "/admin-announcements", "Announcements", "admin");
}
