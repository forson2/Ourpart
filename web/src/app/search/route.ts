import { kitPage } from "@/legacy/shell/kitPage";

/** Search: the learner or teacher design's search page, drawn in the browser (see legacy/shell/kitPage.ts). */
export const GET = () => kitPage("search", "/search", "Search", "student", undefined, { teacher: "teacher-search" });
