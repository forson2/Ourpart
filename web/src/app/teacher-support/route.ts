import { withKit } from "@/lib/kit";
import { forwardToOldApp } from "@/lib/legacy";
import { kitPage } from "@/legacy/shell/kitPage";

/**
 * /teacher-support: the teacher design's Help (my tickets, questions, contact us) and a ticket (kit-src/taccount.ts), drawn in the browser. The old page is still at /teacher-support?old=1.
 */
export async function GET(request: Request) {
  const old = async () => withKit(await forwardToOldApp(request, "/teacher-support"), "teacher");
  if (new URL(request.url).searchParams.get("old") === "1") return old();
  return kitPage("teacher-support", "/teacher-support", "Help", "teacher", old);
}
