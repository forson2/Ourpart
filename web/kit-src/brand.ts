// Eschool's logo, profile picture and badges drawn the way the old Eschool drew them, in one place, so every page and
// every account shows the same ones: the Font Awesome graduation cap with "E" in blue and "school" in light blue
// (Poppins, bold), the badge picture as the profile picture, medals for badges, and the crests for Legendary badges.
// Styles: public/legacy/kit/brand.css.
import CAP from "../src/lib/cap.json";
import { esc } from "./ui";

/** Font Awesome 6's graduation cap, exactly as the old pages showed it (fa-solid-900, U+F19D). */
export const CAP_PATH: string = CAP.d;
const cap = (color = "#4361ee") => `<svg class="es-cap" viewBox="0 0 640 512" aria-hidden="true"><path transform="translate(0 448) scale(1 -1)" fill="${color}" d="${CAP_PATH}"/></svg>`;

/** The Eschool logo. `px` is the size of the name; the cap is drawn to match. */
export const logo = (px = 22) => `<span class="es-logo" style="font-size: ${px}px">${cap()}<span class="es-name">E<span>school</span></span></span>`;

/** The header's round picture: the badge picture when there is one (as on the old pages), else the initials. */
export function meAvatar(name: string, url?: string | null, initials = "") {
  return url ? `<span class="av es-av"><img src="${esc(url)}" alt=""></span>` : `<span class="av">${esc(initials)}</span>`;
}

const TIERS = ["bronze", "silver", "gold", "platinum", "diamond"];
const word = (t: string | number | null | undefined) => (typeof t === "number" ? TIERS[t - 1] || "" : /^[a-z]+$/.test(String(t || "").toLowerCase()) ? String(t).toLowerCase() : "");
const fa = (i?: string) => (/^fa-[a-z0-9-]+$/.test(i || "") ? i! : "fa-star");

/** A badge as the old Achievements page drew it: a medal in its tier's colour with a ribbon, grey and locked until earned. */
export function medal(b: { icon?: string; tier?: string | number | null; tier_label?: string | null; unlocked: boolean; title?: string }, px = 64, ribbon = true) {
  const t = word(b.tier);
  return `<span class="es-medal${t ? ` tier-${t}` : ""}${b.unlocked ? "" : " locked"}" style="--px: ${px}px" aria-hidden="true"><span class="es-medal-wrap"><span class="es-medal-disc"><span class="es-medal-face"><i class="fas ${fa(b.icon)}"></i></span></span>${b.unlocked ? "" : `<span class="es-medal-lock"><i class="fas fa-lock"></i></span>`}</span>${ribbon && b.tier_label ? `<span class="es-medal-ribbon">${esc(b.tier_label)}</span>` : ""}</span>`;
}
/** A Legendary badge: its crest (the same picture as the profile picture), darkened with a gold lock until earned. */
export function crest(src: string, earned: boolean, px = 74) {
  return `<span class="es-crest${earned ? " on" : ""}" style="width: ${px}px; height: ${px}px" aria-hidden="true"><img src="${esc(src)}" alt="" loading="lazy">${earned ? "" : `<span class="es-crest-lock"><i class="fas fa-lock"></i></span>`}</span>`;
}
