import { BaseElementManager, type ElementStyle } from "./BaseElementManager";
import { makeObservable, observable } from "mobx";
import type { ArrowHeadType, ArrowRouting } from "../../types/element";
import type { ConnectorAnchor } from "../../canvas/connectors/smartConnectorEngine";

// An arrow is defined by two endpoints (x1,y1)→(x2,y2) in scene coordinates.
// Either end may be "bound" to another element by id; when that element moves,
// the arrow re-routes to its edge (see FabricSyncManager.watchArrowElement).
export class ArrowElementManager extends BaseElementManager {
    readonly type = "arrow" as const;

    x1: number;
    y1: number;
    x2: number;
    y2: number;

    startBindingId: string | null = null;
    endBindingId: string | null = null;
    startAnchor: ConnectorAnchor | null = null;
    endAnchor: ConnectorAnchor | null = null;
    startArrowhead: ArrowHeadType = "none";
    endArrowhead: ArrowHeadType = "arrow";
    routing: ArrowRouting = "straight";
    waypoints: Array<{ x: number; y: number }> = [];
    curveOffset: number | null = null;
    elbowOffset: number = 0;

    constructor(x: number, y: number, width: number, height: number, style: ElementStyle = {}, id?: string) {
        super(x, y, width, height, style, id);
        // start at the click point; end follows the drag
        this.x1 = x;
        this.y1 = y;
        this.x2 = x + width;
        this.y2 = y + height;
        makeObservable(this, {
            x1: observable,
            y1: observable,
            x2: observable,
            y2: observable,
            startBindingId: observable,
            endBindingId: observable,
            startAnchor: observable,
            endAnchor: observable,
            startArrowhead: observable,
            endArrowhead: observable,
            routing: observable,
            waypoints: observable,
            curveOffset: observable,
            elbowOffset: observable,
        });
    }

    private recalcBounds() {
        const xs = [this.x1, this.x2, ...this.waypoints.map((p) => p.x)];
        const ys = [this.y1, this.y2, ...this.waypoints.map((p) => p.y)];
        const minX = Math.min(...xs);
        const minY = Math.min(...ys);
        this.x = minX;
        this.y = minY;
        this.width = Math.max(...xs) - minX;
        this.height = Math.max(...ys) - minY;
    }

    setEnd(x: number, y: number) {
        this.x2 = x;
        this.y2 = y;
        this.recalcBounds();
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

    setCurveOffset(offset: number | null) {
        this.curveOffset = offset;
    }

    setElbowOffset(offset: number) {
        this.elbowOffset = offset;
    }

    setStartBinding(id: string | null, anchor: ConnectorAnchor | null = null) {
        this.startBindingId = id;
        this.startAnchor = id ? anchor : null;
    }

    setEndBinding(id: string | null, anchor: ConnectorAnchor | null = null) {
        this.endBindingId = id;
        this.endAnchor = id ? anchor : null;
    }

    resetShape() {
        this.waypoints = [];
        this.curveOffset = null;
        this.elbowOffset = 0;
        this.recalcBounds();
    }

    reverseDirection() {
        const {
            x1,
            y1,
            x2,
            y2,
            startBindingId,
            endBindingId,
            startAnchor,
            endAnchor,
            startArrowhead,
            endArrowhead,
            waypoints,
            curveOffset,
            elbowOffset,
        } = this;
        this.startBindingId = endBindingId;
        this.startAnchor = endAnchor ? { ...endAnchor } : null;
        this.endBindingId = startBindingId;
        this.endAnchor = startAnchor ? { ...startAnchor } : null;
        this.x1 = x2;
        this.y1 = y2;
        this.x2 = x1;
        this.y2 = y1;
        this.startArrowhead = endArrowhead;
        this.endArrowhead = startArrowhead;
        this.waypoints = [...waypoints].reverse();
        if (curveOffset !== null) this.curveOffset = -curveOffset;
        if (elbowOffset !== 0) this.elbowOffset = -elbowOffset;
        this.recalcBounds();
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
            x1: this.x1, y1: this.y1,
            x2: this.x2, y2: this.y2,
            startBindingId: this.startBindingId,
            endBindingId: this.endBindingId,
            startAnchor: this.startAnchor ? { ...this.startAnchor } : null,
            endAnchor: this.endAnchor ? { ...this.endAnchor } : null,
            startArrowhead: this.startArrowhead,
            endArrowhead: this.endArrowhead,
            routing: this.routing,
            waypoints: this.waypoints.map((p) => ({ x: p.x, y: p.y })),
            curveOffset: this.curveOffset,
            elbowOffset: this.elbowOffset,
        };
    }
}
