import { withKit } from "@/lib/kit";
import { forwardToOldApp } from "@/lib/legacy";
import { kitPage } from "@/legacy/shell/kitPage";

/**
 * /teacher-profile: the teacher design's Profile (overview, reviews, badges, rankings), what families see, a new teacher's profile, Edit profile and answering a review (kit-src/tprofile.ts), drawn in the browser. The old page is still at /teacher-profile?old=1.
 */
export async function GET(request: Request) {
  const old = async () => withKit(await forwardToOldApp(request, "/teacher-profile"), "teacher");
  if (new URL(request.url).searchParams.get("old") === "1") return old();
  return kitPage("teacher-profile", "/teacher-profile", "Profile", "teacher", old);
}
