import { kitPage } from "@/legacy/shell/kitPage";
import { forwardToOldApp } from "@/lib/legacy";

/**
 * /parent-controls: the parent design's "Manage learner (website)" screen (drawn in the browser, see legacy/shell/kitPage.ts).
 * ?old=1 is the original page, and what the page asks for its values (X-Eschool-Context).
 */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  if (q.has("old") || request.headers.get("x-eschool-context")) return forwardToOldApp(request, "/parent-controls");
  return kitPage("parent-controls", "/parent-controls", "Manage learner", "parent");
}
