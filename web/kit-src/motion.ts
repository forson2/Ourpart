// The moving parts the pages share (the looks are in /legacy/kit/motion.css):
//  - when a page's real content first replaces its skeleton, it rises in (cards one after another, bars growing,
//    numbers counting up), once; later redraws after a tap stay still;
//  - celebrate(): a short confetti burst for a real win (a reward given, a goal set, a child linked).
// Nothing happens for people whose device asks for less motion.
const calm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Watches the page until its first real content is in, then plays the entrance once. */
export function startMotion(root: HTMLElement) {
  if (calm()) return;
  let done = false;
  const check = () => {
    if (done || root.querySelector(".skw")) return;
    const main = root.querySelector<HTMLElement>("main") ?? root;
    if (!main.children.length || main.textContent?.trim().length === 0) return;
    done = true;
    obs.disconnect();
    enter(main);
  };
  const obs = new MutationObserver(check);
  obs.observe(root, { childList: true, subtree: true });
  window.setTimeout(() => obs.disconnect(), 20000);
}

function enter(main: HTMLElement) {
  main.classList.add("mo-enter");
  countUp(main);
  window.setTimeout(() => main.classList.remove("mo-enter"), 1500);
}

/** Big numbers (1,284 · 26% · KES 2,600 · 147 of 200) count up from 0 to what they say. */
export function countUp(scope: ParentNode) {
  if (calm()) return;
  const els = scope.querySelectorAll<HTMLElement>(".kpi b, b.n, .n, .pnum b, .pks b");
  els.forEach((el) => {
    if (el.children.length) return;
    const text = el.textContent ?? "";
    const m = /^(\D{0,5}?)(\d{1,3}(?:,\d{3})*|\d+)(.*)$/.exec(text.trim());
    if (!m) return;
    const end = Number(m[2].replace(/,/g, ""));
    if (!Number.isFinite(end) || end < 2) return;
    const [pre, , post] = [m[1], m[2], m[3]];
    const t0 = performance.now(), ms = Math.min(900, 380 + end * 4);
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      const v = Math.round(end * (1 - Math.pow(1 - p, 3)));
      el.textContent = `${pre}${v.toLocaleString("en-GB")}${post}`;
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = text;
    };
    requestAnimationFrame(step);
  });
}

/** A short confetti burst from the top of the screen, for a real win. */
export function celebrate() {
  if (calm()) return;
  const box = document.createElement("div");
  box.className = "mo-confetti";
  box.setAttribute("aria-hidden", "true");
  const colors = ["#4361EE", "#F5B700", "#16A34A", "#E5484D", "#7C3AED", "#0EA5E9"];
  for (let i = 0; i < 46; i++) {
    const p = document.createElement("i");
    p.style.left = `${10 + Math.random() * 80}%`;
    p.style.background = colors[i % colors.length];
    p.style.setProperty("--x", `${Math.round((Math.random() - 0.5) * 260)}px`);
    p.style.setProperty("--r", `${Math.round(360 + Math.random() * 540)}deg`);
    p.style.setProperty("--d", `${(1.1 + Math.random() * 0.9).toFixed(2)}s`);
    p.style.setProperty("--w", `${(Math.random() * 0.25).toFixed(2)}s`);
    if (i % 3 === 0) { p.style.width = "7px"; p.style.height = "7px"; p.style.borderRadius = "50%"; }
    box.appendChild(p);
  }
  document.body.appendChild(box);
  window.setTimeout(() => box.remove(), 2600);
}
