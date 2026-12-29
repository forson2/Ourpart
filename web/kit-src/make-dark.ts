// Writes the dark copy of each new-design stylesheet (public/legacy/kit/dark-*.css): every rule that sets a colour
// is repeated under html[data-theme=dark] with the colour's dark partner (darkmap.ts). Run by build.mjs.
import fs from "node:fs";
import path from "node:path";
import { darkValue, roleOf } from "./darkmap";

const KIT = process.env.ES_KIT_DIR ?? path.resolve("../public/legacy/kit");
const FILES = ["learner-web.css", "teacher-web.css", "admin-web.css", "motion.css", "brand.css"];
const PAGE_SEL = /(^|[\s,>])(body|html|\.app|\.body|main|\.bare|\.skpage|\.skmain|\.skmsg)(?=[\s,{:.[#>]|$)/;

/** Splits a block of CSS into top-level items: [prelude, body] pairs. */
function items(css: string): [string, string][] {
  const out: [string, string][] = [];
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf("{", i);
    if (open < 0) break;
    const prelude = css.slice(i, open).trim();
    let depth = 1, j = open + 1;
    while (j < css.length && depth) { if (css[j] === "{") depth++; else if (css[j] === "}") depth--; j++; }
    out.push([prelude, css.slice(open + 1, j - 1)]);
    i = j;
  }
  return out;
}

function decls(body: string): [string, string][] {
  const out: [string, string][] = [];
  let depth = 0, cur = "";
  for (const ch of body) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === ";" && depth === 0) { out.push(cur as unknown as [string, string]); cur = ""; } else cur += ch;
  }
  if (cur.trim()) out.push(cur as unknown as [string, string]);
  return (out as unknown as string[]).map((d) => { const k = d.indexOf(":"); return [d.slice(0, k).trim(), d.slice(k + 1).trim()] as [string, string]; }).filter(([k, v]) => k && v);
}

const scope = (sel: string) => sel.split(/,(?![^(]*\))/).map((s) => {
  const t = s.trim();
  if (/^(html|:root)\b/.test(t)) return t.replace(/^(html|:root)/, "html[data-theme=dark]");
  if (/^body\b/.test(t)) return `html[data-theme=dark] ${t}`;
  return `html[data-theme=dark] ${t}`;
}).join(",");

function convert(css: string): string {
  let out = "";
  for (const [pre, body] of items(css)) {
    if (/^@(font-face|keyframes|-webkit-keyframes|view-transition|import|charset)/.test(pre)) continue;
    if (pre.startsWith("@media") || pre.startsWith("@supports")) {
      const inner = convert(body);
      if (inner) out += `${pre}{${inner}}`;
      continue;
    }
    if (pre.startsWith("@")) continue;
    const isPage = PAGE_SEL.test(pre);
    // every colour of a rule is repeated (changed or not), so a state rule (.x[aria-pressed=true]) still beats
    // the dark copy of its base rule, as it beat the base rule in light
    const all: string[] = [];
    let any = false;
    for (const [k, v] of decls(body)) {
      if (!roleOf(k) || !/#|white|black|rgb|transparent|currentColor/i.test(v)) continue;
      const imp = /!important\s*$/.test(v);
      const val = v.replace(/!important\s*$/, "").trim();
      const d = darkValue(k, val, isPage);
      if (d) any = true;
      all.push(`${k}:${d ?? val}${imp ? "!important" : ""}`);
    }
    if (any || all.length) out += `${scope(pre)}{${all.join(";")}}\n`;
  }
  return out;
}

for (const f of FILES) {
  const src = fs.readFileSync(path.join(KIT, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const dark = `/* made by kit-src/make-dark.ts from ${f}: do not edit */\nhtml[data-theme=dark]{color-scheme:dark}\n${convert(src)}`;
  fs.writeFileSync(path.join(KIT, `dark-${f}`), dark);
  console.log(`dark-${f}: ${dark.length} bytes`);
}
