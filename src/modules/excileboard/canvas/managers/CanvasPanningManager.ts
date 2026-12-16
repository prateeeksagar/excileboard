import { Point, type Canvas, type TPointerEventInfo } from "fabric";
import { makeAutoObservable } from "mobx";

export class CanvasPanningManager {
    private getCanvas: () => Canvas | null;
    scrollX: number | null = null;
    scrollY: number | null = null;

    private isDragging = false;
    private lastPosX = 0;
    private lastPosY = 0;

    constructor(getCanvas: () => Canvas | null) {
        this.getCanvas = getCanvas;
        makeAutoObservable<this, "getCanvas">(this, { getCanvas: false });
    }

    startDrag(e: MouseEvent | TouchEvent) {
        const canvas = this.getCanvas();
        if (!canvas) return;
        this.isDragging = true;

        const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
        const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;

        this.lastPosX = clientX;
        this.lastPosY = clientY;

        canvas.defaultCursor = "grabbing";
        canvas.requestRenderAll();
    }

    drag(e: MouseEvent | TouchEvent) {
        if (!this.isDragging) return;
        const canvas = this.getCanvas();
        if (!canvas) return;

        const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
        const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;

        const deltaX = clientX - this.lastPosX;
        const deltaY = clientY - this.lastPosY;

        canvas.relativePan(new Point(deltaX, deltaY));

        this.lastPosX = clientX;
        this.lastPosY = clientY;

        const vpt = canvas.viewportTransform;
        if (vpt) {
            this.scrollX = vpt[4];
            this.scrollY = vpt[5];
        }
    }

    endDrag() {
        this.isDragging = false;
        const canvas = this.getCanvas();
        if (canvas) {
            canvas.defaultCursor = "grab";
            canvas.requestRenderAll();
        }
    }

    // trackapd two-finger scroll (wheel event without ctrl key) => pan
    onWheelPan(opt: TPointerEventInfo<WheelEvent> ) :void {
        const canvas = this.getCanvas()
        if(!canvas) return;

        const { deltaX, deltaY } = opt.e;
        //move the viewport opposite to the scroll direction
        canvas.relativePan(new Point(-deltaX, -deltaY));

        const vpt = canvas.viewportTransform;
        if (vpt) {
            this.scrollX = vpt[4];
            this.scrollY = vpt[5];
        }
    }

    getScroll() {
        const canvas = this.getCanvas();
        if (!canvas?.viewportTransform) {
            return { scrollX: 0, scrollY: 0 };
        }

        return {
            scrollX: canvas.viewportTransform[4],
            scrollY: canvas.viewportTransform[5],
        };
    }

    setScroll(scrollX: number, scrollY: number): void {
        const canvas = this.getCanvas();
        if (!canvas) return;

        const vpt = canvas.viewportTransform;
        if (!vpt) return;

        vpt[4] = scrollX; // X translation
        vpt[5] = scrollY; // Y translation

        canvas.setViewportTransform(vpt);
        canvas.requestRenderAll();

        this.scrollX = scrollX;
        this.scrollY = scrollY;
    }

    syncFromViewport(): void {
        const canvas = this.getCanvas();
        const vpt = canvas?.viewportTransform;
        if (!vpt) return;
        this.scrollX = vpt[4];
        this.scrollY = vpt[5];
    }

    panToSceneCenter(sceneX: number, sceneY: number): void {
        const canvas = this.getCanvas();
        if (!canvas) return;
        const zoom = canvas.getZoom() || 1;
        const cw = canvas.getWidth();
        const ch = canvas.getHeight();
        this.setScroll(cw / 2 - sceneX * zoom, ch / 2 - sceneY * zoom);
    }
}
