import type { ElementType } from "../../types/element";
import type { BaseElementManager, ElementStyle } from "./BaseElementManager";
import { ArrowElementManager } from "./ArrowElementManager";
import { CircleElementManager } from "./CircleElementManager";
import { DiamonElementManager } from "./DiamondElementManager";
import { DrawElementManager } from "./DrawElementManager";
import { LineElementManager } from "./LineElementManager";
import { RectangleElementManager } from "./RectangleElementManager";
import { TextElementManager } from "./TextElementManager";

const REGISTRY: Partial<Record<ElementType, ElementCtor>> = {
    rectangle: RectangleElementManager,
    diamond: DiamonElementManager,
    circle: CircleElementManager,
    line: LineElementManager,
    draw: DrawElementManager,
    text: TextElementManager,
    arrow: ArrowElementManager,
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
        if(!Ctor) throw new Error('unsupported type');
        return new Ctor(x,y, width, height, overrideStyle, id);
    }

       // ✅ Restore element from saved/snapshotted JSON
    static fromJSON(data: any): BaseElementManager {
        const style: ElementStyle = {
            strokeColor:  data.strokeColor,
            fillColor:    data.fillColor,
            strokeWidth:  data.strokeWidth,
            strokeStyle:  data.strokeStyle,
            opacity:      data.opacity,
            cornorRadius: data.cornorRadius,
            fontFamily:   data.fontFamily,
            fontSize:     data.fontSize,
            textAlign:    data.textAlign,
        };

        const el = this.create(data.type, data.x, data.y, data.width, data.height, style, data.id);

        // ✅ Restore the id — critical for undo/redo to map back to same Fabric object
        (el as any).id = data.id;

        el.angle = data.angle ?? 0;

        // Type-specific fields
        if (data.type === "text") {
            const t = el as TextElementManager;
            t.text      = data.text ?? "";
            t.autoWidth = data.autoWidth ?? true;
        }

        if (data.type === "draw") {
            (el as DrawElementManager).pathData = data.pathData ?? [];
        }

        return el;
    }
}