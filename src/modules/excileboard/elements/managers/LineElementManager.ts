import { BaseElementManager, type ElementStyle } from "./BaseElementManager";
import { makeObservable, observable } from "mobx";

export class LineElementManager extends BaseElementManager {
    readonly type = "line" as const;

    x1: number;
    y1: number;
    x2: number;
    y2: number;

    constructor(x: number, y: number, width: number, height: number, style: ElementStyle = {}, id?: string) {
        super(x, y, width, height, style, id);
        this.x1 = x;
        this.y1 = y;
        this.x2 = x + width;
        this.y2 = y + height;
        makeObservable(this, {
            x1: observable,
            y1: observable,
            x2: observable,
            y2: observable,
        });
    }

    setEndpoints(x1: number, y1: number, x2: number, y2: number) {
        this.x1 = x1;
        this.y1 = y1;
        this.x2 = x2;
        this.y2 = y2;
        this.x = Math.min(x1, x2);
        this.y = Math.min(y1, y2);
        this.width = Math.abs(x2 - x1);
        this.height = Math.abs(y2 - y1);
    }

    setEnd(x: number, y: number) {
        this.setEndpoints(this.x1, this.y1, x, y);
    }

    override move(dx: number, dy: number) {
        this.x1 += dx;
        this.y1 += dy;
        this.x2 += dx;
        this.y2 += dy;
        this.x = Math.min(this.x1, this.x2);
        this.y = Math.min(this.y1, this.y2);
    }

    override getBounds() {
        return {
            x: Math.min(this.x1, this.x2),
            y: Math.min(this.y1, this.y2),
            width: Math.abs(this.x2 - this.x1),
            height: Math.abs(this.y2 - this.y1),
        };
    }

    toJSON() {
        return {
            ...super.toJSON(),
            x1: this.x1,
            y1: this.y1,
            x2: this.x2,
            y2: this.y2,
        };
    }
}