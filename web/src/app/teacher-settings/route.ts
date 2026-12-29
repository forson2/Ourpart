import { withKit } from "@/lib/kit";
import { forwardToOldApp } from "@/lib/legacy";
import { kitPage } from "@/legacy/shell/kitPage";

/**
 * /teacher-settings: the teacher design's Settings (profile, teaching, earnings, notifications, security, privacy, appearance, policies) and What families see (kit-src/taccount.ts), drawn in the browser. The old page is still at /teacher-settings?old=1.
 */
export async function GET(request: Request) {
  const old = async () => withKit(await forwardToOldApp(request, "/teacher-settings"), "teacher");
  if (new URL(request.url).searchParams.get("old") === "1") return old();
  return kitPage("teacher-settings", "/teacher-settings", "Settings", "teacher", old);
}
