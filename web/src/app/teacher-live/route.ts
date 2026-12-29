import { withKit } from "@/lib/kit";
import { forwardToOldApp } from "@/lib/legacy";
import { kitPage } from "@/legacy/shell/kitPage";

/**
 * /teacher-live: the teacher design's Live classes (coming up, past, plan a class, class ended), drawn in the browser (see kit-src/tlive.ts). The studio is /teacher-live/studio/<id>. The old page is still at /teacher-live?old=1.
 */
export async function GET(request: Request) {
  const old = async () => withKit(await forwardToOldApp(request, "/teacher-live"), "teacher");
  if (new URL(request.url).searchParams.get("old") === "1") return old();
  return kitPage("teacher-live", "/teacher-live", "Live classes", "teacher", old);
}
