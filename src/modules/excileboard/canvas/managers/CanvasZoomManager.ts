import type { Canvas, TPointerEventInfo } from "fabric";
import { Point } from "fabric";
import { makeAutoObservable } from "mobx";

export class CanvasZoomManager {
    private getCanvas: () => Canvas | null;
    private onViewportChange?: () => void;

    private minZoom: number = 0.1;
    private maxZoom: number = 5;

    zoomPercentage: number = 100;

    constructor(getCanvas: () => Canvas | null, onViewportChange?: () => void) {
        this.getCanvas = getCanvas;
        this.onViewportChange = onViewportChange;
        makeAutoObservable<this, "getCanvas" | "onViewportChange">(this, {
            getCanvas: false,
            onViewportChange: false,
        });
    }

    getZoomPercent(): number {
        return this.zoomPercentage;
    }

    private toScale(percentage: number): number {
        return percentage / 100;
    }

    private toPercentage(scale: number): number {
        return scale * 100;
    }

    private clampPercentage(percentage: number): number {
        const min = this.minZoom * 100;
        const max = this.maxZoom * 100;
        return Math.min(max, Math.max(min, percentage));
    }

    // ui based zoom set function
    setZoomPercent(p: number): void {
        this.zoomPercentage = this.clampPercentage(p);
        const canvas = this.getCanvas();
        if (!canvas) return;
        const scale = this.toScale(this.zoomPercentage);
        const center = canvas.getCenterPoint();
        canvas.zoomToPoint(center, scale);
        this.onViewportChange?.();
    }

    resetZoom(): void {
        this.setZoomPercent(100);
    }

    fitToBounds(
        bounds: { x: number; y: number; width: number; height: number },
        padding = 72,
    ): { scrollX: number; scrollY: number } | null {
        const canvas = this.getCanvas();
        if (!canvas) return null;
        const cw = canvas.getWidth() || window.innerWidth;
        const ch = canvas.getHeight() || window.innerHeight;
        const availW = Math.max(100, cw - padding * 2);
        const availH = Math.max(100, ch - padding * 2);
        const rawScale = Math.min(availW / Math.max(bounds.width, 1), availH / Math.max(bounds.height, 1), 1.5);
        const scale = this.gestureClamp(rawScale);

        const cx = bounds.x + bounds.width / 2;
        const cy = bounds.y + bounds.height / 2;
        const scrollX = cw / 2 - cx * scale;
        const scrollY = ch / 2 - cy * scale;

        canvas.setViewportTransform([scale, 0, 0, scale, scrollX, scrollY]);
        canvas.requestRenderAll();
        this.zoomPercentage = this.clampPercentage(this.toPercentage(scale));
        this.onViewportChange?.();
        return { scrollX, scrollY };
    }

    private toFabricPoint(p: { x: number; y: number }) {
        return new Point(p.x, p.y);
    }

    //gesture based zoom function
    setGestureZoom(scale: number, point: { x: number; y: number }): void {
        const canvas = this.getCanvas();
        if (!canvas) return;

        const clamped = this.gestureClamp(scale);
        const canvasPoint = this.toFabricPoint(point);

        canvas.zoomToPoint(canvasPoint, clamped);
        this.zoomPercentage = this.clampPercentage(this.toPercentage(clamped));
        this.onViewportChange?.();
    }

    onWheelZoom(opt: TPointerEventInfo<WheelEvent>) {
        const canvas = this.getCanvas();
        if (!canvas) return;

        const { e } = opt;
        let zoom = canvas.getZoom();
        zoom *= 0.99 ** e.deltaY;

        const point = opt.viewportPoint ?? canvas.getViewportPoint(e);
        this.setGestureZoom(zoom, { x: point.x, y: point.y });
    }

    private gestureClamp(scale: number) {
        return Math.min(this.maxZoom, Math.max(this.minZoom, scale));
    }

    zoomIn(step = 10) {
        this.setZoomPercent(this.getZoomPercent() + step);
    }

    zoomOut(step = 10) {
        this.setZoomPercent(this.getZoomPercent() - step);
    }
}
