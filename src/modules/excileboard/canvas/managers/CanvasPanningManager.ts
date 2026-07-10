import { Point, type Canvas, type TPointerEventInfo } from "fabric";
import { makeAutoObservable } from "mobx";

export class CanvasPanningManager {
    private getCanvas: () => Canvas | null;
    scrollX: number | null = null;
    scrollY: number | null = null;

    constructor(getCanvas: () => Canvas | null) {
        this.getCanvas = getCanvas;
        makeAutoObservable<this, "getCanvas">(this, { getCanvas: false });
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

    
}
