import { withKit } from "@/lib/kit";
import { forwardToOldApp } from "@/lib/legacy";
import { kitPage } from "@/legacy/shell/kitPage";

/**
 * /teacher-rankings: the teacher design's Rankings (my ranking, all teachers, how it works), Badges, Legends and a Legend (kit-src/trank.ts), drawn in the browser. The old page is still at /teacher-rankings?old=1.
 */
export async function GET(request: Request) {
  const old = async () => withKit(await forwardToOldApp(request, "/teacher-rankings"), "teacher");
  if (new URL(request.url).searchParams.get("old") === "1") return old();
  return kitPage("teacher-rankings", "/teacher-rankings", "Rankings", "teacher", old);
}
