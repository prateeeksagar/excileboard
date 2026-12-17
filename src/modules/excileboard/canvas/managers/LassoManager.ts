import type { Canvas } from "fabric";
import type { RootStore } from "@/store/RootStore";

function pointInPolygon(
  px: number,
  py: number,
  poly: Array<{ x: number; y: number }>,
): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;

    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export class LassoManager {
  private points: Array<{ x: number; y: number }> = [];
  private isDrawing = false;
  readonly root: RootStore;

  constructor(root: RootStore) {
    this.root = root;
  }

  start(x: number, y: number) {
    this.isDrawing = true;
    this.points = [{ x, y }];
    this.root.canvasManager.canvas?.requestRenderAll();
  }

  move(x: number, y: number) {
    if (!this.isDrawing) return;
    const last = this.points[this.points.length - 1];
    if (!last || Math.hypot(x - last.x, y - last.y) >= 4) {
      this.points.push({ x, y });
      this.root.canvasManager.canvas?.requestRenderAll();
    }
  }

  end(): string[] {
    if (!this.isDrawing) return [];
    this.isDrawing = false;

    const selected: string[] = [];
    if (this.points.length >= 3) {
      for (const el of this.root.elementManager.all) {
        if (el.locked || el.hidden || el.type === "frame") continue;
        const b = el.getBounds();
        const cx = b.x + b.width / 2;
        const cy = b.y + b.height / 2;
        if (
          pointInPolygon(cx, cy, this.points) ||
          pointInPolygon(b.x, b.y, this.points) ||
          pointInPolygon(b.x + b.width, b.y + b.height, this.points)
        ) {
          selected.push(el.id);
        }
      }
    }

    this.points = [];
    this.root.canvasManager.canvas?.requestRenderAll();
    return selected;
  }

  render(ctx: CanvasRenderingContext2D, canvas: Canvas) {
    if (!this.isDrawing || this.points.length < 2) return;
    const vpt = canvas.viewportTransform;
    if (!vpt) return;
    const zoom = vpt[0] || 1;

    ctx.save();
    ctx.transform(vpt[0], vpt[1], vpt[2], vpt[3], vpt[4], vpt[5]);
    ctx.beginPath();
    ctx.moveTo(this.points[0].x, this.points[0].y);
    for (let i = 1; i < this.points.length; i++) {
      ctx.lineTo(this.points[i].x, this.points[i].y);
    }
    ctx.closePath();
    ctx.fillStyle = "rgba(171, 100, 39, 0.10)";
    ctx.fill();
    ctx.strokeStyle = "#ab6427";
    ctx.lineWidth = 1.5 / zoom;
    ctx.setLineDash([5 / zoom, 4 / zoom]);
    ctx.stroke();
    ctx.restore();
  }
}
