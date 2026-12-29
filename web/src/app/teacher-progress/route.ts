import { withKit } from "@/lib/kit";
import { forwardToOldApp } from "@/lib/legacy";
import { kitPage } from "@/legacy/shell/kitPage";

/**
 * /teacher-progress: the teacher design's Progress (overview, learners, lessons, live classes, money), drawn in the browser (see kit-src/tprogress.ts). The old page is still at /teacher-progress?old=1.
 */
export async function GET(request: Request) {
  const old = async () => withKit(await forwardToOldApp(request, "/teacher-progress"), "teacher");
  if (new URL(request.url).searchParams.get("old") === "1") return old();
  return kitPage("teacher-progress", "/teacher-progress", "Progress", "teacher", old);
}
