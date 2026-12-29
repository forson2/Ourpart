import POL from "@/legacy/markup/policies.json";
import { FAVICON_LINK, LOGO_HTML } from "@/lib/brand";

/**
 * Privacy policy and Terms of service, drawn in the learner design (Web-Privacy-policy, Web-Terms). The words are
 * the old /policies page's, copied into legacy/markup/policies.json. Public: anyone can read them, signed in or not.
 */
type Item = [string, string];
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const heading = (t: string) => t.replace(/^(\d+)(?=\S)/, "$1. ");
function doc(id: string, title: string, items: Item[]) {
  let html = "", list = false;
  for (const [k, t] of items.slice(1)) {
    if (k === "li" && !list) { html += "<ul style=\"margin: 6px 0 12px 18px; list-style: disc\">"; list = true; }
    if (k !== "li" && list) { html += "</ul>"; list = false; }
    html += k === "h" ? `<h2 style="font-size: 16px; margin: 22px 0 6px">${esc(heading(t))}</h2>` : k === "li" ? `<li style="margin: 4px 0">${esc(t)}</li>` : `<p style="margin: 0 0 10px; line-height: 23px">${esc(t)}</p>`;
  }
  if (list) html += "</ul>";
  return `<section class="card" id="${id}" style="padding: 28px 32px; margin-bottom: 18px"><h1 style="font-size: 24px">${title}</h1><p class="mu" style="margin: 4px 0 8px">Last updated ${esc((POL as { updated: string }).updated)}.</p>${html}</section>`;
}
export function GET() {
  const p = POL as unknown as { privacy: Item[]; terms: Item[] };
  const body = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Privacy policy and terms | Eschool</title>
<link rel="preload" href="/legacy/kit/fonts/Figtree.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/legacy/kit/learner-web.css?v=10"><link rel="stylesheet" href="/legacy/kit/brand.css?v=1">${FAVICON_LINK}</head><body style="margin: 0">
<div class="bare"><header style="display: flex; align-items: center; justify-content: space-between; padding: 16px 28px; background: #fff; border-bottom: 1px solid #E8EBF2"><a href="/" aria-label="Eschool home" style="text-decoration: none">${LOGO_HTML(20)}</a>
<nav aria-label="Documents" style="display: flex; gap: 6px"><a class="ch" style="display: inline-flex; align-items: center; text-decoration: none" href="#privacy">Privacy policy</a><a class="ch" style="display: inline-flex; align-items: center; text-decoration: none" href="#terms">Terms</a><button class="ch" onclick="window.print()">Print</button></nav></header>
<main id="main" style="max-width: 860px; margin: 0 auto; padding: 28px 20px 40px; box-sizing: border-box">${doc("privacy", "Privacy policy", p.privacy)}${doc("terms", "Terms of service", p.terms)}<p class="mu">Questions? <a class="tx" href="/support">Ask the Eschool team</a>.</p></main></div></body></html>`;
  return new Response(body, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
