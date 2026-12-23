import QRCode from "qrcode";
import type { WrappedData } from "../../../lib/wrappedTypes";
import { BODY_FONT, COLORS, DISPLAY_FONT } from "../../theme/fonts";

/**
 * Badge art for the 3D lanyard (./Lanyard.tsx), drawn on a 2D canvas and
 * handed to it as front/back images. Faces are 1024x1440 (the card's 1.6:2.25
 * portrait shape). The strap clips through a slot cut in the top ~10% of the
 * card, so nothing is drawn above y = 140 except the card colour.
 */

export const FACE_W = 1024;
export const FACE_H = 1440;
/** Where the badge's QR code points: the DEVS sign-up page. */
export const JOIN_URL = "https://www.devsuoa.com/join";

type Member = WrappedData["member"];
type Ctx = CanvasRenderingContext2D;

const CARD_BG = "#F3F0FA";
const INK = "#1E1433";
const HEADER_TOP = 150;
const HEADER_H = 150;

let fontsReady: Promise<unknown> | null = null;
/** The canvas only draws a web font once it has loaded. */
function loadFonts() {
  fontsReady ??= Promise.all([
    document.fonts.load(`700 64px ${DISPLAY_FONT}`),
    document.fonts.load(`400 40px ${DISPLAY_FONT}`),
    document.fonts.load(`800 64px ${BODY_FONT}`),
    document.fonts.load(`600 44px ${BODY_FONT}`),
  ]).catch(() => undefined);
  return fontsReady;
}

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();
function loadImage(src: string) {
  let p = imageCache.get(src);
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
    imageCache.set(src, p);
  }
  return p;
}

function newFace(fill: string | CanvasGradient | ((ctx: Ctx) => string | CanvasGradient)) {
  const canvas = document.createElement("canvas");
  canvas.width = FACE_W;
  canvas.height = FACE_H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = typeof fill === "function" ? fill(ctx) : fill;
  ctx.fillRect(0, 0, FACE_W, FACE_H);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  return { canvas, ctx };
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Text with letter spacing, centred on x (canvas letterSpacing isn't everywhere yet). */
function trackedText(ctx: Ctx, text: string, x: number, y: number, tracking: number) {
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + tracking * (chars.length - 1);
  let cx = x - total / 2;
  const align = ctx.textAlign;
  ctx.textAlign = "left";
  chars.forEach((c, i) => {
    ctx.fillText(c, cx, y);
    cx += widths[i] + tracking;
  });
  ctx.textAlign = align;
}

/** Largest font size (<= max) at which `text` fits `maxWidth` on one line. */
function fitSize(
  ctx: Ctx,
  text: string,
  font: (size: number) => string,
  max: number,
  maxWidth: number,
  min = 20,
) {
  for (let size = max; size > min; size -= 2) {
    ctx.font = font(size);
    if (ctx.measureText(text).width <= maxWidth) return size;
  }
  return min;
}

function header(ctx: Ctx, label: string) {
  ctx.fillStyle = COLORS.purple;
  ctx.fillRect(0, HEADER_TOP, FACE_W, HEADER_H);
  ctx.fillStyle = "#F4EEFF";
  const size = fitSize(ctx, label, (s) => `700 ${s}px ${DISPLAY_FONT}`, 64, 860);
  ctx.font = `700 ${size}px ${DISPLAY_FONT}`;
  trackedText(ctx, label, FACE_W / 2, HEADER_TOP + HEADER_H / 2, size * 0.18);
}

/** Purple photo frame with the full-body (clothed, waving) mascot in it. */
async function photo(ctx: Ctx, x: number, y: number, size: number) {
  roundRect(ctx, x, y, size, size, 34);
  const g = ctx.createLinearGradient(0, y, 0, y + size);
  g.addColorStop(0, "#6A43D0");
  g.addColorStop(1, "#4A2CA8");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 12;
  ctx.strokeStyle = "#CFC2F2";
  ctx.stroke();
  const img = await loadImage("/wrapped/mascot/wave.png");
  if (img) {
    ctx.save();
    roundRect(ctx, x + 6, y + 6, size - 12, size - 12, 28);
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    const inset = size * 0.04;
    ctx.drawImage(img, x + inset, y + inset * 1.6, size - inset * 2, size - inset * 2);
    ctx.restore();
  }
}

export function displayName(member: Member): string {
  const name = [member.firstName, member.lastName].filter(Boolean).join(" ").trim();
  return name || "Member";
}

/** The member's name, up to two lines, as large as fits. */
function nameBlock(ctx: Ctx, name: string, centerY: number, maxWidth = 880) {
  const font = (s: number) => `800 ${s}px ${BODY_FONT}`;
  const oneLine = fitSize(ctx, name, font, 96, maxWidth, 56);
  ctx.fillStyle = INK;
  if (oneLine > 56 || !name.includes(" ")) {
    ctx.font = font(oneLine);
    ctx.fillText(name, FACE_W / 2, centerY, maxWidth);
    return;
  }
  const words = name.split(/\s+/);
  const half = Math.ceil(words.length / 2);
  const lines = [words.slice(0, half).join(" "), words.slice(half).join(" ")];
  const size = Math.min(...lines.map((l) => fitSize(ctx, l, font, 80, maxWidth, 40)));
  ctx.font = font(size);
  lines.forEach((l, i) => ctx.fillText(l, FACE_W / 2, centerY + (i - 0.5) * size * 1.08, maxWidth));
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A barcode whose bars come from the member's name, so it's stable per member. */
function barcode(ctx: Ctx, seed: string, x: number, y: number, w: number, h: number) {
  let state = hash(seed) || 1;
  const rand = () => (
    (state = Math.imul(state ^ (state >>> 15), 2246822519) >>> 0),
    (state % 1000) / 1000
  );
  ctx.fillStyle = "#16101F";
  for (let bx = 0; bx < w;) {
    const bw = 4 + Math.floor(rand() * 4) * 3;
    if (bx + bw > w) break;
    ctx.fillRect(x + bx, y, bw, h);
    bx += bw + 4 + Math.floor(rand() * 3) * 3;
  }
}

function qr(ctx: Ctx, text: string, x: number, y: number, size: number) {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: "L" });
  const quiet = 2;
  const cells = modules.size + quiet * 2;
  const m = Math.floor(size / cells);
  const drawn = m * cells;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(x, y, drawn, drawn);
  ctx.fillStyle = "#1E1236";
  for (let r = 0; r < modules.size; r++)
    for (let c = 0; c < modules.size; c++)
      if (modules.get(r, c)) ctx.fillRect(x + (c + quiet) * m, y + (r + quiet) * m, m, m);
  return drawn;
}

/** Purple back with the DEVS wordmark and a title; returns the y to continue from. */
function backBase(periodLabel: string, title: string) {
  const face = newFace((ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, FACE_H);
    g.addColorStop(0, "#3A1C78");
    g.addColorStop(1, "#21104A");
    return g;
  });
  const { ctx } = face;
  ctx.fillStyle = "#F4EEFF";
  ctx.font = `700 190px ${DISPLAY_FONT}`;
  ctx.shadowColor = COLORS.purple;
  ctx.shadowOffsetY = 16;
  trackedText(ctx, "DEVS", FACE_W / 2, 300, 18);
  ctx.shadowColor = "transparent";
  ctx.font = `700 52px ${DISPLAY_FONT}`;
  ctx.fillStyle = COLORS.lilac;
  trackedText(ctx, `WRAPPED ${periodLabel}`, FACE_W / 2, 440, 12);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(140, 520, FACE_W - 280, 4);
  ctx.fillStyle = COLORS.mist;
  ctx.font = `400 40px ${DISPLAY_FONT}`;
  trackedText(ctx, title, FACE_W / 2, 600, 8);
  return face;
}

function footer(ctx: Ctx) {
  ctx.fillStyle = COLORS.mist;
  ctx.font = `400 38px ${DISPLAY_FONT}`;
  trackedText(ctx, "DEVSUOA.COM", FACE_W / 2, FACE_H - 110, 10);
}

/** The industry favourite team's "INDUSTRY PASS". */
export async function industryPassFaces(m: Member, periodLabel: string) {
  await loadFonts();
  const name = displayName(m);
  const count = m.eventsByTeam.industry;

  const front = newFace(CARD_BG);
  header(front.ctx, "INDUSTRY PASS");
  await photo(front.ctx, (FACE_W - 440) / 2, 360, 440);
  nameBlock(front.ctx, name, 930);
  front.ctx.fillStyle = COLORS.purple;
  front.ctx.font = `400 44px ${DISPLAY_FONT}`;
  trackedText(front.ctx, `${count} CAREER EVENT${count === 1 ? "" : "S"}`, FACE_W / 2, 1080, 9);
  barcode(front.ctx, name, (FACE_W - 640) / 2, 1160, 640, 150);

  const back = backBase(periodLabel, "YOUR CAREER EVENTS");
  const industry = m.attendedEvents.filter((e) => e.team === "industry").reverse();
  const shown = industry.slice(0, 5);
  back.ctx.fillStyle = "#FFFFFF";
  shown.forEach((e, i) => {
    const size = fitSize(back.ctx, e.name, (s) => `600 ${s}px ${BODY_FONT}`, 48, 820, 28);
    back.ctx.font = `600 ${size}px ${BODY_FONT}`;
    back.ctx.fillText(e.name, FACE_W / 2, 700 + i * 92, 820);
  });
  if (industry.length > shown.length) {
    back.ctx.fillStyle = COLORS.mist;
    back.ctx.font = `600 40px ${BODY_FONT}`;
    back.ctx.fillText(
      `+${industry.length - shown.length} more`,
      FACE_W / 2,
      700 + shown.length * 92,
    );
  }
  footer(back.ctx);

  return { front: front.canvas.toDataURL("image/png"), back: back.canvas.toDataURL("image/png") };
}

/** The networker archetype's "HELLO, I'M A" badge with a QR code to sign up. */
export async function networkerBadgeFaces(m: Member, periodLabel: string) {
  await loadFonts();

  const front = newFace(CARD_BG);
  header(front.ctx, "HELLO, I'M");
  await photo(front.ctx, (FACE_W - 400) / 2, 340, 400);
  nameBlock(front.ctx, displayName(m), 860);
  const qrSize = qr(front.ctx, JOIN_URL, 110, 990, 380);
  front.ctx.fillStyle = COLORS.purple;
  front.ctx.font = `700 50px ${DISPLAY_FONT}`;
  const textX = 110 + qrSize + (FACE_W - 110 - qrSize - 80) / 2;
  trackedText(front.ctx, "SCAN TO", textX, 990 + qrSize / 2 - 40, 8);
  trackedText(front.ctx, "CONNECT", textX, 990 + qrSize / 2 + 40, 8);

  const back = backBase(periodLabel, `MEMBER · ${m.memberSince.slice(0, 4)}`);
  const { ctx } = back;
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 260px ${DISPLAY_FONT}`;
  ctx.fillText(String(m.eventsByTeam.industry), FACE_W / 2, 800);
  ctx.fillStyle = COLORS.lilac;
  ctx.font = `700 52px ${DISPLAY_FONT}`;
  trackedText(ctx, "INDUSTRY EVENTS", FACE_W / 2, 960, 10);
  const others = [
    ["TECH", m.eventsByTeam.tech],
    ["SOCIAL", m.eventsByTeam.social],
    ["COMPS", m.eventsByTeam.competitions],
  ] as const;
  ctx.font = `400 40px ${DISPLAY_FONT}`;
  others.forEach(([label, n], i) => {
    const x = FACE_W / 2 + (i - 1) * 290;
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 72px ${DISPLAY_FONT}`;
    ctx.fillText(String(n), x, 1090);
    ctx.fillStyle = COLORS.mist;
    ctx.font = `400 34px ${DISPLAY_FONT}`;
    trackedText(ctx, label, x, 1160, 6);
  });
  footer(ctx);

  return { front: front.canvas.toDataURL("image/png"), back: back.canvas.toDataURL("image/png") };
}

/** Purple strap with "DEVS" woven along it. */
export async function strapImage() {
  await loadFonts();
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = COLORS.purple;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = COLORS.lilac;
  ctx.fillRect(0, 10, canvas.width, 8);
  ctx.fillRect(0, canvas.height - 18, canvas.width, 8);
  ctx.fillStyle = "#F4EEFF";
  ctx.font = `700 80px ${DISPLAY_FONT}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  for (let i = 0; i < 3; i++) trackedText(ctx, "DEVS", 200 + i * 400, canvas.height / 2 + 4, 12);
  return canvas.toDataURL("image/png");
}
