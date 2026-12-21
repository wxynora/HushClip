import type { Message, Part } from "./core";
export const skins = {
  原样: ["#fff", "#efeafa", "#ffdce7", "#493b55"],
  手帐: ["#fff7e9", "#fffcf8", "#ffe5e0", "#573e51"],
  小票: ["#fffdf4", "#fffdf4", "#fffdf4", "#363133"],
  极简: ["#fff", "#fff", "#fff", "#493b55"],
  平成: ["#fff6f8", "#fff", "#ffdce7", "#563e51"],
  微信: ["#ededed", "#fff", "#95ec69", "#1b1b1b"],
  Telegram: ["#d4e5d0", "#fff", "#e5ffd3", "#17212b"],
  iMessage: ["#fff", "#eeeef0", "#087aff", "#171717"],
  QQ: ["#f1f3fa", "#fff", "#0099ff", "#232638"],
};
import { groups, art } from "./art";
export const tapes = [...groups.flat(), "粉色像素"];
export interface Style {
  skin?: keyof typeof skins;
  tape?: string;
  font?: string;
  mix?: boolean;
  shift?: number;
  size?: number;
  paper?: string;
  names?: boolean;
  times?: boolean;
  avatars?: boolean;
  dates?: boolean;
  decor?: boolean;
  peerName?: string;
}
type Hit = { x: number; y: number; index: number; part: Part };
const assets = new Map<string, HTMLImageElement>();
export function prepare() {
  return Promise.all(
    Object.entries(art).map(async ([name, url]) => {
      if (assets.has(name)) return;
      const a = new Image();
      a.src = url;
      await a.decode();
      assets.set(name, a);
    }),
  );
}
function tape(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  style: Style,
  index: number,
) {
  const name = style.tape ?? "粉色像素",
    group = groups.find((g) => g.includes(name));
  const key =
    style.mix && group
      ? group[(group.indexOf(name) + index + (style.shift ?? 0)) % group.length]
      : name;
  const a = assets.get(key);
  if (a) c.drawImage(a, x, y - 9, 48, 18);
  else {
    c.fillStyle = "#d9b4c7";
    c.fillRect(x + 3, y - 6, 42, 12);
    c.fillStyle = "#f6d7e4";
    for (let i = 0; i < 7; i++)
      c.fillRect(x + 3 + i * 6, y - 6 + (i % 2) * 6, 6, 6);
  }
}
// Render visible graphemes only. Mask width does not encode the length of the hidden string.
export function card(messages: Message[], rows: Part[][], style: Style = {}) {
  const skin = style.skin ?? "平成",
    [bg, left, right, ink] = skins[skin];
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d")!;
  const font =
    (style.size ?? 14) + "px " + (style.font ?? "system-ui,sans-serif");
  ctx.font = font;
  const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  const hits: Hit[] = [];
  const bar = assets.get(skin + "Top"),
    base = assets.get(skin + "Base");
  const offset = bar ? (bar.height * 360) / bar.width : 0;
  let top = offset + 16 + (skin === "iMessage" && style.avatars ? 12 : 0);
  const paint = rows.map((parts, index) => {
    const msg = messages[index],
      mine = msg.mine;
    const meta = [
      style.dates ? msg.date : "",
      style.names ? msg.name : "",
      style.times ? msg.time : "",
    ]
      .filter(Boolean)
      .join(" · ");
    if (meta) top += 20;
    const pad = style.avatars ? 46 : 19;
    let w = 0,
      line = 0,
      max = 0;
    const items: { p: Part; x: number; l: number; t: string }[] = [];
    for (const p of parts) {
      const hidden = p.reason && !p.pending;
      for (const { segment: t } of segmenter.segment(p.text)) {
        const width = hidden ? 48 : ctx.measureText(t).width;
        if (w + width > 254 || /[\n\r]/.test(t)) {
          line++;
          w = 0;
          if (/[\n\r]/.test(t)) continue;
        }
        items.push({ p, x: w, l: line, t });
        w += width;
        max = Math.max(max, w);
        if (hidden) break;
      }
    }
    const width = Math.max(44, max + 28),
      h = 42 + line * 26,
      x = mine ? 360 - pad - width : pad,
      y = top;
    top += h + 12;
    return () => {
      ctx.save();
      if (meta) {
        ctx.fillStyle = ink;
        ctx.textAlign = mine ? "right" : "left";
        ctx.font = "11px system-ui";
        ctx.fillText(meta, mine ? x + width : x, y - 11, 265);
      }
      if (style.avatars) {
        const cx = mine ? 335 : 25;
        ctx.fillStyle = mine ? "#efadc6" : "#bfb0dc";
        ctx.beginPath();
        ctx.arc(cx, y + 16, 14, 0, 7);
        ctx.fill();
        ctx.fillStyle = "white";
        ctx.textAlign = "center";
        ctx.fillText(
          style.names && msg.name
            ? Array.from(msg.name)[0]
            : mine
              ? "我"
              : "TA",
          cx,
          y + 16,
        );
      }
      ctx.restore();
      ctx.fillStyle = mine ? right : left;
      ctx.beginPath();
      const rad = skin === "微信" ? 5 : skin === "Telegram" ? 13 : 20;
      ctx.roundRect(
        x,
        y,
        width,
        h,
        mine ? [rad, rad, 5, rad] : [rad, rad, rad, 5],
      );
      if (!["极简", "小票"].includes(skin)) ctx.fill();
      if (skin === "平成") {
        ctx.strokeStyle = "#c4abc9";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if (skin === "小票") {
        ctx.strokeStyle = "#bdab94";
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.moveTo(16, y + h + 6);
        ctx.lineTo(344, y + h + 6);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (bar) {
        ctx.save();
        ctx.translate(mine ? x + width : x, y + (skin === "iMessage" ? h : 0));
        ctx.scale(mine ? 1 : -1, skin === "iMessage" ? -1 : 1);
        ctx.fill(new Path2D("M-9 0 Q-1 4 6 1 Q2 4 -2 10Z"));
        ctx.restore();
      }
      for (const item of items) {
        const a = x + 14 + item.x,
          b = y + 21 + item.l * 26;
        if (item.p.reason && !item.p.pending) {
          tape(ctx, a, b, style, hits.length);
          hits.push({ x: a, y: b, index, part: item.p });
        } else {
          ctx.fillStyle =
            mine && (skin === "iMessage" || skin === "QQ") ? "white" : ink;
          ctx.fillText(item.t, a, b);
        }
      }
    };
  });
  if (base) top += (base.height * 360) / base.width;
  canvas.width = 720;
  canvas.height = (top + 12) * 2;
  ctx.scale(2, 2);
  ctx.font = font;
  ctx.textBaseline = "middle";
  ctx.fillStyle = bar ? bg : (style.paper ?? bg);
  ctx.fillRect(0, 0, 360, top + 12);
  if (bar && base) {
    ctx.drawImage(bar, 0, 0, 360, offset);
    ctx.drawImage(
      base,
      0,
      top + 12 - (base.height * 360) / base.width,
      360,
      (base.height * 360) / base.width,
    );
  }
  if (bar) {
    const peer = messages.find((m) => !m.mine),
      name = style.names ? (style.peerName ?? peer?.name ?? "") : "";
    const showAvatar =
      style.avatars && (skin === "iMessage" || skin === "Telegram");
    const ios = skin === "iMessage";
    ctx.save();
    ctx.fillStyle = skin === "QQ" || skin === "Telegram" ? "#fff" : "#171717";
    ctx.font = "bold 14px system-ui";
    ctx.textAlign = skin === "Telegram" ? "left" : "center";
    if (showAvatar) {
      const cx = ios ? 180 : 60;
      ctx.fillStyle = "#c8afe8";
      ctx.beginPath();
      ctx.arc(cx, ios ? 16 : 20, 13, 0, 7);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.fillText(name ? Array.from(name)[0] : "TA", cx, ios ? 16 : 20);
      ctx.textAlign = ios ? "center" : "left";
      if (ios) ctx.fillStyle = "#161616";
    }
    if (name)
      ctx.fillText(
        name + (ios ? " ›" : ""),
        skin === "Telegram" ? (showAvatar ? 82 : 46) : 180,
        ios && showAvatar ? 40 : 20,
        205,
      );
    ctx.restore();
  }
  if (skin === "手帐" && style.decor !== false) {
    ctx.fillStyle = "#decec5";
    for (let x = 8; x < 360; x += 12)
      for (let y = 8; y < top; y += 12) ctx.fillRect(x, y, 1, 1);
  }
  paint.forEach((fn) => fn());
  return { canvas, hits, height: top + 12 };
}
