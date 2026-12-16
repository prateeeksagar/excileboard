import { makeObservable, observable } from "mobx";
import { nanoid } from "nanoid";
import type { strokStyleType } from "../../types/element";

export interface ElementStyle {
  strokeColor?: string;
  fillColor?: string;
  strokeWidth?: number;
  strokeStyle?: "solid" | "dashed" | "dotted";
  opacity?: number;
  cornorRadius?: number;
  fontFamily?: string;
  fontSize?: number;
  textAlign?: "left" | "center" | "right";
}

// Default fallbacks — if nothing passed
const DEFAULT_STYLE: Required<ElementStyle> = {
  strokeColor: "#1e1e1e",
  fillColor: "transparent",
  strokeWidth: 2,
  strokeStyle: "solid",
  opacity: 1,
  cornorRadius: 0,
  fontFamily: "Excalifont, sans-serif",
  fontSize: 20,
  textAlign: "left",
};

export abstract class BaseElementManager {
  readonly id: string;
  abstract readonly type: string;

  x: number;
  y: number;
  width: number;
  height: number;
  angle: number = 0;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  strokeStyle: strokStyleType;
  opacity: number;
  cornorRadius: number;
  fontFamily: string;
  fontSize: number;
  textAlign: "left" | "center" | "right";
  locked: boolean = false;
  label: string = "";

  constructor(
    x: number,
    y: number,
    width: number,
    height: number,
    style: ElementStyle = {},
    id?: string // optional
  ) {
    this.id = id ?? nanoid();
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;

    const merged = { ...DEFAULT_STYLE, ...style };
    this.strokeColor = merged.strokeColor;
    this.fillColor = merged.fillColor;
    this.strokeWidth = merged.strokeWidth;
    this.strokeStyle = merged.strokeStyle;
    this.opacity = merged.opacity;
    this.cornorRadius = merged.cornorRadius;
    this.fontSize = merged.fontSize;
    this.fontFamily = merged.fontFamily;
    this.textAlign = merged.textAlign;

    makeObservable(this, {
      x: observable,
      y: observable,
      width: observable,
      height: observable,
      angle: observable,
      strokeColor: observable,
      fillColor: observable,
      strokeStyle: observable,
      strokeWidth: observable,
      opacity: observable,
      cornorRadius: observable,
      fontFamily: observable,
      fontSize: observable,
      textAlign: observable,
      locked: observable,
      label: observable,
    });
  }

  update(props: Partial<this>) {
    Object.assign(this, props);
  }

  move(dx: number, dy: number) {
    this.x += dx;
    this.y += dy;
  }

  /** Axis-aligned scene bounding box used for alignment, distribution, and fit-to-content. */
  getBounds(): { x: number; y: number; width: number; height: number } {
    return {
      x: this.x,
      y: this.y,
      width: Math.max(0, this.width),
      height: Math.max(0, this.height),
    };
  }

  // BaseElementManager.ts
  toJSON(): Record<string, unknown> {
    return {
      type: this.type,
      id: this.id,
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
      angle: this.angle,
      strokeColor: this.strokeColor,
      fillColor: this.fillColor,
      strokeWidth: this.strokeWidth,
      strokeStyle: this.strokeStyle,
      opacity: this.opacity,
      cornorRadius: this.cornorRadius,
      fontFamily: this.fontFamily,
      fontSize: this.fontSize,
      textAlign: this.textAlign,
      locked: this.locked,
      label: this.label,
    };
  }
}
