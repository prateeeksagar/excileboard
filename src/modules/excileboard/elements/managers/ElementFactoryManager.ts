import type { ElementType } from "../../types/element";
import type { BaseElementManager, ElementStyle } from "./BaseElementManager";
import { ArrowElementManager } from "./ArrowElementManager";
import { CircleElementManager } from "./CircleElementManager";
import { DiamonElementManager } from "./DiamondElementManager";
import { DrawElementManager } from "./DrawElementManager";
import { ImageElementManager } from "./ImageElementManager";
import { LineElementManager } from "./LineElementManager";
import { RectangleElementManager } from "./RectangleElementManager";
import { StickyElementManager } from "./StickyElementManager";
import { TextElementManager } from "./TextElementManager";
import { FrameElementManager } from "./FrameElementManager";

const REGISTRY: Partial<Record<ElementType, ElementCtor>> = {
    rectangle: RectangleElementManager,
    diamond: DiamonElementManager,
    circle: CircleElementManager,
    line: LineElementManager,
    draw: DrawElementManager,
    text: TextElementManager,
    arrow: ArrowElementManager,
    sticky: StickyElementManager,
    image: ImageElementManager,
    frame: FrameElementManager,
}

type ElementCtor = new (x: number, y: number, w:number, h: number, style: ElementStyle, id?: string) => BaseElementManager;

export class ElementFactoryManager {
    static create(
        type: ElementType,
        x: number, y: number,
        width = 100, height = 100,
        overrideStyle: ElementStyle,
        id?: string
    ): BaseElementManager {
        const Ctor = REGISTRY[type];
        if(!Ctor) throw new Error(`unsupported type: ${type}`);
        return new Ctor(x,y, width, height, overrideStyle, id);
    }

    static fromJSON(raw: unknown): BaseElementManager {
        const data = (raw ?? {}) as Record<string, unknown>;
        const style: ElementStyle = {
            strokeColor:  data.strokeColor as string | undefined,
            fillColor:    data.fillColor as string | undefined,
            strokeWidth:  data.strokeWidth as number | undefined,
            strokeStyle:  data.strokeStyle as ElementStyle["strokeStyle"],
            opacity:      data.opacity as number | undefined,
            cornorRadius: data.cornorRadius as number | undefined,
            fontFamily:   data.fontFamily as string | undefined,
            fontSize:     data.fontSize as number | undefined,
            textAlign:    data.textAlign as ElementStyle["textAlign"],
        };

        const type = data.type as ElementType;
        const x = Number(data.x ?? 0);
        const y = Number(data.y ?? 0);
        const width = Number(data.width ?? 0);
        const height = Number(data.height ?? 0);
        const id = typeof data.id === "string" ? data.id : undefined;

        const el = this.create(type, x, y, width, height, style, id);

        el.angle = Number(data.angle ?? 0);
        el.locked = Boolean(data.locked);
        if (typeof data.label === "string") {
            el.label = data.label;
        }

        if (type === "text") {
            const t = el as TextElementManager;
            t.text      = String(data.text ?? "");
            t.autoWidth = data.autoWidth !== undefined ? Boolean(data.autoWidth) : true;
        }

        if (type === "sticky") {
            const s = el as StickyElementManager;
            s.text = String(data.text ?? "");
        }

        if (type === "draw") {
            const d = el as DrawElementManager;
            d.pathData = Array.isArray(data.pathData) ? data.pathData : [];
            d.scaleX = Number(data.scaleX ?? 1);
            d.scaleY = Number(data.scaleY ?? 1);
        }

        if (type === "line") {
            const l = el as LineElementManager;
            const x1 = typeof data.x1 === "number" ? data.x1 : x;
            const y1 = typeof data.y1 === "number" ? data.y1 : y;
            const x2 = typeof data.x2 === "number" ? data.x2 : x1 + width;
            const y2 = typeof data.y2 === "number" ? data.y2 : y1 + height;
            l.setEndpoints(x1, y1, x2, y2);
        }

        if (type === "arrow") {
            const a = el as ArrowElementManager;
            const x1 = typeof data.x1 === "number" ? data.x1 : x;
            const y1 = typeof data.y1 === "number" ? data.y1 : y;
            const x2 = typeof data.x2 === "number" ? data.x2 : x1 + width;
            const y2 = typeof data.y2 === "number" ? data.y2 : y1 + height;
            a.setEndpoints(x1, y1, x2, y2);
            a.startBindingId = typeof data.startBindingId === "string" ? data.startBindingId : null;
            a.endBindingId = typeof data.endBindingId === "string" ? data.endBindingId : null;
            a.startArrowhead = (data.startArrowhead as ArrowElementManager["startArrowhead"]) ?? "none";
            a.endArrowhead = (data.endArrowhead as ArrowElementManager["endArrowhead"]) ?? "arrow";
            a.routing = (data.routing as ArrowElementManager["routing"]) ?? "straight";
        }

        if (type === "image") {
            const img = el as ImageElementManager;
            img.src = String(data.src ?? "");
            img.naturalWidth = Number(data.naturalWidth ?? width ?? 0);
            img.naturalHeight = Number(data.naturalHeight ?? height ?? 0);
            img.fileName = String(data.fileName ?? "");
        }

        return el;
    }
}