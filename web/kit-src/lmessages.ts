// Messages and Friends from the learner design (Web-Messages, Web-Messages-empty, Web-Chat, Web-Chat-options,
// Web-Friends). The same chats as the app and the old page (/messages/... endpoints): only the two people in a chat
// can read it; blocks, "who can message me" and parental controls are checked on the server.
// Calls use the site's call engine (/eschool-calls.js, loaded on every page), so they ring wherever the other person is.
//   /messages              chats; ?u=<id> opens one; ?u=<id>&options=1 its options; ?group=1 starts a group call
//   /messages?tab=friends  friends, requests, people you may know
import type { ChatMessage, ChatUser, Conversation, Person } from "@/lib/messages";

import { api, type Shell } from "./api";
import { learnerFrame, setCount, toast } from "./lframe";
import { teacherFrame } from "./tframe";
import { adminFrame } from "./aframe";
import { parentFrame } from "./pframe";
import { IC, avatar, back, card, errMsg, failPage, head, onAct, plural } from "./licons";
import { renderReportPerson } from "./lextra";
import { esc } from "./ui";

// the same helpers as mobile/src/lib/messages.ts (that file also loads phone-only modules, so not imported here)
const REPORT_REASONS = ["Unkind or bullying", "Made me feel unsafe or uncomfortable", "Asked for personal details, photos or to meet", "Spam or someone I don\u2019t know", "Something else"];
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
function dayLabel(iso: string, now = new Date()) {
  const d = new Date(iso); const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}
function shortTime(iso: string | null, now = new Date()) {
  if (!iso) return "";
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : iso.replace(" ", "T") + "Z");
  const s = (now.getTime() - d.getTime()) / 1000;
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase();
  if (s < 6 * 86400) return dayLabel(d.toISOString(), now) === "Yesterday" ? "Yesterday" : d.toLocaleDateString("en-GB", { weekday: "long" });
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

type Calls = { start: (p: { id: number; name: string; avatar_url?: string | null }, kind: "audio" | "video") => void; startGroup: (p: { id: number; name: string; avatar_url?: string | null }[], kind: "audio" | "video", title: string) => void; supported: () => boolean; maxGroup: number };
const calls = () => (window as unknown as { EschoolCalls?: Calls }).EschoolCalls;
const roleWord = (r?: string) => ({ teacher: "Teacher", parent: "Parent", admin: "Eschool team", student: "Learner", learner: "Learner" } as Record<string, string>)[r || ""] || "";

type Conv = Conversation & { role?: string; blocked?: boolean; muted?: boolean; online?: boolean };
/** The teacher website shows the same chats at /teacher-messages, in the teacher frame, with quick replies. */
export const MR = { teacher: false, base: "/messages", parent: false };
const QR_KEY = "esQuickReplies";
export const QR_DEFAULT = ["Thank you, I’ve received it. I’ll get back to you today.", "Great work! Keep it up.", "Could you send me a photo of your working so I can see where it went wrong?"];
const quick = (): string[] => { try { const v = JSON.parse(localStorage.getItem(QR_KEY) || "null"); return Array.isArray(v) ? v : QR_DEFAULT; } catch { return QR_DEFAULT; } };

const M = {
  me: 0, convs: [] as Conv[], q: "", found: [] as Person[], open: 0, user: null as ChatUser | null,
  msgs: [] as ChatMessage[], draft: "", timer: 0, ctimer: 0, sending: false,
  /** files chosen but not sent yet (the tray above the message box) */
  tray: [] as { id: number; file: File; url: string }[],
  /** files on their way: progress 0..1, or failed */
  up: {} as Record<number, { file: File; p: number; failed?: boolean; xhr?: XMLHttpRequest }>,
  rec: null as null | { r: MediaRecorder; chunks: Blob[]; t0: number; tick: number; stream: MediaStream },
};
const FILE_ACCEPT = "image/*,audio/*,video/mp4,video/quicktime,video/3gpp,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.odt,.mp3,.m4a,.aac,.ogg,.opus,.wav,.webm";
const OK_EXT = /\.(pdf|docx?|xlsx?|pptx?|txt|csv|odt|png|jpe?g|gif|webp|mp3|m4a|aac|ogg|oga|opus|wav|weba|webm|mp4|mov|3gp|m4v)$/i;
const KIND_LOOK: Record<string, [string, string]> = { pdf: ["PDF", "#C42B2B"], doc: ["DOC", "#2B5BC4"], docx: ["DOC", "#2B5BC4"], odt: ["DOC", "#2B5BC4"], xls: ["XLS", "#16794A"], xlsx: ["XLS", "#16794A"], csv: ["CSV", "#16794A"], ppt: ["PPT", "#C2560C"], pptx: ["PPT", "#C2560C"], txt: ["TXT", "#5A6278"] };
const extOf = (n: string) => (n.includes(".") ? n.split(".").pop()!.toLowerCase() : "");
const sizeText = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const inlineUrl = (u: string) => `${u}${u.includes("?") ? "&" : "?"}inline=1`;

function convRow(c: Conv) {
  return `<button type="button" class="mc" aria-pressed="${c.id === M.open}" data-a="open" data-v="${c.id}">${avatar(c.name, c.avatar_url)}<span class="gr" style="min-width: 0"><span class="hb"><b>${esc(c.name)}</b><span class="mu">${esc(shortTime(c.lastTimestamp))}</span></span><span class="mu bl" style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(c.lastMessage || "No messages yet")}</span></span>${c.unread ? `<em class="un" aria-label="${c.unread} unread">${c.unread}</em>` : ""}</button>`;
}
function listHtml() {
  const q = M.q.trim().toLowerCase();
  const list = M.convs.filter((c) => !q || c.name.toLowerCase().includes(q));
  const known = new Set(M.convs.map((c) => c.id));
  const extra = M.found.filter((p) => !known.has(p.id));
  return `${list.map(convRow).join("")}${extra.length ? `<p class="mu" style="padding: 10px 8px 4px">Start a new chat</p>${extra.map((p) => `<button type="button" class="mc" data-a="open" data-v="${p.id}">${avatar(p.name, p.avatar_url)}<span class="gr"><b>${esc(p.name)}</b><span class="mu bl">${esc(roleWord(p.role))}</span></span></button>`).join("")}` : ""}${!list.length && !extra.length ? `<p class="mu" style="padding: 12px 8px">${q ? (q.length < 2 ? "Keep typing to find someone." : "No one with that name.") : "No chats yet."}</p>` : ""}`;
}
function fileHtml(m: ChatMessage, mine: boolean) {
  const f = m.file!;
  const mime = f.mime || "";
  const sub = mine ? "color: rgba(255,255,255,.8)" : "";
  if (mime.startsWith("image/")) return `<button type="button" class="mimg" data-a="view" data-v="${m.id}" aria-label="Open the photo ${esc(f.name)}"><img src="${esc(inlineUrl(f.url))}" alt="${esc(f.name)}" loading="lazy"></button>`;
  if (mime.startsWith("video/")) return `<video class="mvid" controls preload="metadata" src="${esc(inlineUrl(f.url))}" aria-label="Video ${esc(f.name)}"></video><span class="mfs" style="${sub}">${esc(f.size_text)} · <a href="${esc(f.url)}" download="${esc(f.name)}" style="color: inherit">Download</a></span>`;
  if (mime.startsWith("audio/")) {
    const voice = /^voice-note/i.test(f.name);
    return `<span class="maud">${IC(voice ? "mic" : "music", 18)}<span><b class="bl" style="font-size: 13px">${voice ? "Voice note" : esc(f.name)}</b><audio controls preload="metadata" src="${esc(inlineUrl(f.url))}"></audio></span></span>`;
  }
  const [label, color] = KIND_LOOK[f.ext] ?? [(f.ext || "FILE").slice(0, 4).toUpperCase(), "#5A6278"];
  const canView = mime === "application/pdf" || mime.startsWith("text/plain");
  return `<span class="mdoc"><i style="background: ${mine ? "rgba(255,255,255,.22)" : color}">${esc(label)}</i><span style="min-width: 0"><b class="bl">${esc(f.name)}</b><span class="mfs" style="${sub}">${esc(f.size_text || "")}</span></span>
<span class="mdoca">${canView ? `<a href="${esc(inlineUrl(f.url))}" target="_blank" rel="noopener" aria-label="Open ${esc(f.name)}" title="Open">${IC("eye", 16)}</a>` : ""}<a href="${esc(f.url)}" download="${esc(f.name)}" aria-label="Download ${esc(f.name)}" title="Download">${IC("download", 16)}</a></span></span>`;
}
/** A file on its way: its name, a bar that fills as it uploads, or "Not sent" with Try again. */
function uploadHtml(id: number) {
  const u = M.up[id];
  const img = u.file.type.startsWith("image/");
  return `<div class="bb me2"><p class="mup" style="background: #4361EE; color: #FFFFFF; border-color: #4361EE; border-radius: 14px 4px 14px 14px">${img ? `<img src="${esc(URL.createObjectURL(u.file))}" alt="" style="opacity: .6">` : ""}<span class="mupn">${esc(u.file.name)} · ${esc(sizeText(u.file.size))}</span><span class="mupb" role="progressbar" aria-label="Sending ${esc(u.file.name)}" aria-valuenow="${Math.round(u.p * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width: ${Math.round(u.p * 100)}%"></i></span></p><span class="mu">${u.failed ? `Not sent · <button type="button" class="tx" data-a="upRetry" data-v="${id}">Try again</button> · <button type="button" class="tx" data-a="upDrop" data-v="${id}">Remove</button>` : `Sending… ${Math.round(u.p * 100)}% · <button type="button" class="tx" data-a="upStop" data-v="${id}">Stop</button>`}</span></div>`;
}
function bubbles() {
  let day = "";
  return M.msgs.map((m) => {
    const mine = m.sender_id === M.me;
    const d = dayLabel(m.timestamp);
    const div = d !== day ? `<p class="mu" style="text-align: center; font-size: 12px; margin: 6px 0">${(day = d)}</p>` : "";
    if (m.kind === "call") return `${div}<p class="mu" style="text-align: center; font-size: 13px">${IC(/video/i.test(m.text) ? "video" : "phone", 13).replace("display: block", "display: inline-block; vertical-align: -2px")} ${esc(m.text.replace(/^\s*(📞|📹|🎥)\s*/u, ""))}, ${clock(m.timestamp)}</p>`;
    const body = m.kind === "file" && m.file ? fileHtml(m, mine) : esc(m.text).replace(/\n/g, "<br>");
    const st = m.failed ? " Not sent" : m.pending ? " Sending…" : mine && m.read ? " Read" : "";
    const media = m.kind === "file" && m.file && /^(image|video)\//.test(m.file.mime || "");
    return `${div}<div class="bb${mine ? " me2" : ""}"><p class="${media ? "mmed" : ""}"${mine ? ' style="background: #4361EE; color: #FFFFFF; border-color: #4361EE; border-radius: 14px 4px 14px 14px"' : ""}>${body}</p><span class="mu">${clock(m.timestamp)}${st}</span></div>`;
  }).join("") + Object.keys(M.up).map((k) => uploadHtml(Number(k))).join("");
}
function chatHtml() {
  if (!M.open) {
    return M.convs.length ? `<div style="margin: auto; text-align: center; padding: 40px" class="mu">${IC("chat", 28).replace("display: block", "display: block; margin: 0 auto 10px")}${MR.teacher ? "Pick a chat, or search for a learner, parent or teacher." : MR.parent ? "Pick a chat, or search for your child or a teacher." : "Pick a chat, or search for a friend, teacher or family member."}</div>`
      : `<div style="margin: auto; text-align: center; padding: 40px; max-width: 360px">${IC("chat", 30).replace("display: block", "display: block; margin: 0 auto 12px; color: #4361EE")}<b class="bl" style="font-size: 16px">No messages yet</b>${MR.teacher ? `<p class="mu" style="margin: 6px 0 14px">Families and learners you teach can write to you here. You can also start a chat with a learner or parent.</p><a class="bt" href="/teacher-parent?tab=learners">My learners</a>` : MR.parent ? `<p class="mu" style="margin: 6px 0 14px">You can always message your child. Their teachers can write to you here too.</p><a class="bt" href="/parent-children">My children</a>` : `<p class="mu" style="margin: 6px 0 14px">Chat with friends, your teachers and your family. Add friends first, then say hello.</p><a class="bt" href="${MR.base}?tab=friends">Find friends</a>`}</div>`;
  }
  const u = M.user;
  const c = M.convs.find((x) => x.id === M.open);
  const name = u?.user.name || c?.name || "";
  const can = u ? u.can_message && !u.blocked : true;
  const why = u?.blocked ? "You blocked this person. Unblock them in the chat options to write again." : u && !u.can_message ? u.reason || "You can't message this person." : "";
  return `<div class="mh">${avatar(name, u?.user.avatar_url ?? c?.avatar_url)}<span class="gr"><b>${esc(name)}</b><span class="mu bl">${esc(roleWord(u?.user.role || c?.role))}</span></span>
<button type="button" class="ib" aria-label="Voice call" data-a="call" data-v="audio"${can ? "" : " disabled"}>${IC("phone")}</button><button type="button" class="ib" aria-label="Video call" data-a="call" data-v="video"${can ? "" : " disabled"}>${IC("video")}</button><a class="ib" href="${MR.base}?u=${M.open}&options=1" aria-label="Chat options">${IC("dots")}</a></div>
<div class="mb2" id="msBody" aria-live="polite"><p class="mu" style="text-align: center; margin: auto auto 10px">Only the two of you can read this chat, and Eschool staff if it is reported.</p>${bubbles()}</div>
${why ? `<p class="mu" role="status" style="padding: 12px 18px; background: #FFFFFF; border-top: 1px solid #E8EBF2">${IC("lock", 14).replace("display: block", "display: inline-block; vertical-align: -2px")} ${esc(why)}</p>` : `${MR.teacher ? `<div class="chs" style="padding: 10px 18px 0; background: #FFFFFF; border-top: 1px solid #E8EBF2" aria-label="Quick replies">${quick().slice(0, 3).map((t, i) => `<button type="button" class="ch" data-a="qr" data-v="${i}" title="${esc(t)}" style="max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">${esc(t)}</button>`).join("")}<a class="tx" href="${MR.base}?replies=1" style="align-self: center">More</a></div>` : ""}<div id="msTray">${trayHtml()}</div><form class="mf" id="msForm"><button type="button" class="ib" aria-label="Attach photos or files" title="Photos and files (or drop them here, or paste a picture)" data-a="attach">${IC("clip")}</button><input type="file" id="msFile" hidden multiple accept="${FILE_ACCEPT}"><input class="tin" id="msInput" style="margin: 0; flex: 1" aria-label="Message" placeholder="${M.tray.length ? "Add a message (optional)" : "Type a message"}" maxlength="2000" autocomplete="off" value="${esc(M.draft)}">${canRecord() ? `<button type="button" class="ib" aria-label="Record a voice note" title="Record a voice note" data-a="rec">${IC("mic")}</button>` : ""}<button class="bt"${M.sending ? " disabled" : ""}>${IC("send", 16)}${M.tray.length ? `Send ${M.tray.length > 1 ? M.tray.length : ""}` : "Send"}</button></form>`}<div class="mdrop" id="msDrop" hidden>${IC("clip", 28)}<b>Drop to add to the message</b></div>`;
}
function paint(main: HTMLElement, all = true) {
  if (all) {
    main.innerHTML = `<section class="ml" aria-label="Chats"><div class="hb" style="margin-bottom: 12px"><h1>Messages</h1><a class="tx" href="${MR.base}?group=1">Group call</a></div><label class="fld" style="flex: none">${IC("search", 16)}<input type="search" id="msQ" aria-label="Search chats" placeholder="${MR.teacher ? "Learners, parents, teachers" : MR.parent ? "Your children and their teachers" : "Search friends, teachers, family"}" value="${esc(M.q)}" autocomplete="off"></label><div class="mlist" id="msList">${listHtml()}</div></section><section class="mr" aria-label="Chat" id="msChat">${chatHtml()}</section>`;
  } else {
    const l = document.getElementById("msList"); if (l) l.innerHTML = listHtml();
  }
  const b = document.getElementById("msBody"); if (b) toEnd(b);
}
/** Keeps the chat at its newest message while pictures and videos above it finish loading (they push it up). */
let stuck = true;
function toEnd(b: HTMLElement) {
  stuck = true;
  b.scrollTop = b.scrollHeight;
  if (b.dataset.stick) return;
  b.dataset.stick = "1";
  // only the person's own scrolling unsticks it (growing content fires scroll events too)
  const check = () => requestAnimationFrame(() => { stuck = b.scrollHeight - b.scrollTop - b.clientHeight < 80; });
  for (const ev of ["wheel", "touchmove", "keydown", "pointerup"]) b.addEventListener(ev, check, { passive: true });
  b.addEventListener("load", () => { if (stuck) b.scrollTop = b.scrollHeight; }, true);
  b.addEventListener("loadedmetadata", () => { if (stuck) b.scrollTop = b.scrollHeight; }, true);
}
function paintBody() {
  const b = document.getElementById("msBody");
  if (!b) return;
  const atEnd = b.scrollHeight - b.scrollTop - b.clientHeight < 80;
  b.innerHTML = `<p class="mu" style="text-align: center; margin: auto auto 10px">Only the two of you can read this chat, and Eschool staff if it is reported.</p>${bubbles()}`;
  if (atEnd) toEnd(b);
}
async function loadConvs() {
  const c = await api.old<Conv[]>("/messages/conversations");
  M.convs = Array.isArray(c) ? c : [];
  setCount("msgs", M.convs.reduce((t, x) => t + (x.unread || 0), 0));
}
async function openChat(main: HTMLElement, id: number) {
  M.open = id; M.msgs = []; M.user = null; M.draft = "";
  history.replaceState(null, "", `${MR.base}?u=${id}`);
  paint(main);
  try {
    const [u, t] = await Promise.all([api.old<ChatUser>(`/messages/user/${id}`), api.old<ChatMessage[]>(`/messages/conversation/${id}?limit=200`)]);
    if (M.open !== id) return;
    // a message sent while the chat was still loading stays on screen
    const sent = M.msgs.filter((m) => m.pending || m.failed || m.id > 0);
    M.user = u; M.msgs = Array.isArray(t) ? t : [];
    for (const m of sent) if (!M.msgs.some((x) => x.id === m.id)) M.msgs.push(m);
    const draft = (document.getElementById("msInput") as HTMLInputElement | null)?.value || "";
    if (draft) M.draft = draft;
    const c = M.convs.find((x) => x.id === id); if (c) c.unread = 0;
    setCount("msgs", M.convs.reduce((s, x) => s + (x.unread || 0), 0));
    document.getElementById("msChat")!.innerHTML = chatHtml(); paint(main, false);
    const b = document.getElementById("msBody"); if (b) toEnd(b);
    document.getElementById("msInput")?.focus();
  } catch (e) {
    document.getElementById("msChat")!.innerHTML = `<p role="alert" class="err" style="margin: auto; padding: 20px">${esc(errMsg(e, "Couldn't open this chat."))}</p>`;
  }
}
async function poll() {
  if (!M.open || document.hidden) return;
  const last = M.msgs.filter((m) => !m.pending && !m.failed).reduce((a, m) => Math.max(a, m.id), 0);
  try {
    const t = await api.old<ChatMessage[]>(`/messages/conversation/${M.open}${last ? `?after=${last}` : "?limit=200"}`);
    const add = (Array.isArray(t) ? t : []).filter((m) => !M.msgs.some((x) => x.id === m.id));
    if (add.length) { M.msgs.push(...add); paintBody(); }
  } catch { /* try again next time */ }
}
async function sendText(main: HTMLElement) {
  const input = document.getElementById("msInput") as HTMLInputElement | null;
  const text = (input?.value || "").trim();
  if (!text || M.sending) return;
  const temp: ChatMessage = { id: -Date.now(), sender_id: M.me, receiver_id: M.open, text, timestamp: new Date().toISOString(), read: false, is_broadcast: false, kind: "text", pending: true };
  M.msgs.push(temp); M.draft = ""; if (input) input.value = ""; paintBody();
  try {
    const r = await api.old<{ success: boolean; message?: ChatMessage }>("/messages/send", { method: "POST", body: { receiver_id: M.open, text } });
    const i = M.msgs.indexOf(temp);
    if (r.message) M.msgs[i] = r.message; else temp.pending = false;
    await loadConvs(); paint(main, false);
  } catch (e) { temp.pending = false; temp.failed = true; toast(errMsg(e, "Not sent. Check your connection.")); }
  paintBody();
}
function trayHtml() {
  if (M.rec) {
    const sec = Math.floor((Date.now() - M.rec.t0) / 1000);
    return `<div class="mtray mrec" role="status"><i class="mrdot"></i><b>Recording ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}</b><span class="mu">Up to 5 minutes</span><span style="flex: 1"></span><button type="button" class="tx" data-a="recNo">Cancel</button><button type="button" class="bt" data-a="recGo">${IC("send", 14)}Send voice note</button></div>`;
  }
  if (!M.tray.length) return "";
  return `<div class="mtray" role="region" aria-label="Files to send">${M.tray.map((t) => {
    const img = t.file.type.startsWith("image/");
    const [label, color] = KIND_LOOK[extOf(t.file.name)] ?? [(extOf(t.file.name) || "FILE").slice(0, 4).toUpperCase(), t.file.type.startsWith("audio/") ? "#7C3AED" : t.file.type.startsWith("video/") ? "#0F766E" : "#5A6278"];
    return `<span class="mtf">${img ? `<img src="${esc(t.url)}" alt="">` : `<i style="background: ${color}">${esc(label)}</i>`}<span class="mtn"><b class="bl">${esc(t.file.name)}</b><span class="mu">${esc(sizeText(t.file.size))}</span></span><button type="button" class="ib" aria-label="Remove ${esc(t.file.name)}" data-a="trayDel" data-v="${t.id}">${IC("x", 14)}</button></span>`;
  }).join("")}<button type="button" class="tx" data-a="trayClear">Clear</button></div>`;
}
function paintTray() {
  const t = document.getElementById("msTray"); if (t) t.innerHTML = trayHtml();
  const btn = document.querySelector<HTMLButtonElement>("#msForm .bt");
  if (btn) btn.innerHTML = `${IC("send", 16)}${M.tray.length ? `Send ${M.tray.length > 1 ? M.tray.length : ""}` : "Send"}`;
  const input = document.getElementById("msInput") as HTMLInputElement | null;
  if (input) input.placeholder = M.tray.length ? "Add a message (optional)" : "Type a message";
}
/** Adds files to the tray (from the paperclip, a drop or a paste), checking type and size first. */
function addFiles(list: FileList | File[]) {
  for (const f of Array.from(list)) {
    if (!OK_EXT.test(f.name) && !/^image\//.test(f.type)) { toast(`${f.name} can't be sent. Send pictures, documents, sound or video.`); continue; }
    const max = f.type.startsWith("video/") ? 25 : 10;
    if (f.size > max * 1024 * 1024) { toast(`${f.name} is bigger than ${max} MB.`); continue; }
    if (M.tray.length >= 10) { toast("Up to 10 files at a time."); break; }
    // a pasted picture has no real name
    const file = f.name && f.name !== "image.png" ? f : new File([f], `photo-${Date.now()}.${(f.type.split("/")[1] || "png").replace("jpeg", "jpg")}`, { type: f.type });
    M.tray.push({ id: Date.now() + Math.random(), file, url: file.type.startsWith("image/") ? URL.createObjectURL(file) : "" });
  }
  paintTray();
  document.getElementById("msInput")?.focus();
}
/** Uploads one file with a progress bar in the chat; it stays with "Try again" if it fails. */
function upload(id: number) {
  const u = M.up[id];
  if (!u) return Promise.resolve();
  u.failed = false; u.p = 0;
  return new Promise<void>((done) => {
    const form = new FormData(); form.append("receiver_id", String(M.open)); form.append("file", u.file, u.file.name);
    const xhr = new XMLHttpRequest(); u.xhr = xhr;
    xhr.open("POST", "/messages/send-file");
    xhr.withCredentials = true;
    xhr.setRequestHeader("X-Requested-With", "XMLHttpRequest");
    let last = 0;
    xhr.upload.onprogress = (e) => { if (!e.lengthComputable) return; u.p = e.loaded / e.total; if (Date.now() - last > 120) { last = Date.now(); paintBody(); } };
    xhr.onload = () => {
      let d: { success?: boolean; message?: ChatMessage | string } = {};
      try { d = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
      if (xhr.status >= 200 && xhr.status < 300 && d.success) {
        delete M.up[id];
        if (d.message && typeof d.message !== "string" && !M.msgs.some((x) => x.id === (d.message as ChatMessage).id)) M.msgs.push(d.message);
      } else { u.failed = true; toast(typeof d.message === "string" ? d.message : `${u.file.name} could not be sent.`); }
      paintBody(); done();
    };
    xhr.onerror = () => { u.failed = true; toast(`${u.file.name} could not be sent. Check your connection.`); paintBody(); done(); };
    xhr.onabort = () => { delete M.up[id]; paintBody(); done(); };
    xhr.send(form);
    paintBody();
    const b = document.getElementById("msBody"); if (b) toEnd(b);
  });
}
async function sendTray(main: HTMLElement) {
  const items = M.tray.splice(0);
  paintTray();
  for (const t of items) M.up[t.id] = { file: t.file, p: 0 };
  paintBody();
  for (const t of items) await upload(t.id);
  try { await loadConvs(); paint(main, false); } catch { /* next time */ }
}

// ---------------------------------------------------------------- voice notes
const canRecord = () => typeof window !== "undefined" && "MediaRecorder" in window && !!navigator.mediaDevices?.getUserMedia;
async function startRec() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported?.(t)) || "";
    const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const rec = { r, chunks: [] as Blob[], t0: Date.now(), tick: 0, stream };
    r.ondataavailable = (e) => { if (e.data.size) rec.chunks.push(e.data); };
    r.start(250);
    rec.tick = window.setInterval(() => { paintTray(); if (Date.now() - rec.t0 > 5 * 60 * 1000) void stopRec(true); }, 500);
    M.rec = rec; paintTray();
  } catch { toast("Eschool needs your microphone to record. Allow it in the browser and try again."); }
}
async function stopRec(send: boolean) {
  const rec = M.rec; if (!rec) return;
  M.rec = null; clearInterval(rec.tick);
  await new Promise<void>((res) => { rec.r.onstop = () => res(); try { rec.r.stop(); } catch { res(); } });
  rec.stream.getTracks().forEach((t) => t.stop());
  paintTray();
  if (!send) return;
  if (Date.now() - rec.t0 < 800) { toast("Hold on a little longer to record."); return; }
  const type = rec.r.mimeType || "audio/webm";
  const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
  const file = new File(rec.chunks, `voice-note-${Date.now()}.${ext}`, { type: type.split(";")[0] });
  const id = Date.now();
  M.up[id] = { file, p: 0 };
  await upload(id);
  try { await loadConvs(); } catch { /* next time */ }
}

// ---------------------------------------------------------------- a photo, big (a lightbox)
function viewPhoto(id: number) {
  const pics = M.msgs.filter((m) => m.kind === "file" && m.file && (m.file.mime || "").startsWith("image/"));
  let i = Math.max(0, pics.findIndex((m) => m.id === id));
  const box = document.createElement("div");
  box.className = "mlight"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Photo");
  const draw = () => {
    const m = pics[i], f = m.file!;
    box.innerHTML = `<div class="mlt"><span><b>${esc(f.name)}</b><span>${esc(f.size_text)} · ${esc(dayLabel(m.timestamp))}, ${esc(clock(m.timestamp))}</span></span><a class="ib" href="${esc(f.url)}" download="${esc(f.name)}" aria-label="Download">${IC("download", 18)}</a><button type="button" class="ib" data-x="close" aria-label="Close">${IC("x", 18)}</button></div>
<img src="${esc(inlineUrl(f.url))}" alt="${esc(f.name)}">${pics.length > 1 ? `<button type="button" class="ib mlp" data-x="prev" aria-label="Previous photo"${i === 0 ? " disabled" : ""}>${IC("chevLeft", 22)}</button><button type="button" class="ib mln" data-x="next" aria-label="Next photo"${i === pics.length - 1 ? " disabled" : ""}>${IC("chevRight", 22)}</button>` : ""}`;
  };
  const close = () => { box.remove(); document.removeEventListener("keydown", key); };
  const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); if (e.key === "ArrowLeft" && i > 0) { i--; draw(); } if (e.key === "ArrowRight" && i < pics.length - 1) { i++; draw(); } };
  box.addEventListener("click", (e) => {
    const x = (e.target as HTMLElement).closest<HTMLElement>("[data-x]")?.dataset.x;
    if (x === "close" || e.target === box) close();
    if (x === "prev" && i > 0) { i--; draw(); }
    if (x === "next" && i < pics.length - 1) { i++; draw(); }
  });
  document.addEventListener("keydown", key);
  draw(); document.body.appendChild(box);
  box.querySelector<HTMLElement>('[data-x="close"]')?.focus();
}

// ---------------------------------------------------------------- chat options (Web-Chat-options)
async function optionsPage(main: HTMLElement, id: number) {
  let u: ChatUser;
  try { u = await api.old<ChatUser>(`/messages/user/${id}`); } catch (e) { failPage(main, "Chat options", e); return; }
  const first = u.user.name.split(" ")[0];
  const S = { tap: "", reason: "", reportOpen: false };
  const draw = () => {
    const rows: [string, string, string, string, string, string][] = [
      ["ban", u.blocked ? `Unblock ${first}` : `Block ${first}`, u.blocked ? "They can message and call you again." : "They can't message or call you. You can undo it any time.", "block", u.blocked ? "Unblock" : S.tap === "block" ? "Tap again to block" : "Block", u.blocked ? "pill" : "pill rd"],
      ["flag", `Report ${first}`, "They won't be told who reported them.", "reportGo", "Report", "pill rd"],
    ];
    main.innerHTML = `${back(`${MR.base}?u=${id}`, "Messages")}${head(`Chat with ${esc(first)}`, "Choose what happens in this chat.")}
<div class="gm"><div class="st1">${card("tc", "This chat", `<ul class="rl"><li><span class="gr"><b>Notifications</b><span class="mu bl">Tell me when ${esc(first)} writes</span></span><button type="button" role="switch" class="togl" aria-label="Notifications" aria-checked="${!u.muted}" data-a="mute"></button></li></ul>`)}
${card("sw", "If something is wrong", `<ul class="rl">${rows.map(([ic, b, s, a, t, c]) => `<li><i class="tile" style="width: 36px; height: 36px; background: #F1F3F8; color: #5A6278">${IC(ic, 17)}</i><span class="gr"><b>${b}</b><span class="mu bl">${s}</span></span><button type="button" class="${c}" data-a="${a}">${t}</button></li>`).join("")}</ul>
${S.reportOpen ? `<form id="rpF" style="margin-top: 12px"><p class="lab" style="margin-bottom: 8px">What happened?</p><div class="chs">${REPORT_REASONS.map((r) => `<button type="button" class="ch" aria-pressed="${S.reason === r}" data-a="reason" data-v="${esc(r)}">${esc(r)}</button>`).join("")}</div><label style="display: flex; gap: 8px; align-items: center; margin-top: 12px"><input type="checkbox" id="rpBlock" checked> Also block ${esc(first)}</label><div class="act2"><button class="bt"${S.reason ? "" : " disabled"}>Send report</button></div></form>` : ""}`)}</div>
<aside class="st1"><section class="card" style="text-align: center">${avatar(u.user.name, u.user.avatar_url, 72).replace("flex: none", "flex: none; margin: 0 auto 10px")}<b class="bl" style="font-size: 16px">${esc(u.user.name)}</b><span class="mu">${esc(roleWord(u.user.role))}</span>${u.user.role === "student" || u.user.role === "learner" ? `<div style="margin-top: 12px"><a class="bt q" href="/profile/${id}">View profile</a></div>` : ""}</section>
${card("ct", "Call together", `<div style="display: flex; gap: 8px; flex-wrap: wrap"><button type="button" class="bt q" data-a="call" data-v="audio"${u.can_message && !u.blocked ? "" : " disabled"}>${IC("phone", 16)}Voice</button><button type="button" class="bt q" data-a="call" data-v="video"${u.can_message && !u.blocked ? "" : " disabled"}>${IC("video", 16)}Video</button></div>`)}</aside></div>`;
  };
  draw();
  onAct(main, async (a, v) => {
    try {
      if (a === "mute") { await api.old(`/messages/mute/${id}`, { method: u.muted ? "DELETE" : "POST" }); u.muted = !u.muted; toast(u.muted ? "Notifications off for this chat" : "Notifications on"); }
      else if (a === "block") {
        if (!u.blocked && S.tap !== "block") { S.tap = "block"; draw(); return; }
        await api.old(`/messages/block/${id}`, { method: u.blocked ? "DELETE" : "POST" }); u.blocked = !u.blocked; S.tap = ""; toast(u.blocked ? `${first} is blocked` : `${first} is unblocked`);
      } else if (a === "reportGo") { location.href = `${MR.base}?u=${id}&report=1`; return; }
      else if (a === "reportOpen") S.reportOpen = !S.reportOpen;
      else if (a === "reason") S.reason = v;
      else if (a === "call") { callPerson(u.user, v as "audio" | "video"); return; }
      draw();
    } catch (e) { toast(errMsg(e)); }
  });
  main.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const block = (document.getElementById("rpBlock") as HTMLInputElement)?.checked ?? false;
    try { const r = await api.old<{ blocked: boolean }>(`/messages/report/${id}`, { method: "POST", body: { reason: S.reason, block } }); u.blocked = r.blocked || u.blocked; S.reportOpen = false; S.reason = ""; toast("Report sent. Thank you for telling us."); draw(); }
    catch (e) { toast(errMsg(e)); }
  });
}
function callPerson(p: { id: number; name: string; avatar_url?: string | null }, kind: "audio" | "video") {
  const c = calls();
  if (!c) { toast("Calls are still loading. Try again in a moment."); return; }
  if (!c.supported()) { toast("This browser can't make calls. Try Chrome, Edge or Firefox."); return; }
  c.start({ id: p.id, name: p.name, avatar_url: p.avatar_url }, kind);
}

// ---------------------------------------------------------------- group call picker
async function groupPage(main: HTMLElement) {
  let fr: { friends: { id: number; name: string; avatar_url: string | null }[] };
  try { fr = MR.teacher ? { friends: [] } : await api.old("/api/friends"); } catch (e) { failPage(main, "Group call", e); return; }
  const people = [...fr.friends, ...M.convs.filter((c) => c.role !== "admin" && !fr.friends.some((f) => f.id === c.id)).map((c) => ({ id: c.id, name: c.name, avatar_url: c.avatar_url }))];
  const max = (calls()?.maxGroup || 8) - 1;
  const pick = new Set<number>(); let kind: "audio" | "video" = "video";
  const draw = () => {
    main.innerHTML = `${back(MR.base, "Messages")}${head("Start a group call", `Pick up to ${max} people. They get a Join bar on any page.`)}
<div class="gm"><div class="st1"><section class="card"><label class="lab">Call name<input id="gcT" maxlength="60" placeholder="Maths revision group"></label>
<p class="lab" style="margin: 16px 0 8px">Who to call</p>${people.length ? `<ul class="rl">${people.map((p) => `<li><label style="display: flex; align-items: center; gap: 11px; width: 100%; cursor: pointer">${avatar(p.name, p.avatar_url)}<span class="gr"><b>${esc(p.name)}</b></span><input type="checkbox" data-a="pick" data-v="${p.id}"${pick.has(p.id) ? " checked" : ""}${!pick.has(p.id) && pick.size >= max ? " disabled" : ""} aria-label="Call ${esc(p.name)}"></label></li>`).join("")}</ul>` : `<p class="mu">${MR.teacher ? "Start a chat with your learners or their parents first, then you can call them together." : "Add friends first, then you can call them together."}</p>`}
<div class="seg" role="group" aria-label="Call type" style="margin: 16px 0 0; width: max-content">${(["video", "audio"] as const).map((k) => `<button type="button" aria-pressed="${kind === k}" data-a="kind" data-v="${k}">${k === "video" ? "Video" : "Voice"}</button>`).join("")}</div>
<div class="act2"><button type="button" class="bt" data-a="go"${pick.size ? "" : " disabled"}>${IC("video", 16)}Start the call${pick.size ? ` with ${plural(pick.size, "person", "people")}` : ""}</button><a class="tx" href="${MR.base}">Cancel</a></div></section></div>
<aside class="st1">${card("gtk", "Good to know", `<p class="mu">Everyone in the call can add more people, up to ${max + 1} in all. Only people you are allowed to message can be called.</p>`)}</aside></div>`;
  };
  draw();
  onAct(main, (a, v) => {
    const t = (document.getElementById("gcT") as HTMLInputElement | null)?.value || "";
    if (a === "pick") { const n = Number(v); if (pick.has(n)) pick.delete(n); else pick.add(n); }
    else if (a === "kind") kind = v as typeof kind;
    else if (a === "go") {
      const c = calls(); if (!c) { toast("Calls are still loading. Try again in a moment."); return; }
      c.startGroup(people.filter((p) => pick.has(p.id)), kind, t.trim() || "Group call"); return;
    } else return;
    draw(); (document.getElementById("gcT") as HTMLInputElement).value = t;
  });
}

// ---------------------------------------------------------------- friends (Web-Friends)
type FP = { id: number; name: string; initials?: string; avatar_url: string | null; request_id?: number | null; state?: string; role?: string };
async function friendsPage(main: HTMLElement) {
  const F = { d: null as null | { friends: FP[]; incoming: FP[]; sent: FP[] }, sug: [] as FP[], q: "", found: [] as FP[], tap: "" };
  const load = async () => {
    const [d, s] = await Promise.all([api.old<{ friends: FP[]; incoming: FP[]; sent: FP[] }>("/api/friends"), api.old<{ people: FP[] }>("/api/people?type=friends").catch(() => ({ people: [] as FP[] }))]);
    F.d = d; F.sug = (s.people || []).filter((p) => p.state !== "friends" && !d.friends.some((f) => f.id === p.id)).slice(0, 6);
    setCount("friends", d.incoming.length);
  };
  const btnFor = (p: FP) => {
    const st = p.state || (F.d!.sent.some((x) => x.id === p.id) ? "sent" : "none");
    if (st === "friends") return `<a class="pill" href="${MR.base}?u=${p.id}">Message</a>`;
    if (st === "sent" || st === "requested") return `<button type="button" class="pill" data-a="cancel" data-v="${p.id}">${F.tap === `c${p.id}` ? "Tap again to cancel" : "Sent"}</button>`;
    if (st === "incoming" || st === "pending") return `<button type="button" class="pill on" data-a="add" data-v="${p.id}">Accept</button>`;
    return `<button type="button" class="pill" data-a="add" data-v="${p.id}">Add</button>`;
  };
  const draw = () => {
    const d = F.d!;
    const q = F.q.trim().toLowerCase();
    const mine = d.friends.filter((f) => !q || f.name.toLowerCase().includes(q));
    const friends = mine.length ? `<div class="g2 fgr" style="gap: 0 28px">${mine.map((p) => `<div class="fx1">${avatar(p.name, p.avatar_url, 42)}<span class="gr"><a href="/profile/${p.id}" style="color: inherit; text-decoration: none"><b>${esc(p.name)}</b></a><span class="mu bl">Friend</span></span>${F.tap === `r${p.id}` ? `<button type="button" class="pill rd" data-a="remove" data-v="${p.id}">Remove</button><button type="button" class="tx" data-a="keep">Keep</button>` : `<a class="ib" style="width: 34px; height: 34px" href="${MR.base}?u=${p.id}" aria-label="Message ${esc(p.name)}">${IC("chat", 17)}</a><button type="button" class="ib" style="width: 34px; height: 34px" aria-label="Remove ${esc(p.name)}" data-a="askRemove" data-v="${p.id}">${IC("userMinus", 17)}</button>`}</div>`).join("")}</div>`
      : `<p class="mu">${q ? "No friend with that name." : "No friends yet. Add learners you know from People you may know, or search by name."}</p>`;
    const found = q.length >= 2 ? card("fnd", "Learners on Eschool", F.found.length ? `<ul class="rl">${F.found.map((p) => `<li>${avatar(p.name, p.avatar_url)}<span class="gr"><b>${esc(p.name)}</b></span>${btnFor(p)}</li>`).join("")}</ul>` : `<p class="mu">No learner with that name.</p>`) : "";
    main.innerHTML = head("Friends", "Learners connect with other learners here.", `<label class="fld" style="flex: 0 1 280px; min-width: 240px">${IC("search", 16)}<input type="search" id="frQ" aria-label="Search learners by name" placeholder="Search learners by name" value="${esc(F.q)}" autocomplete="off"></label>`)
      + `<div class="gm"><div class="st1">${card("yf", d.friends.length ? `Your ${plural(d.friends.length, "friend")}` : "Your friends", friends)}${found}</div>
<aside class="st1">${card("rq", "Requests", d.incoming.length ? `<ul class="rl">${d.incoming.map((p) => `<li style="flex-wrap: wrap">${avatar(p.name, p.avatar_url)}<span class="gr"><b>${esc(p.name)}</b><span class="mu bl">Wants to be your friend</span></span><span style="display: flex; gap: 8px; width: 100%"><button type="button" class="pill on" style="flex: 1; justify-content: center" data-a="accept" data-v="${p.request_id}">Accept</button><button type="button" class="pill" style="flex: 1; justify-content: center" data-a="decline" data-v="${p.request_id}">Decline</button></span></li>`).join("")}</ul>` : `<p class="mu">No requests right now.</p>`)}
${d.sent.length ? card("snt", "Sent", `<ul class="rl">${d.sent.map((p) => `<li>${avatar(p.name, p.avatar_url)}<span class="gr"><b>${esc(p.name)}</b><span class="mu bl">Waiting for them</span></span><button type="button" class="pill" data-a="cancel" data-v="${p.id}">${F.tap === `c${p.id}` ? "Tap again to cancel" : "Cancel"}</button></li>`).join("")}</ul>`) : ""}
${card("pymk", "People you may know", F.sug.length ? `<ul class="rl">${F.sug.map((p) => `<li>${avatar(p.name, p.avatar_url)}<span class="gr"><b>${esc(p.name)}</b></span>${btnFor(p)}</li>`).join("")}</ul>` : `<p class="mu">No suggestions right now.</p>`)}</aside></div>`;
  };
  try { await load(); } catch (e) { failPage(main, "Friends", e); return; }
  draw();
  let tq = 0;
  main.addEventListener("input", (ev) => {
    const t = ev.target as HTMLInputElement; if (t.id !== "frQ") return;
    F.q = t.value; clearTimeout(tq);
    tq = window.setTimeout(async () => {
      if (F.q.trim().length >= 2) F.found = ((await api.old<{ people: FP[] }>(`/api/people?type=friends&q=${encodeURIComponent(F.q.trim())}`).catch(() => ({ people: [] }))).people || []).filter((p) => !F.d!.friends.some((f) => f.id === p.id));
      draw(); const i = document.getElementById("frQ") as HTMLInputElement; i.focus(); i.setSelectionRange(i.value.length, i.value.length);
    }, 300);
  });
  onAct(main, async (a, v) => {
    try {
      if (a === "askRemove") { F.tap = `r${v}`; draw(); return; }
      if (a === "keep") { F.tap = ""; draw(); return; }
      if (a === "remove") { await api.old(`/api/users/${v}/friend`, { method: "DELETE" }); toast("Removed from your friends"); }
      else if (a === "cancel") { if (F.tap !== `c${v}`) { F.tap = `c${v}`; draw(); return; } await api.old(`/api/users/${v}/friend`, { method: "DELETE" }); toast("Request cancelled"); }
      else if (a === "add") { const r = await api.old<{ message?: string }>(`/api/users/${v}/friend`, { method: "POST" }); toast(r.message || "Friend request sent"); }
      else if (a === "accept" || a === "decline") { await api.old(`/api/friend-requests/${v}/respond`, { method: "POST", body: { action: a } }); toast(a === "accept" ? "You are now friends" : "Request declined"); }
      else return;
      F.tap = ""; await load();
      if (F.q.trim().length >= 2) F.found = ((await api.old<{ people: FP[] }>(`/api/people?type=friends&q=${encodeURIComponent(F.q.trim())}`).catch(() => ({ people: [] }))).people || []).filter((p) => !F.d!.friends.some((f) => f.id === p.id));
      draw();
    } catch (e) { toast(errMsg(e)); }
  });
}

export async function renderTeacherMessagesWeb(root: HTMLElement, s: Shell) {
  MR.teacher = true; MR.base = "/teacher-messages";
  const main = teacherFrame(root, s, "messages", "/teacher-messages", "Messages");
  if (new URLSearchParams(location.search).get("replies")) return repliesPage(main);
  return messagesIn(main, s);
}
/** The parent website's Messages: the same chats, in the parent frame. A parent can always message their child. */
export async function renderParentMessagesWeb(root: HTMLElement, s: Shell) {
  MR.teacher = false; MR.base = "/parent-message"; MR.parent = true;
  const main = parentFrame(root, s, "messages", "/parent-message", "Messages");
  return messagesIn(main, s);
}
/** The admin website's Messages (the design's "Messages and a chat (website)"): the same chats, in the admin frame, with saved replies. */
export async function renderAdminMessagesWeb(root: HTMLElement, s: Shell) {
  MR.teacher = true; MR.base = "/admin_messages";
  const main = adminFrame(root, s, "messages", "/admin_messages", "Messages");
  if (new URLSearchParams(location.search).get("replies")) return repliesPage(main);
  return messagesIn(main, s);
}
export async function renderMessagesWeb(root: HTMLElement, s: Shell) {
  const q = new URLSearchParams(location.search);
  if (location.hash === "#friends") { history.replaceState(null, "", "/messages?tab=friends"); q.set("tab", "friends"); }
  const friends = q.get("tab") === "friends";
  const main = learnerFrame(root, s, friends ? "friends" : "messages", friends ? "friends" : "messages", friends ? "Friends" : "Messages");
  M.me = Number(s.user_id);
  if (friends) return friendsPage(main);
  return messagesIn(main, s);
}
async function messagesIn(main: HTMLElement, s: Shell) {
  const q = new URLSearchParams(location.search);
  M.me = Number(s.user_id);
  try { await loadConvs(); } catch (e) { failPage(main, "Messages", e); return; }
  const uid = Number(q.get("u") || q.get("user") || 0);
  if (uid && q.get("report")) return renderReportPerson(main, uid);
  if (uid && q.get("options")) { const t0 = sessionStorage.getItem("esToast"); if (t0) { sessionStorage.removeItem("esToast"); toast(t0); } return optionsPage(main, uid); }
  if (q.get("group")) return groupPage(main);
  document.getElementById("tfApp")?.classList.add("ful");
  paint(main);
  if (uid) await openChat(main, uid);
  M.timer = window.setInterval(() => void poll(), 3000);
  M.ctimer = window.setInterval(async () => { try { await loadConvs(); paint(main, false); } catch { /* next time */ } }, 15000);
  let tq = 0;
  main.addEventListener("input", (ev) => {
    const t = ev.target as HTMLInputElement;
    if (t.id === "msInput") M.draft = t.value;
    if (t.id !== "msQ") return;
    M.q = t.value; paint(main, false); clearTimeout(tq);
    tq = window.setTimeout(async () => {
      M.found = M.q.trim().length >= 2 ? await api.old<Person[]>(`/messages/search_users?q=${encodeURIComponent(M.q.trim())}`).catch(() => []) : [];
      paint(main, false);
    }, 300);
  });
  main.addEventListener("submit", (ev) => {
    if ((ev.target as HTMLElement).id !== "msForm") return;
    ev.preventDefault();
    const hasText = !!(document.getElementById("msInput") as HTMLInputElement | null)?.value.trim();
    if (M.tray.length) void sendTray(main).then(() => { if (hasText) void sendText(main); });
    else void sendText(main);
  });
  main.addEventListener("change", (ev) => {
    const t = ev.target as HTMLInputElement;
    if (t.id === "msFile" && t.files?.length) { addFiles(t.files); t.value = ""; }
  });
  // drop files anywhere on the open chat, or paste a picture into the message box
  let dragDepth = 0;
  const canDrop = () => !!M.open && !!document.getElementById("msForm");
  main.addEventListener("dragenter", (e) => { if (!canDrop() || !e.dataTransfer?.types.includes("Files")) return; dragDepth++; const d = document.getElementById("msDrop"); if (d) d.hidden = false; });
  main.addEventListener("dragover", (e) => { if (canDrop() && e.dataTransfer?.types.includes("Files")) e.preventDefault(); });
  main.addEventListener("dragleave", () => { if (--dragDepth <= 0) { dragDepth = 0; const d = document.getElementById("msDrop"); if (d) d.hidden = true; } });
  main.addEventListener("drop", (e) => { if (!canDrop() || !e.dataTransfer?.files.length) return; e.preventDefault(); dragDepth = 0; const d = document.getElementById("msDrop"); if (d) d.hidden = true; addFiles(e.dataTransfer.files); });
  main.addEventListener("paste", (e) => { const files = Array.from(e.clipboardData?.files ?? []); if (!files.length || !canDrop()) return; e.preventDefault(); addFiles(files); });
  onAct(main, async (a, v) => {
    if (a === "open") await openChat(main, Number(v));
    else if (a === "attach") document.getElementById("msFile")?.click();
    else if (a === "trayDel") { const t = M.tray.find((x) => String(x.id) === v); if (t?.url) URL.revokeObjectURL(t.url); M.tray = M.tray.filter((x) => String(x.id) !== v); paintTray(); }
    else if (a === "trayClear") { M.tray.forEach((t) => t.url && URL.revokeObjectURL(t.url)); M.tray = []; paintTray(); }
    else if (a === "upRetry") void upload(Number(v));
    else if (a === "upDrop") { delete M.up[Number(v)]; paintBody(); }
    else if (a === "upStop") M.up[Number(v)]?.xhr?.abort();
    else if (a === "view") viewPhoto(Number(v));
    else if (a === "rec") void startRec();
    else if (a === "recNo") void stopRec(false);
    else if (a === "recGo") void stopRec(true);
    else if (a === "call" && M.user) callPerson(M.user.user, v as "audio" | "video");
    else if (a === "qr") {
      const t = quick()[Number(v)] || "";
      const input = document.getElementById("msInput") as HTMLInputElement | null;
      if (input) { input.value = input.value ? `${input.value} ${t}` : t; M.draft = input.value; input.focus(); }
    }
  });
}

// ---------------------------------------------------------------- quick replies (teacher design: Web-Quick-replies)
function repliesPage(main: HTMLElement) {
  let list = quick(), edit = -1;
  const save = (xs: string[]) => { list = xs; try { localStorage.setItem(QR_KEY, JSON.stringify(xs)); return true; } catch { return false; } };
  const draw = () => {
    main.innerHTML = `${back(MR.base, "Messages")}${head("Quick replies", "Press one in a chat to put it in your message.")}
<div class="gm"><div class="st1"><section class="card">${list.length ? `<ul class="rl">${list.map((t, i) => (i === edit
    ? `<li style="flex-wrap: wrap"><textarea class="tin" id="qrE" rows="2" maxlength="300" style="flex: 1 1 100%; margin: 0" aria-label="Edit the reply">${esc(t)}</textarea><span class="act2" style="margin: 8px 0 0"><button type="button" class="bt" data-a="qrSave" data-v="${i}">Save</button><button type="button" class="tx" data-a="qrNo">Cancel</button></span></li>`
    : `<li><i class="tile" style="width: 32px; height: 32px; background: #EEF1FD; color: #3451D9">${IC("chat", 15)}</i><span class="gr">${esc(t)}</span><button type="button" class="tx" data-a="qrEdit" data-v="${i}">Edit</button><button type="button" class="ib" aria-label="Delete this reply" data-a="qrDel" data-v="${i}">${IC("trash", 16)}</button></li>`)).join("")}</ul>` : `<p class="mu">No quick replies yet. Save one below.</p>`}</section>
<section class="card"><label class="lab" for="qrN">Save a new one</label><textarea class="tin" id="qrN" rows="3" maxlength="300" placeholder="Well done on finishing the homework…"></textarea><div class="act2"><button type="button" class="bt" data-a="qrAdd">Save as a reply</button><span class="mu" id="qrC">0 of 300</span></div></section></div>
<aside class="st1">${card("qrG", "Good to know", `<p class="mu">They’re saved in this browser only, so they won’t show on another computer.</p>`)}${card("qrU", "Use them", `<p class="mu" style="margin-bottom: 12px">Your replies sit above the message box.</p><a class="bt q" href="${MR.base}">Open messages</a>`)}</aside></div>`;
  };
  draw();
  main.addEventListener("input", (ev) => { const t = ev.target as HTMLTextAreaElement; if (t.id === "qrN") document.getElementById("qrC")!.textContent = `${t.value.length} of 300`; });
  onAct(main, (a, v) => {
    const i = Number(v);
    if (a === "qrAdd") {
      const t = (document.getElementById("qrN") as HTMLTextAreaElement).value.trim();
      if (!t) { toast("Write the reply first."); return; }
      if (list.length >= 12) { toast("You can keep up to 12 quick replies."); return; }
      toast(save([...list, t]) ? "Reply saved" : "This browser can't save replies."); draw();
    } else if (a === "qrEdit") { edit = i; draw(); }
    else if (a === "qrNo") { edit = -1; draw(); }
    else if (a === "qrSave") {
      const t = (document.getElementById("qrE") as HTMLTextAreaElement).value.trim();
      if (!t) { toast("A reply can't be empty."); return; }
      save(list.map((x, j) => (j === i ? t : x))); edit = -1; toast("Reply saved"); draw();
    } else if (a === "qrDel") { save(list.filter((_, j) => j !== i)); toast("Reply deleted"); draw(); }
  });
}
