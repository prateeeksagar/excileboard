import { BaseElementManager, type ElementStyle } from "./BaseElementManager";
import { makeObservable, observable } from "mobx";

export class DrawElementManager extends BaseElementManager {
    readonly type = "draw" as const;
    pathData: unknown[] = []; //fabric path command array
    scaleX: number = 1;
    scaleY: number = 1;
    isHighlighter: boolean = false;

    constructor(x: number, y: number, width: number, height: number, style: ElementStyle = {}, id?: string) {
        super(x, y, width, height, style, id);
        this.isHighlighter = Boolean(style.isHighlighter);
        makeObservable(this, {
            pathData: observable,
            scaleX: observable,
            scaleY: observable,
            isHighlighter: observable,
        });
    }

    override getBounds() {
        return {
            x: this.x,
            y: this.y,
            width: Math.max(0, this.width * this.scaleX),
            height: Math.max(0, this.height * this.scaleY),
        };
    }

    toJSON() {
        return {
            ...super.toJSON(),
            pathData: this.pathData,
            scaleX: this.scaleX,
            scaleY: this.scaleY,
            isHighlighter: this.isHighlighter,
        };
    }
}