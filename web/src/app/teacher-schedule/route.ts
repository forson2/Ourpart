import { withKit } from "@/lib/kit";
import { forwardToOldApp } from "@/lib/legacy";
import { kitPage } from "@/legacy/shell/kitPage";

/**
 * /teacher-schedule: the teacher design's Schedule (day, week, list, new event, event details, mark a day), drawn in
 * the browser (see kit-src/lschedule.ts). The old page is still at /teacher-schedule?old=1.
 */
export async function GET(request: Request) {
  const old = async () => withKit(await forwardToOldApp(request, "/teacher-schedule"), "teacher");
  if (new URL(request.url).searchParams.get("old") === "1") return old();
  return kitPage("teacher-schedule", "/teacher-schedule", "Schedule", "teacher", old);
}
