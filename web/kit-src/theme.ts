// Light or dark for the new-design pages. The choice is the same one the old pages and the app use: Settings >
// Appearance, saved on this device (localStorage "settings.themeMode.<email>": light, dark, or auto/system for "like
// my device") and with the account. kitPage's head script sets html[data-theme] before anything is drawn; this keeps
// it right afterwards (another tab, the device switching) and, while dark, turns the colours written straight into
// the page (style="...") dark too, with the same rule as the dark stylesheets (darkmap.ts).
import { api } from "./api";
import { darkValue, roleOf } from "./darkmap";

type Mode = "light" | "dark" | "auto";
const key = (email: string) => `settings.themeMode.${email}`;
const media = () => window.matchMedia?.("(prefers-color-scheme: dark)");
let EMAIL = "";

export function themeMode(): Mode {
  let v: string | null = null;
  try { v = localStorage.getItem(key(EMAIL)); } catch { /* private window */ }
  return v === "dark" ? "dark" : v === "auto" || v === "system" ? "auto" : "light";
}
const isDark = () => { const m = themeMode(); return m === "dark" || (m === "auto" && !!media()?.matches); };

/** Saves the choice here and with the account, and shows it straight away. */
export function setThemeMode(m: Mode | "system") {
  const v = m === "system" ? "auto" : m;
  try { localStorage.setItem(key(EMAIL), v); } catch { /* private window */ }
  void api.old("/api/settings", { method: "POST", body: { account: { appearance: { themeMode: v } } } }).catch(() => undefined);
  apply();
}

// ---------------------------------------------------------------- colours written in the page itself
const DONE = "data-dk";
function remap(el: Element) {
  if (el.closest("[data-nodark]")) return; // a blue strip, a preview: keeps its own colours inside too
  const st = (el as HTMLElement).style;
  if (!st || !st.length) return;
  const orig = el.getAttribute(DONE) === null ? el.getAttribute("style") ?? "" : null;
  let changed = false;
  for (let i = 0; i < st.length; i++) {
    const prop = st[i];
    if (!roleOf(prop)) continue;
    const raw = el.getAttribute("style") ?? "";
    // read the colour as written ("#EEF1FD"), not the browser's rgb() form
    const m = new RegExp(`(?:^|;)\\s*${prop.replace(/[-]/g, "\\-")}\\s*:\\s*([^;]+)`, "i").exec(raw);
    if (!m) continue;
    const d = darkValue(prop, m[1].replace(/!important/, "").trim(), (el as HTMLElement).tagName === "MAIN");
    if (d) { st.setProperty(prop, d, st.getPropertyPriority(prop)); changed = true; }
  }
  // shorthand writers (background: ... / border: ...) appear as longhands in style[], so check those by name too
  for (const prop of ["background", "border", "border-color", "border-left", "border-top", "box-shadow"]) {
    const raw = orig ?? "";
    const m = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, "i").exec(raw);
    if (!m) continue;
    const d = darkValue(prop, m[1].replace(/!important/, "").trim());
    if (d) { st.setProperty(prop, d); changed = true; }
  }
  if (orig !== null) el.setAttribute(DONE, changed ? orig : "");
}
function restore(el: Element) {
  const o = el.getAttribute(DONE);
  if (o === null) return;
  if (o) el.setAttribute("style", o);
  el.removeAttribute(DONE);
}
let obs: MutationObserver | null = null;
function watch(on: boolean) {
  if (on && !obs) {
    document.querySelectorAll("[style]").forEach(remap);
    obs = new MutationObserver((list) => {
      for (const r of list) {
        if (r.type === "attributes") { const el = r.target as Element; if (el.getAttribute(DONE) === null) remap(el); continue; }
        r.addedNodes.forEach((n) => {
          if (n.nodeType !== 1) return;
          const el = n as Element;
          if (el.hasAttribute("style")) remap(el);
          el.querySelectorAll("[style]").forEach(remap);
        });
      }
    });
    obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
  } else if (!on && obs) {
    obs.disconnect(); obs = null;
    document.querySelectorAll(`[${DONE}]`).forEach(restore);
  }
}

function apply() {
  const dark = isDark();
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  watch(dark);
}

/** Starts it for this page (email: the signed-in account's, for the saved choice). */
export function startTheme(email: string) {
  EMAIL = email || "";
  apply();
  media()?.addEventListener?.("change", apply);
  window.addEventListener("storage", (e) => { if (e.key === key(EMAIL)) apply(); });
  // a new device with nothing saved yet: use the choice saved with the account
  let saved: string | null = null;
  try { saved = localStorage.getItem(key(EMAIL)); } catch { /* private window */ }
  if (saved === null && !sessionStorage.getItem("esThemeAsked")) {
    sessionStorage.setItem("esThemeAsked", "1");
    api.old<{ account?: { appearance?: { themeMode?: string } } }>("/api/settings").then((d) => {
      const m = d?.account?.appearance?.themeMode;
      if (!m) return;
      try { localStorage.setItem(key(EMAIL), m); } catch { /* private window */ }
      apply();
    }).catch(() => undefined);
  }
}
