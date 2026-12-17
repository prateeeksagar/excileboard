import { ActiveSelection, type Canvas, type FabricObject } from "fabric";
import { makeAutoObservable } from "mobx";
import type { RootStore } from "@/store/RootStore";
import type { GridMode } from "../../board/types";

export interface GuideLine {
  orientation: "v" | "h";
  pos: number;
  start: number;
  end: number;
}

function isDarkColor(hex: string): boolean {
  if (!hex || !hex.startsWith("#")) return false;
  const clean = hex.slice(1);
  if (clean.length !== 6 && clean.length !== 3) return false;
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.5;
}

export class GridAndGuidesManager {
  gridMode: GridMode = "dots";
  snapToGrid: boolean = false;
  smartGuidesEnabled: boolean = true;
  gridSize: number = 20;
  activeGuides: GuideLine[] = [];
  readonly root: RootStore;

  constructor(root: RootStore) {
    this.root = root;
    makeAutoObservable(this, { root: false });
  }

  setGridMode(mode: GridMode) {
    this.gridMode = mode;
    this.root.canvasManager.canvas?.requestRenderAll();
  }

  cycleGridMode() {
    const order: GridMode[] = ["dots", "lines", "none"];
    const next = order[(order.indexOf(this.gridMode) + 1) % order.length];
    this.setGridMode(next);
  }

  toggleSnapToGrid() {
    this.snapToGrid = !this.snapToGrid;
  }

  setSnapToGrid(val: boolean) {
    this.snapToGrid = val;
  }

  toggleSmartGuides() {
    this.smartGuidesEnabled = !this.smartGuidesEnabled;
    if (!this.smartGuidesEnabled) this.clearGuides();
  }

  setGridSize(size: number) {
    this.gridSize = Math.max(5, Math.min(80, size));
    this.root.canvasManager.canvas?.requestRenderAll();
  }

  snapValue(value: number): number {
    if (!this.snapToGrid) return value;
    return Math.round(value / this.gridSize) * this.gridSize;
  }

  clearGuides() {
    if (this.activeGuides.length === 0) return;
    this.activeGuides = [];
    this.root.canvasManager.canvas?.requestRenderAll();
  }

  onObjectMoving(target: FabricObject) {
    const canvas = this.root.canvasManager.canvas;
    if (!canvas) return;

    this.activeGuides = [];

    if (this.snapToGrid) {
      const left = target.left ?? 0;
      const top = target.top ?? 0;
      target.set({
        left: this.snapValue(left),
        top: this.snapValue(top),
      });
      target.setCoords();
      return;
    }

    if (!this.smartGuidesEnabled) return;

    const zoom = canvas.getZoom() || 1;
    const threshold = 6 / zoom;

    const targetId = (target as FabricObject & { elementId?: string }).elementId;
    const activeSet = new Set<FabricObject>();
    if (target instanceof ActiveSelection) {
      for (const child of target.getObjects()) {
        activeSet.add(child);
      }
    } else {
      activeSet.add(target);
    }

    const rect = target.getBoundingRect();
    const tLeft = rect.left;
    const tRight = rect.left + rect.width;
    const tCenterX = rect.left + rect.width / 2;
    const tTop = rect.top;
    const tBottom = rect.top + rect.height;
    const tCenterY = rect.top + rect.height / 2;

    let bestDx: number | null = null;
    let bestGuideX: GuideLine | null = null;
    let bestDy: number | null = null;
    let bestGuideY: GuideLine | null = null;

    for (const obj of canvas.getObjects()) {
      if (obj === target || activeSet.has(obj)) continue;
      const id = (obj as FabricObject & { elementId?: string }).elementId;
      if (targetId && id === targetId) continue;

      const oRect = obj.getBoundingRect();
      const oLeft = oRect.left;
      const oRight = oRect.left + oRect.width;
      const oCenterX = oRect.left + oRect.width / 2;
      const oTop = oRect.top;
      const oBottom = oRect.top + oRect.height;
      const oCenterY = oRect.top + oRect.height / 2;

      const xPairs: [number, number][] = [
        [tLeft, oLeft],
        [tLeft, oRight],
        [tRight, oLeft],
        [tRight, oRight],
        [tCenterX, oCenterX],
      ];
      for (const [tv, ov] of xPairs) {
        const diff = ov - tv;
        if (Math.abs(diff) <= threshold && (bestDx === null || Math.abs(diff) < Math.abs(bestDx))) {
          bestDx = diff;
          bestGuideX = {
            orientation: "v",
            pos: ov,
            start: Math.min(tTop, oTop) - 12 / zoom,
            end: Math.max(tBottom, oBottom) + 12 / zoom,
          };
        }
      }

      const yPairs: [number, number][] = [
        [tTop, oTop],
        [tTop, oBottom],
        [tBottom, oTop],
        [tBottom, oBottom],
        [tCenterY, oCenterY],
      ];
      for (const [tv, ov] of yPairs) {
        const diff = ov - tv;
        if (Math.abs(diff) <= threshold && (bestDy === null || Math.abs(diff) < Math.abs(bestDy))) {
          bestDy = diff;
          bestGuideY = {
            orientation: "h",
            pos: ov,
            start: Math.min(tLeft, oLeft) - 12 / zoom,
            end: Math.max(tRight, oRight) + 12 / zoom,
          };
        }
      }
    }

    if (bestDx !== null) {
      target.set({ left: (target.left ?? 0) + bestDx });
      if (bestGuideX) this.activeGuides.push(bestGuideX);
    }
    if (bestDy !== null) {
      target.set({ top: (target.top ?? 0) + bestDy });
      if (bestGuideY) this.activeGuides.push(bestGuideY);
    }
    if (bestDx !== null || bestDy !== null) {
      target.setCoords();
    }
  }

  renderGrid(ctx: CanvasRenderingContext2D, canvas: Canvas) {
    if (this.gridMode === "none") return;
    const vpt = canvas.viewportTransform;
    if (!vpt) return;

    const zoom = vpt[0] || 1;
    // Adapt grid step at low zoom so dots/lines never turn muddy
    let step = this.gridSize;
    while (step * zoom < 14) step *= 2;

    const width = canvas.getWidth();
    const height = canvas.getHeight();
    const minSceneX = -vpt[4] / zoom;
    const minSceneY = -vpt[5] / zoom;
    const maxSceneX = (width - vpt[4]) / zoom;
    const maxSceneY = (height - vpt[5]) / zoom;

    const startX = Math.floor(minSceneX / step) * step;
    const startY = Math.floor(minSceneY / step) * step;

    const darkBg = isDarkColor(this.root.canvasManager.canvasBackground);
    ctx.save();
    ctx.transform(vpt[0], vpt[1], vpt[2], vpt[3], vpt[4], vpt[5]);

    if (this.gridMode === "dots") {
      ctx.fillStyle = darkBg ? "rgba(255, 255, 255, 0.16)" : "rgba(15, 23, 42, 0.14)";
      const radius = Math.max(0.8 / zoom, 0.9);
      for (let x = startX; x <= maxSceneX; x += step) {
        for (let y = startY; y <= maxSceneY; y += step) {
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (this.gridMode === "lines") {
      ctx.strokeStyle = darkBg ? "rgba(255, 255, 255, 0.08)" : "rgba(15, 23, 42, 0.065)";
      ctx.lineWidth = 1 / zoom;
      ctx.beginPath();
      for (let x = startX; x <= maxSceneX; x += step) {
        ctx.moveTo(x, minSceneY);
        ctx.lineTo(x, maxSceneY);
      }
      for (let y = startY; y <= maxSceneY; y += step) {
        ctx.moveTo(minSceneX, y);
        ctx.lineTo(maxSceneX, y);
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  renderGuides(ctx: CanvasRenderingContext2D, canvas: Canvas) {
    if (this.activeGuides.length === 0) return;
    const vpt = canvas.viewportTransform;
    if (!vpt) return;
    const zoom = vpt[0] || 1;

    ctx.save();
    ctx.transform(vpt[0], vpt[1], vpt[2], vpt[3], vpt[4], vpt[5]);
    ctx.strokeStyle = "#ec4899";
    ctx.lineWidth = 1.25 / zoom;
    ctx.setLineDash([4 / zoom, 3 / zoom]);

    for (const g of this.activeGuides) {
      ctx.beginPath();
      if (g.orientation === "v") {
        ctx.moveTo(g.pos, g.start);
        ctx.lineTo(g.pos, g.end);
      } else {
        ctx.moveTo(g.start, g.pos);
        ctx.lineTo(g.end, g.pos);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}
