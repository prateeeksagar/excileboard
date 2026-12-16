import type { Canvas } from "fabric";
import type { RootStore } from "@/store/RootStore";

interface LaserPoint {
  x: number;
  y: number;
  time: number;
}

const TRAIL_TTL_MS = 950;

export class LaserManager {
  private points: LaserPoint[] = [];
  private isDrawing = false;
  private rafId: number | null = null;
  readonly root: RootStore;

  constructor(root: RootStore) {
    this.root = root;
  }

  start(x: number, y: number) {
    this.isDrawing = true;
    this.points.push({ x, y, time: performance.now() });
    this.ensureLoop();
  }

  move(x: number, y: number) {
    if (!this.isDrawing) return;
    this.points.push({ x, y, time: performance.now() });
    this.ensureLoop();
  }

  end() {
    this.isDrawing = false;
  }

  private ensureLoop() {
    if (this.rafId !== null) return;
    const tick = () => {
      const now = performance.now();
      this.points = this.points.filter((p) => now - p.time < TRAIL_TTL_MS);
      this.root.canvasManager.canvas?.requestRenderAll();
      if (this.points.length > 0 || this.isDrawing) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.rafId = null;
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  render(ctx: CanvasRenderingContext2D, canvas: Canvas) {
    if (this.points.length === 0) return;
    const vpt = canvas.viewportTransform;
    if (!vpt) return;
    const zoom = vpt[0] || 1;
    const now = performance.now();

    ctx.save();
    ctx.transform(vpt[0], vpt[1], vpt[2], vpt[3], vpt[4], vpt[5]);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (let i = 1; i < this.points.length; i++) {
      const prev = this.points[i - 1];
      const curr = this.points[i];
      const age = now - curr.time;
      const life = Math.max(0, 1 - age / TRAIL_TTL_MS);
      if (life <= 0) continue;

      // Outer crimson glow
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.strokeStyle = `rgba(239, 68, 68, ${life * 0.75})`;
      ctx.lineWidth = (7 * life + 1.5) / zoom;
      ctx.stroke();

      // Inner bright core
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.strokeStyle = `rgba(255, 255, 255, ${life * 0.9})`;
      ctx.lineWidth = (2.5 * life) / zoom;
      ctx.stroke();
    }

    const head = this.points[this.points.length - 1];
    const headLife = Math.max(0, 1 - (now - head.time) / TRAIL_TTL_MS);
    if (headLife > 0) {
      ctx.beginPath();
      ctx.arc(head.x, head.y, (5 * headLife) / zoom, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(239, 68, 68, ${headLife})`;
      ctx.fill();
    }

    ctx.restore();
  }

  dispose() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.points = [];
    this.isDrawing = false;
  }
}
