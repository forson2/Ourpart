import { withKit } from "@/lib/kit";
import { forwardToOldApp } from "@/lib/legacy";
import { kitPage } from "@/legacy/shell/kitPage";

/**
 * /teacher-parent: the teacher design's My learners, Lessons, Payments and their pages (a learner, stop teaching, book, report, cancel, lesson details), drawn in the browser (see kit-src/tlessons.ts). The old page is still at /teacher-parent?old=1.
 */
export async function GET(request: Request) {
  const old = async () => withKit(await forwardToOldApp(request, "/teacher-parent"), "teacher");
  if (new URL(request.url).searchParams.get("old") === "1") return old();
  return kitPage("teacher-parent", "/teacher-parent", "My learners", "teacher", old);
}
