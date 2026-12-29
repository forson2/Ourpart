import CAP from "./cap.json";

/**
 * Eschool's tab icon (favicon): the one the old Eschool pages used, a graduation cap in a blue-to-teal gradient on a
 * dark rounded square. Every page uses this one: the Next pages (app/layout.tsx), the pages drawn in the browser
 * (legacy/shell/kitPage.ts), the sign-in pages and the old pages passed through from the API.
 */
export const FAVICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%2360A5FA'/%3E%3Cstop offset='100%25' stop-color='%232DD4BF'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='64' height='64' rx='12' fill='%230F172A'/%3E%3Cpath d='M32 6 60 21 32 36 4 21Z' fill='url(%23g)'/%3E%3Ccircle cx='32' cy='21' r='3.4' fill='%230F172A'/%3E%3Cpath d='M32 21C40 27 44 34 44 44' fill='none' stroke='url(%23g)' stroke-width='3.4' stroke-linecap='round'/%3E%3Cpath d='M38 44h12' fill='none' stroke='url(%23g)' stroke-width='3.4' stroke-linecap='round'/%3E%3Ccircle cx='44' cy='49' r='4' fill='url(%23g)'/%3E%3C/svg%3E";
export const FAVICON_LINK = `<link rel="icon" type="image/svg+xml" href="${FAVICON}">`;

const BRAND_CSS = '<link rel="stylesheet" href="/legacy/kit/brand.css?v=1">';
/**
 * The same tab icon and logo on a page the old app drew: its own icon link (some old pages pointed at a file that no
 * longer exists) becomes Eschool's, and the logo styles (public/legacy/kit/brand.css) go last in <body>.
 */
export function brandHtml(html: string): string {
  let out = html.replace(/<link[^>]+rel=["'](?:shortcut )?icon["'][^>]*>/gi, "");
  out = out.includes("</head>") ? out.replace("</head>", `${FAVICON_LINK}\n</head>`) : FAVICON_LINK + out;
  const at = out.lastIndexOf("</body>");
  return at < 0 ? out + BRAND_CSS : out.slice(0, at) + BRAND_CSS + "\n" + out.slice(at);
}

/**
 * The Eschool logo as the old Eschool drew it: the graduation cap in blue, "E" in blue and "school" in light blue,
 * Poppins bold (styles: public/legacy/kit/brand.css). `px` is the size of the name. The same drawing as kit-src/brand.ts.
 */
export const LOGO_HTML = (px = 22) =>
  `<span class="es-logo" style="font-size: ${px}px"><svg class="es-cap" viewBox="0 0 640 512" aria-hidden="true"><path transform="translate(0 448) scale(1 -1)" fill="#4361ee" d="${CAP.d}"/></svg><span class="es-name">E<span>school</span></span></span>`;
export const CAP_D: string = CAP.d;
