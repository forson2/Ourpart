import { withKit } from "@/lib/kit";
import { forwardToOldApp } from "@/lib/legacy";
import { kitPage } from "@/legacy/shell/kitPage";

/**
 * /teacher-messages: the teacher design's Messages and Quick replies, drawn in the browser (see kit-src/lmessages.ts, shared with the learner page). The old page is still at /teacher-messages?old=1.
 */
export async function GET(request: Request) {
  const old = async () => withKit(await forwardToOldApp(request, "/teacher-messages"), "teacher");
  if (new URL(request.url).searchParams.get("old") === "1") return old();
  return kitPage("teacher-messages", "/teacher-messages", "Messages", "teacher", old);
}
