import { makeObservable, observable } from "mobx";
import type { RootStore } from "@/store/RootStore";
import type { BaseElementManager } from "../../elements/managers/BaseElementManager";
import type { StrokeStyle } from "../../types/style";
import type { ArrowHeadType, ArrowRouting } from "../../types/element";
import type { ArrowElementManager } from "../../elements/managers/ArrowElementManager";

export class StyleManager {
    // defaults for next element
    strokeColor: string = "#1e1e1e";
    fillColor: string = "transparent";
    strokeWidth: number = 2;
    strokeStyle: StrokeStyle = "solid";
    opacity: number = 1;
    fontSize: number = 20;
    fontFamily = "Excalifont, sans-serif";
    cornorRadius: number = 0;
    textAlign: "left" | "right" | "center" = "left";
    startArrowhead: ArrowHeadType = "none";
    endArrowhead: ArrowHeadType = "arrow";
    arrowRouting: ArrowRouting = "straight";
    root: RootStore;
    private opacityTimer: ReturnType<typeof setTimeout> | null = null;

    constructor(root: RootStore) {
        this.root = root;
        makeObservable(this, {
            strokeColor: observable,
            fillColor: observable,
            strokeWidth: observable,
            strokeStyle: observable,
            opacity: observable,
            fontFamily: observable,
            fontSize: observable,
            cornorRadius: observable,
            textAlign: observable,
            startArrowhead: observable,
            endArrowhead: observable,
            arrowRouting: observable,
        });
    }

    applyFromElement(el: BaseElementManager) {
        if (!el) return;
        this.strokeColor = el.strokeColor;
        this.fillColor = el.fillColor;
        this.strokeWidth = el.strokeWidth;
        this.strokeStyle = el.strokeStyle;
        this.opacity = el.opacity;
        this.cornorRadius = el.cornorRadius;
        this.fontFamily = el.fontFamily;
        this.fontSize = el.fontSize;
        this.textAlign = el.textAlign;
        if (el.type === "arrow") {
            const arrow = el as ArrowElementManager;
            this.startArrowhead = arrow.startArrowhead;
            this.endArrowhead = arrow.endArrowhead;
            this.arrowRouting = arrow.routing ?? "straight";
        }
    }

    updateStyle<K extends keyof this>(key: K, value: this[K]) {
        this[key] = value;
    }

    setStrokeColor(color: string) {
        this.strokeColor = color;
        this.updateSelected({ strokeColor: color });
    }

    setFillColor(color: string) {
        this.fillColor = color;
        this.updateSelected({ fillColor: color });
    }

    setStrokeWidth(width: number) {
        this.strokeWidth = width;
        this.updateSelected({ strokeWidth: width });
    }

    setStrokStyle(style: StrokeStyle) {
        this.strokeStyle = style;
        this.updateSelected({ strokeStyle: style });
    }

    setCornorRadius(radius: number) {
        this.cornorRadius = radius;
        this.updateSelected({ cornorRadius: radius } as Partial<BaseElementManager>);
    }

    setOpacity(opacity: number) {
        this.opacity = opacity;
        this.updateSelected({ opacity }, false);
        if (this.root.selectionManager.hasSelection) {
            if (this.opacityTimer) clearTimeout(this.opacityTimer);
            this.opacityTimer = setTimeout(() => {
                this.root.historyManager.snapshot();
            }, 250);
        }
    }

    setFontSize(size: number) {
        this.fontSize = size;
        this.updateSelected({ fontSize: size } as Partial<BaseElementManager>);
    }

    setFontFamily(font: string) {
        this.fontFamily = font;
        this.updateSelected({ fontFamily: font });
    }

    setTextAlign(align: "left" | "right" | "center") {
        this.textAlign = align;
        this.updateSelected({ textAlign: align });
    }

    setStartArrowhead(head: ArrowHeadType) {
        this.startArrowhead = head;
        this.updateSelected({ startArrowhead: head } as Partial<BaseElementManager>);
    }

    setEndArrowhead(head: ArrowHeadType) {
        this.endArrowhead = head;
        this.updateSelected({ endArrowhead: head } as Partial<BaseElementManager>);
    }

    setArrowRouting(routing: ArrowRouting) {
        this.arrowRouting = routing;
        this.updateSelected({ routing } as Partial<BaseElementManager>);
    }

    private updateSelected(updates: Partial<BaseElementManager>, snapshot = true) {
        let changed = false;
        this.root.selectionManager.selectedIds.forEach((id) => {
            const el = this.root.elementManager.get(id);
            if (el && !el.locked) {
                el.update(updates);
                changed = true;
            }
        });
        if (changed && snapshot) {
            this.root.historyManager.snapshot();
        }
    }

    get currentDefaults() {
        return {
            strokeColor: this.strokeColor,
            fillColor: this.fillColor,
            strokeWidth: this.strokeWidth,
            strokeStyle: this.strokeStyle,
            opacity: this.opacity,
            cornorRadius: this.cornorRadius,
            fontFamily: this.fontFamily,
            fontSize: this.fontSize,
            textAlign: this.textAlign,
        };
    }
}