import { kitPage } from "@/legacy/shell/kitPage";
import { forwardToOldApp } from "@/lib/legacy";

/**
 * /notifications: opened in the browser by a learner or a teacher, their design's Notifications page (see
 * legacy/shell/kitPage.ts); asked for by a page's script (the old pages' bell reads it here), the old answer.
 */
export function GET(request: Request) {
  const page = (request.headers.get("accept") || "").includes("text/html") && !request.headers.get("x-requested-with");
  if (!page || new URL(request.url).searchParams.get("old") === "1") return forwardToOldApp(request);
  return kitPage("notifications", "/notifications", "Notifications", "student", () => forwardToOldApp(request), { teacher: "teacher-notifications", admin: "admin-notifications", parent: "parent-notifications" });
}
