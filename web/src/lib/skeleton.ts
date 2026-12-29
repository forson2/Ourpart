/**
 * Skeleton screens: grey shapes in the layout a page is about to show, with a soft shimmer, in place of
 * "Loading…" text. Used by the server (the whole page before its script runs) and by every page drawn in the
 * browser (its own layout while its data loads). Screen readers hear one "Loading" from the role="status" wrapper.
 * The look (shimmer, sizes) is in /legacy/kit/motion.css.
 */
const line = (w: string, h = 12, extra = "") => `<i class="sk" style="width: ${w}; height: ${h}px${extra}"></i>`;
const lines = (n: number, widths = ["92%", "76%", "84%", "60%", "70%"]) => Array.from({ length: n }, (_, i) => line(widths[i % widths.length])).join("");
const card = (body: string, style = "") => `<div class="skc"${style ? ` style="${style}"` : ""}>${body}</div>`;
const row = () => `<div class="skr"><i class="sk sko"></i><span class="skg">${line("55%", 13)}${line("35%", 10)}</span><i class="sk" style="width: 54px; height: 26px; border-radius: 8px"></i></div>`;
const head = (sub = true) => `<div class="skh">${line("220px", 26, "; border-radius: 8px")}${sub ? line("340px", 12) : ""}</div>`;
const kpis = (n: number) => `<div class="skk" style="grid-template-columns: repeat(${n}, minmax(0, 1fr))">${Array.from({ length: n }, () => `<div>${line("50%", 22, "; border-radius: 7px")}${line("70%", 10)}</div>`).join("")}</div>`;
const listCard = (rows: number, title = true) => card(`${title ? line("38%", 16, "; margin-bottom: 14px") : ""}${Array.from({ length: rows }, row).join("")}`);

export type SkelKind = "dash" | "table" | "split" | "cards" | "chat" | "form" | "profile" | "list";

/** A whole layout of a kind, for a page's <main>. */
export function skeleton(kind: SkelKind = "split"): string {
  let body = "";
  switch (kind) {
    case "dash":
      body = `<div class="skh">${line("300px", 26, "; border-radius: 8px")}</div>${skPick()}
<div class="skg4">${Array.from({ length: 4 }, () => card(`<div class="skr" style="border: 0; padding: 0"><i class="sk" style="width: 42px; height: 42px; border-radius: 11px"></i><span class="skg">${line("60%", 11)}${line("40%", 20)}${line("70%", 10)}</span></div>`)).join("")}</div>
<div class="skg3">${Array.from({ length: 6 }, (_, i) => card(`${line("42%", 15, "; margin-bottom: 16px")}${i % 3 === 0 ? `<div class="skt">${Array.from({ length: 6 }, () => '<i class="sk" style="height: 64px; border-radius: 11px"></i>').join("")}</div>` : `${Array.from({ length: 3 }, row).join("")}`}`, "min-height: 240px")).join("")}</div>`;
      break;
    case "table":
      body = `${head()}<div class="skf">${line("40%", 38, "; border-radius: 10px")}${line("150px", 38, "; border-radius: 10px")}${line("150px", 38, "; border-radius: 10px")}</div>${listCard(7, false)}`;
      break;
    case "cards":
      body = `${head()}${kpis(4)}<div class="skg3">${Array.from({ length: 6 }, () => card(`<div class="skr" style="border: 0; padding: 0 0 12px"><i class="sk sko" style="width: 42px; height: 42px"></i><span class="skg">${line("60%", 14)}${line("40%", 10)}</span></div>${line("100%", 7, "; border-radius: 4px; margin: 6px 0 10px")}${lines(2)}`, "min-height: 170px")).join("")}</div>`;
      break;
    case "chat":
      body = `<div class="skchat">${card(`${line("45%", 22, "; margin-bottom: 14px; border-radius: 7px")}${line("100%", 38, "; border-radius: 10px; margin-bottom: 10px")}${Array.from({ length: 6 }, row).join("")}`)}<div class="skc skmsg">${["60%", "45%", "70%", "38%"].map((w, i) => `<i class="sk" style="width: ${w}; height: 40px; border-radius: 14px; align-self: ${i % 2 ? "flex-end" : "flex-start"}"></i>`).join("")}</div></div>`;
      break;
    case "form":
      body = `${head()}<div class="skform"><div class="skg">${Array.from({ length: 5 }, () => line("100%", 38, "; border-radius: 10px")).join("")}</div>${card(`${line("50%", 16, "; margin-bottom: 14px")}${Array.from({ length: 2 }, () => `<div class="skg2">${line("100%", 40, "; border-radius: 10px")}${line("100%", 40, "; border-radius: 10px")}</div>`).join("")}${line("120px", 38, "; border-radius: 10px; margin-top: 8px")}`)}</div>`;
      break;
    case "profile":
      body = `${card(`<div class="skr" style="border: 0; padding: 0"><i class="sk sko" style="width: 70px; height: 70px"></i><span class="skg">${line("40%", 22)}${line("30%", 12)}${line("50%", 12)}</span></div>`, "margin-bottom: 16px")}${kpis(5)}<div class="sks">${listCard(4)}${listCard(3)}</div>`;
      break;
    case "list":
      body = `${head()}${listCard(6)}`;
      break;
    default:
      body = `${head()}${kpis(5)}<div class="sks"><div class="skg">${listCard(5)}${listCard(3)}</div><div class="skg">${card(`${line("50%", 15, "; margin-bottom: 14px")}${lines(4)}`)}${card(`${line("40%", 15, "; margin-bottom: 14px")}${lines(3)}`)}</div></div>`;
  }
  return `<div class="skw" role="status" aria-busy="true" aria-label="Loading">${body}</div>`;
}

/** A few lines inside a card that is still filling in. */
export const skLines = (n = 3) => `<div class="skw" role="status" aria-busy="true" aria-label="Loading" style="padding: 4px 0">${Array.from({ length: n }, row).join("")}</div>`;

// ---------------------------------------------------------------- the learner dashboard, piece by piece
// The same shapes as the real cards (blue strip, four numbers, two rows of three cards, recent activity), so
// nothing jumps when the data arrives. The page fills each piece in place; the server draws all of them first.
const bone = (w: string, h: number, r = 6, extra = "") => `<i class="sk" style="width: ${w}; height: ${h}px; border-radius: ${r}px; margin: 0${extra}"></i>`;
const wrap = (body: string, style = "") => `<div class="skw" role="status" aria-busy="true" aria-label="Loading"${style ? ` style="${style}"` : ""}>${body}</div>`;
const lite = "; background-color: rgba(255,255,255,.22); background-image: linear-gradient(90deg,rgba(255,255,255,0) 0,rgba(255,255,255,.35) 50%,rgba(255,255,255,0) 100%)";

/** The blue "pick up where you left off" strip. */
export const skPick = () => `<section class="pick skpick" data-nodark style="background: #4361EE" aria-hidden="true"><i class="pt"></i><div class="p1" style="display: grid; gap: 7px">${bone("60%", 11, 5, lite)}${bone("85%", 18, 6, lite)}${bone("70%", 11, 5, lite)}</div><div class="p2" style="display: grid; gap: 9px">${bone("55%", 11, 5, lite)}${bone("100%", 6, 3, lite)}</div><div class="p3">${bone("150px", 38, 9, lite)}</div></section>`;

/** The four number cards. */
export const skStats = () => Array.from({ length: 4 }, () => `<section class="card st" aria-hidden="true">${bone("40px", 40, 10)}<div style="flex: 1; display: grid; gap: 8px">${bone("62%", 11)}${bone("40%", 20)}</div>${bone("44px", 24, 6)}</section>`).join("");

export type SkCard = "quick" | "courses" | "bars" | "goals" | "cal" | "rank" | "act";
/** The inside of one dashboard card while it loads. */
export function skCard(kind: SkCard): string {
  const title = (right = true) => `<div class="hb" style="margin-bottom: 14px">${bone("40%", 15)}${right ? bone("52px", 11) : ""}</div>`;
  let body = "";
  switch (kind) {
    case "quick":
      body = title(false) + `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px">${Array.from({ length: 6 }, () => bone("100%", 68, 11)).join("")}</div>`;
      break;
    case "courses":
      body = title() + Array.from({ length: 5 }, () => `<div style="display: flex; align-items: center; gap: 12px; padding: 7px 0">${bone("34px", 34, 9)}<span style="flex: 1; display: grid; gap: 8px"><span class="hb">${bone("44%", 12)}${bone("26%", 10)}</span>${bone("100%", 6, 3)}</span></div>`).join("");
      break;
    case "bars":
      body = title() + `<div class="hb" style="margin-bottom: 16px">${bone("70px", 22)}${bone("90px", 11)}</div><div style="display: flex; align-items: flex-end; gap: 10px; height: 150px">${[88, 82, 74, 68, 60].map((h) => `<i class="sk" style="flex: 1; height: ${h}%; border-radius: 7px 7px 3px 3px; margin: 0"></i>`).join("")}</div>`;
      break;
    case "goals":
      body = title() + Array.from({ length: 3 }, () => `<div style="display: grid; gap: 8px; padding: 10px 0">${`<span class="hb">${bone("55%", 12)}${bone("36px", 10)}</span>`}${bone("100%", 6, 3)}${bone("62%", 10)}</div>`).join("");
      break;
    case "cal":
      body = title() + `<div style="display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px 6px">${Array.from({ length: 35 }, () => '<i class="sk" style="height: 24px; border-radius: 7px; margin: 0"></i>').join("")}</div>`;
      break;
    case "rank":
      body = title() + `<div class="hb" style="margin-bottom: 10px">${bone("90px", 24)}${bone("80px", 11)}</div>${bone("100%", 6, 3, "; margin-bottom: 16px")}${Array.from({ length: 3 }, () => `<div class="hb" style="padding: 8px 0">${bone("55%", 12)}${bone("50px", 11)}</div>`).join("")}`;
      break;
    case "act":
      body = title() + `<div class="act3sk">${Array.from({ length: 6 }, () => `<div style="display: flex; align-items: center; gap: 11px">${bone("34px", 34, 9)}<span style="flex: 1; display: grid; gap: 7px">${bone("70%", 12)}${bone("45%", 10)}</span></div>`).join("")}</div>`;
      break;
  }
  return wrap(body);
}

/** The whole learner dashboard for the first paint. */
export const skLearnerDash = () => `<div class="hey">${bone("300px", 26, 8)}</div>${skPick()}<div class="g3 four">${skStats()}</div>
<div class="ldg">${(["quick", "courses", "bars", "goals", "cal", "rank"] as SkCard[]).map((k) => `<section class="card">${skCard(k)}</section>`).join("")}</div><section class="card ldact">${skCard("act")}</section>`;

/** The whole page frame (side menu, top bar, a dashboard) for the first paint, before the page's script runs. */
export function skeletonPage(page = ""): string {
  const menu = Array.from({ length: 11 }, (_, i) => `<i class="sk" style="width: ${[78, 62, 70, 58, 74, 66, 60, 72, 64, 56, 68][i]}%; height: 14px; margin: ${i === 3 || i === 7 ? "22px" : "14px"} 12px 0"></i>`).join("");
  return `<div class="skpage"><aside class="skside"><i class="sk" style="width: 120px; height: 26px; margin: 4px 12px 18px; border-radius: 8px"></i>${menu}</aside><div class="skbody"><div class="sktop"><i class="sk" style="width: min(420px, 50vw); height: 40px; border-radius: 10px"></i><span style="flex: 1"></span><i class="sk sko" style="width: 36px; height: 36px"></i><i class="sk" style="width: 130px; height: 36px; border-radius: 18px"></i></div><div class="skmain">${page === "dashboard" ? skLearnerDash() : skeleton("dash")}</div></div></div>`;
}
