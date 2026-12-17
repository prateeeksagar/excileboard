import { BaseElementManager, type ElementStyle } from "./BaseElementManager";
import { makeObservable, observable } from "mobx";

export class LineElementManager extends BaseElementManager {
    readonly type = "line" as const;

    x1: number;
    y1: number;
    x2: number;
    y2: number;
    waypoints: Array<{ x: number; y: number }> = [];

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
            waypoints: observable,
        });
    }

    setEndpoints(x1: number, y1: number, x2: number, y2: number) {
        this.x1 = x1;
        this.y1 = y1;
        this.x2 = x2;
        this.y2 = y2;
        this.recalcBounds();
    }

    setWaypoints(points: Array<{ x: number; y: number }>) {
        this.waypoints = points.map((p) => ({ x: p.x, y: p.y }));
        this.recalcBounds();
    }

    private recalcBounds() {
        const xs = [this.x1, this.x2, ...this.waypoints.map((p) => p.x)];
        const ys = [this.y1, this.y2, ...this.waypoints.map((p) => p.y)];
        const minX = Math.min(...xs);
        const minY = Math.min(...ys);
        const maxX = Math.max(...xs);
        const maxY = Math.max(...ys);
        this.x = minX;
        this.y = minY;
        this.width = maxX - minX;
        this.height = maxY - minY;
    }

    setEnd(x: number, y: number) {
        this.setEndpoints(this.x1, this.y1, x, y);
    }

    override move(dx: number, dy: number) {
        this.x1 += dx;
        this.y1 += dy;
        this.x2 += dx;
        this.y2 += dy;
        this.waypoints = this.waypoints.map((p) => ({ x: p.x + dx, y: p.y + dy }));
        this.recalcBounds();
    }

    override getBounds() {
        const xs = [this.x1, this.x2, ...this.waypoints.map((p) => p.x)];
        const ys = [this.y1, this.y2, ...this.waypoints.map((p) => p.y)];
        const minX = Math.min(...xs);
        const minY = Math.min(...ys);
        return {
            x: minX,
            y: minY,
            width: Math.max(...xs) - minX,
            height: Math.max(...ys) - minY,
        };
    }

    toJSON() {
        return {
            ...super.toJSON(),
            x1: this.x1,
            y1: this.y1,
            x2: this.x2,
            y2: this.y2,
            waypoints: this.waypoints.map((p) => ({ x: p.x, y: p.y })),
        };
    }
}