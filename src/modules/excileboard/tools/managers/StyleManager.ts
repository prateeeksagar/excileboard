import { makeObservable, observable } from "mobx";
import type { RootStore } from "@/store/RootStore";
import type { BaseElementManager } from "../../elements/managers/BaseElementManager";
import type { StrokeStyle } from "../../types/style";
import type {
  ArrowHeadType,
  ArrowRouting,
  FillStyle,
  RoughnessLevel,
  VerticalAlign,
} from "../../types/element";
import type { ArrowElementManager } from "../../elements/managers/ArrowElementManager";
import type { ConnectorDragLineMode } from "../../canvas/connectors/smartConnectorEngine";

export class StyleManager {
  // defaults for next element
  strokeColor: string = "#1e1e1e";
  fillColor: string = "transparent";
  fillStyle: FillStyle = "solid";
  roughness: RoughnessLevel = 1;
  strokeWidth: number = 2;
  strokeStyle: StrokeStyle = "solid";
  opacity: number = 1;
  fontSize: number = 20;
  fontFamily = "'Gochi Hand', 'Caveat', cursive";
  fontBold: boolean = false;
  fontItalic: boolean = false;
  fontUnderline: boolean = false;
  cornorRadius: number = 0;
  textAlign: "left" | "right" | "center" = "left";
  verticalAlign: VerticalAlign = "middle";
  startArrowhead: ArrowHeadType = "none";
  endArrowhead: ArrowHeadType = "arrow";
  arrowRouting: ArrowRouting = "straight";
  connectorDragMode: ConnectorDragLineMode = "move";
  copiedStyle: Partial<BaseElementManager> | null = null;
  root: RootStore;
  private opacityTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(root: RootStore) {
    this.root = root;
    makeObservable(this, {
      strokeColor: observable,
      fillColor: observable,
      fillStyle: observable,
      roughness: observable,
      strokeWidth: observable,
      strokeStyle: observable,
      opacity: observable,
      fontFamily: observable,
      fontSize: observable,
      fontBold: observable,
      fontItalic: observable,
      fontUnderline: observable,
      cornorRadius: observable,
      textAlign: observable,
      verticalAlign: observable,
      startArrowhead: observable,
      endArrowhead: observable,
      arrowRouting: observable,
      connectorDragMode: observable,
      copiedStyle: observable,
    });
  }

  setConnectorDragMode(mode: ConnectorDragLineMode) {
    this.connectorDragMode = mode;
  }

  applyFromElement(el: BaseElementManager) {
    if (!el) return;
    this.strokeColor = el.strokeColor;
    this.fillColor = el.fillColor;
    this.fillStyle = el.fillStyle ?? "solid";
    this.roughness = el.roughness ?? 1;
    this.strokeWidth = el.strokeWidth;
    this.strokeStyle = el.strokeStyle;
    this.opacity = el.opacity;
    this.cornorRadius = el.cornorRadius;
    this.fontFamily = el.fontFamily;
    this.fontSize = el.fontSize;
    this.fontBold = Boolean(el.fontBold);
    this.fontItalic = Boolean(el.fontItalic);
    this.fontUnderline = Boolean(el.fontUnderline);
    this.textAlign = el.textAlign;
    this.verticalAlign = el.verticalAlign ?? "middle";
    if (el.type === "arrow") {
      const arrow = el as ArrowElementManager;
      this.startArrowhead = arrow.startArrowhead;
      this.endArrowhead = arrow.endArrowhead;
      this.arrowRouting = arrow.routing ?? "straight";
    }
  }

  copyStyleFromSelected(): boolean {
    const first = this.root.selectionManager.selectedElements[0];
    if (!first) return false;
    this.copiedStyle = {
      strokeColor: first.strokeColor,
      fillColor: first.fillColor,
      fillStyle: first.fillStyle,
      roughness: first.roughness,
      strokeWidth: first.strokeWidth,
      strokeStyle: first.strokeStyle,
      opacity: first.opacity,
      cornorRadius: first.cornorRadius,
      fontFamily: first.fontFamily,
      fontSize: first.fontSize,
      fontBold: first.fontBold,
      fontItalic: first.fontItalic,
      fontUnderline: first.fontUnderline,
      textAlign: first.textAlign,
      verticalAlign: first.verticalAlign,
    };
    this.root.toastManager.show("Copied style", "info");
    return true;
  }

  pasteStyleToSelected(): boolean {
    if (!this.copiedStyle || !this.root.selectionManager.hasSelection) {
      return false;
    }
    this.updateSelected(this.copiedStyle, true);
    const first = this.root.selectionManager.selectedElements[0];
    if (first) this.applyFromElement(first);
    this.root.toastManager.show("Pasted style", "success");
    return true;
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

  setFillStyle(fillStyle: FillStyle) {
    this.fillStyle = fillStyle;
    this.updateSelected({ fillStyle });
  }

  setRoughness(roughness: RoughnessLevel) {
    this.roughness = roughness;
    this.updateSelected({ roughness });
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

  setFontBold(bold: boolean) {
    this.fontBold = bold;
    this.updateSelected({ fontBold: bold });
  }

  setFontItalic(italic: boolean) {
    this.fontItalic = italic;
    this.updateSelected({ fontItalic: italic });
  }

  setFontUnderline(underline: boolean) {
    this.fontUnderline = underline;
    this.updateSelected({ fontUnderline: underline });
  }

  setTextAlign(align: "left" | "right" | "center") {
    this.textAlign = align;
    this.updateSelected({ textAlign: align });
  }

  setVerticalAlign(verticalAlign: VerticalAlign) {
    this.verticalAlign = verticalAlign;
    this.updateSelected({ verticalAlign });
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
      fillStyle: this.fillStyle,
      roughness: this.roughness,
      strokeWidth: this.strokeWidth,
      strokeStyle: this.strokeStyle,
      opacity: this.opacity,
      cornorRadius: this.cornorRadius,
      fontFamily: this.fontFamily,
      fontSize: this.fontSize,
      fontBold: this.fontBold,
      fontItalic: this.fontItalic,
      fontUnderline: this.fontUnderline,
      textAlign: this.textAlign,
      verticalAlign: this.verticalAlign,
    };
  }
}
