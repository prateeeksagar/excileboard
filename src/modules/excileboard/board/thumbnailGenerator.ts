import type { BaseElementManager } from "../elements/managers/BaseElementManager";
import type { ArrowElementManager } from "../elements/managers/ArrowElementManager";
import type { LineElementManager } from "../elements/managers/LineElementManager";
import type { StickyElementManager } from "../elements/managers/StickyElementManager";
import type { TableElementManager } from "../elements/managers/TableElementManager";
import type { TextElementManager } from "../elements/managers/TextElementManager";
import type { DrawElementManager } from "../elements/managers/DrawElementManager";

/**
 * Generates a compact 320x200 PNG/WebP dataURL preview directly from element models,
 * framing all elements cleanly regardless of current pan/zoom.
 */
export function generateBoardThumbnail(
  elements: BaseElementManager[],
  backgroundColor: string,
): string | undefined {
  if (typeof document === "undefined" || elements.length === 0) return undefined;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of elements) {
    const b = el.getBounds();
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }

  if (!Number.isFinite(minX)) return undefined;

  const width = Math.max(maxX - minX, 40);
  const height = Math.max(maxY - minY, 40);
  const thumbW = 320;
  const thumbH = 200;
  const pad = 18;

  const canvas = document.createElement("canvas");
  canvas.width = thumbW;
  canvas.height = thumbH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;

  ctx.fillStyle = backgroundColor || "#fcfaf7";
  ctx.fillRect(0, 0, thumbW, thumbH);

  const scale = Math.min(
    (thumbW - pad * 2) / width,
    (thumbH - pad * 2) / height,
    1.2,
  );
  const offsetX = (thumbW - width * scale) / 2 - minX * scale;
  const offsetY = (thumbH - height * scale) / 2 - minY * scale;

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  for (const el of elements) {
    ctx.save();
    ctx.globalAlpha = el.opacity ?? 1;
    ctx.strokeStyle = el.strokeColor || "#1e1e1e";
    ctx.lineWidth = Math.max(el.strokeWidth || 2, 1.5 / scale);

    if (el.type === "frame") {
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.fillStyle = "rgba(148, 163, 184, 0.08)";
      ctx.beginPath();
      ctx.roundRect(el.x, el.y, el.width, el.height, 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (el.type === "rectangle") {
      const r = Math.min(el.cornorRadius || 0, el.width / 4, el.height / 4);
      ctx.beginPath();
      ctx.roundRect(el.x, el.y, el.width, el.height, r);
      if (el.fillColor && el.fillColor !== "transparent") {
        ctx.fillStyle = el.fillColor;
        ctx.fill();
      }
      ctx.stroke();
      if (el.label) {
        ctx.fillStyle = el.strokeColor || "#1e1e1e";
        ctx.font = `500 ${Math.max(12, el.fontSize)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(el.label.slice(0, 18), el.x + el.width / 2, el.y + el.height / 2, Math.max(20, el.width - 16));
      }
    } else if (el.type === "circle") {
      ctx.beginPath();
      ctx.ellipse(
        el.x + el.width / 2,
        el.y + el.height / 2,
        Math.max(el.width / 2, 1),
        Math.max(el.height / 2, 1),
        0,
        0,
        Math.PI * 2,
      );
      if (el.fillColor && el.fillColor !== "transparent") {
        ctx.fillStyle = el.fillColor;
        ctx.fill();
      }
      ctx.stroke();
      if (el.label) {
        ctx.fillStyle = el.strokeColor || "#1e1e1e";
        ctx.font = `500 ${Math.max(12, el.fontSize)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(el.label.slice(0, 18), el.x + el.width / 2, el.y + el.height / 2, Math.max(20, el.width - 16));
      }
    } else if (el.type === "diamond") {
      ctx.beginPath();
      ctx.moveTo(el.x + el.width / 2, el.y);
      ctx.lineTo(el.x + el.width, el.y + el.height / 2);
      ctx.lineTo(el.x + el.width / 2, el.y + el.height);
      ctx.lineTo(el.x, el.y + el.height / 2);
      ctx.closePath();
      if (el.fillColor && el.fillColor !== "transparent") {
        ctx.fillStyle = el.fillColor;
        ctx.fill();
      }
      ctx.stroke();
      if (el.label) {
        ctx.fillStyle = el.strokeColor || "#1e1e1e";
        ctx.font = `500 ${Math.max(12, el.fontSize)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(el.label.slice(0, 14), el.x + el.width / 2, el.y + el.height / 2, Math.max(20, el.width - 24));
      }
    } else if (el.type === "sticky") {
      const s = el as StickyElementManager;
      ctx.fillStyle = s.fillColor || "#fff3bf";
      ctx.beginPath();
      ctx.roundRect(s.x, s.y, s.width, s.height, 10);
      ctx.fill();
      ctx.strokeStyle = "rgba(15,23,42,0.16)";
      ctx.lineWidth = 1.5 / scale;
      ctx.stroke();
      if (s.text) {
        ctx.fillStyle = s.strokeColor || "#1e1e1e";
        ctx.font = `${Math.max(12, s.fontSize)}px sans-serif`;
        ctx.fillText(s.text.slice(0, 24), s.x + 14, s.y + 30, Math.max(20, s.width - 28));
      }
    } else if (el.type === "text") {
      const t = el as TextElementManager;
      ctx.fillStyle = t.strokeColor || "#1e1e1e";
      ctx.font = `${Math.max(14, t.fontSize)}px sans-serif`;
      ctx.fillText(t.text || "Text", t.x, t.y + t.fontSize);
    } else if (el.type === "line") {
      const l = el as LineElementManager;
      ctx.beginPath();
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();
    } else if (el.type === "arrow") {
      const a = el as ArrowElementManager;
      ctx.beginPath();
      ctx.moveTo(a.x1, a.y1);
      ctx.lineTo(a.x2, a.y2);
      ctx.stroke();
      const angle = Math.atan2(a.y2 - a.y1, a.x2 - a.x1);
      const head = 12;
      ctx.beginPath();
      ctx.moveTo(a.x2 - head * Math.cos(angle - Math.PI / 7), a.y2 - head * Math.sin(angle - Math.PI / 7));
      ctx.lineTo(a.x2, a.y2);
      ctx.lineTo(a.x2 - head * Math.cos(angle + Math.PI / 7), a.y2 - head * Math.sin(angle + Math.PI / 7));
      ctx.stroke();
    } else if (el.type === "draw") {
      const d = el as DrawElementManager;
      const b = d.getBounds();
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, Math.max(b.width, 4), Math.max(b.height, 4), 4);
      ctx.stroke();
    } else if (el.type === "table") {
      const tbl = el as TableElementManager;
      if (el.fillColor && el.fillColor !== "transparent") {
        ctx.fillStyle = el.fillColor;
        ctx.fillRect(el.x, el.y, el.width, el.height);
      }
      if (tbl.headerRow && tbl.rows > 0) {
        ctx.fillStyle = "rgba(148, 163, 184, 0.22)";
        ctx.fillRect(el.x, el.y, el.width, el.height / tbl.rows);
      }
      ctx.strokeRect(el.x, el.y, el.width, el.height);
      for (let c = 1; c < tbl.cols; c++) {
        const cx = el.x + (el.width / tbl.cols) * c;
        ctx.beginPath();
        ctx.moveTo(cx, el.y);
        ctx.lineTo(cx, el.y + el.height);
        ctx.stroke();
      }
      for (let r = 1; r < tbl.rows; r++) {
        const ry = el.y + (el.height / tbl.rows) * r;
        ctx.beginPath();
        ctx.moveTo(el.x, ry);
        ctx.lineTo(el.x + el.width, ry);
        ctx.stroke();
      }
    } else if (el.type === "image") {
      ctx.fillStyle = "rgba(148, 163, 184, 0.25)";
      ctx.fillRect(el.x, el.y, el.width, el.height);
      ctx.strokeRect(el.x, el.y, el.width, el.height);
    }
    ctx.restore();
  }

  ctx.restore();
  return canvas.toDataURL("image/webp", 0.78);
}
