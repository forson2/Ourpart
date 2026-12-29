// The dark theme of the new-design pages, as one rule for turning a light colour into its dark partner, so every
// page (learner, teacher, admin, parent) gets a dark look from the same colours it was drawn with:
//  - surfaces (true black): the page is pure black, white cards become near-black (#0F0F11) with quiet grey lines, light fills a little lighter
//    than the card they sit on (the order flips, as dark themes do), tints keep their hue;
//  - text: near-black becomes near-white, coloured text (links, red, green, amber) is lifted until it reads;
//  - lines: light borders become quiet dark lines;
//  - strong colours (the Eschool blue, a red button) stay as they are.
// Used twice: make-dark.mjs writes a dark copy of each stylesheet with it, and theme.ts remaps the colours written
// straight into a page's HTML (style="...") while the page is dark.

type HSL = [number, number, number];

function hexToRgb(hex: string): [number, number, number] | null {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length === 8) h = h.slice(0, 6);
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHsl(r: number, g: number, b: number): HSL {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h /= 6;
  return [h, s, l];
}
function hslToHex([h, s, l]: HSL): string {
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

export type Role = "bg" | "text" | "line";

/** The dark partner of one colour (#hex) used as a background, text or line. */
export function darkHex(hex: string, role: Role): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const [h, s, l] = rgbToHsl(...rgb);
  if (role === "bg") {
    if (l >= 0.995) return "#0F0F11";                       // white cards
    if (l >= 0.8) return hslToHex([h, Math.min(s, 0.55) * 0.5, Math.min(0.24, 0.075 + (1 - l) * 1.15)]); // light fills and tints
    if (l <= 0.25 && s < 0.45) return hslToHex([h, s * 0.4, 0.2]);  // dark chips and toasts stay dark, a step lighter than the page
    return hex;                                                // strong colours
  }
  if (role === "text") {
    if (l >= 0.85) return hex;                                 // white text on a strong colour
    if (l < 0.3) return hslToHex([h, Math.min(s, 0.25), 0.91]);  // ink
    if (s < 0.3) return hslToHex([h, s * 0.6, Math.max(0.62, 1 - l * 0.9)]); // ink and grey text
    return hslToHex([h, Math.min(1, s * 1.05), Math.max(l, 0.72)]);        // coloured text, lifted
  }
  // lines
  if (l >= 0.7) return hslToHex([h, Math.min(s, 0.4) * 0.25, 0.15 + (1 - l) * 0.3]);
  if (l <= 0.25 && s < 0.4) return hslToHex([h, s, 0.75]);
  return hex;
}

const PAGE_BG = /^#(F7F8FB|F7F8FC|F1F4FC|F4F6FB)$/i;
/** The page itself (behind the cards) is the darkest surface. */
export const pageBg = (hex: string) => (PAGE_BG.test(hex) ? "#000000" : null);

const HEX = /#[0-9a-fA-F]{3,8}\b|\bwhite\b|\bblack\b/g;
const named = (v: string) => (v === "white" ? "#FFFFFF" : v === "black" ? "#000000" : v);

/** Which role a CSS property's colour plays. */
export function roleOf(prop: string): Role | null {
  const p = prop.trim().toLowerCase();
  if (p === "color" || p === "fill" || p === "stroke" || p === "caret-color" || p === "-webkit-text-fill-color") return "text";
  if (p === "background" || p === "background-color" || p === "background-image") return "bg";
  if (p.startsWith("border") || p === "outline" || p === "outline-color" || p === "box-shadow" || p === "text-decoration-color") return "line";
  return null;
}

/** A whole CSS value with its colours turned dark ("1px solid #E6E9F0" → "1px solid #2A3148"); null if unchanged. */
export function darkValue(prop: string, value: string, isPage = false): string | null {
  const role = roleOf(prop);
  if (!role || !/#|white|black/i.test(value) || /url\(/i.test(value)) return null;
  // shadows keep their shadow colours (rgba) and only their solid rings change
  const out = value.replace(HEX, (m) => {
    const hex = named(m);
    if (role === "bg" && isPage) return pageBg(hex) ?? darkHex(hex, "bg");
    return darkHex(hex, role);
  });
  return out === value ? null : out;
}
