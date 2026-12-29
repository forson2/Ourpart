import { forwardToOldApp } from "@/lib/legacy";

/**
 * /teacher-live/studio/<class>: the old live studio for a teacher's class (camera, Go live, chat, raised hands, end),
 * in the teacher design's look (public/legacy/kit/studio-skin.css). The buttons and the call are the old page's own.
 */
export async function GET(request: Request) {
  const r = await forwardToOldApp(request);
  if (!(r.headers.get("content-type") || "").includes("text/html")) return r;
  const html = (await r.text()).replace("</head>", '<link rel="stylesheet" href="/legacy/kit/studio-skin.css?v=2"></head>');
  const headers = new Headers(r.headers);
  headers.delete("content-length");
  return new Response(html, { status: r.status, headers });
}
