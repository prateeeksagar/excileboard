import { makeObservable, observable } from "mobx";
import { nanoid } from "nanoid";
import type {
  FillStyle,
  RoughnessLevel,
  strokStyleType,
  VerticalAlign,
} from "../../types/element";

export interface ElementStyle {
  strokeColor?: string;
  fillColor?: string;
  fillStyle?: FillStyle;
  roughness?: RoughnessLevel;
  strokeWidth?: number;
  strokeStyle?: "solid" | "dashed" | "dotted";
  opacity?: number;
  cornorRadius?: number;
  fontFamily?: string;
  fontSize?: number;
  fontBold?: boolean;
  fontItalic?: boolean;
  fontUnderline?: boolean;
  textAlign?: "left" | "center" | "right";
  verticalAlign?: VerticalAlign;
  isHighlighter?: boolean;
}

const DEFAULT_STYLE: Required<ElementStyle> = {
  strokeColor: "#1e1e1e",
  fillColor: "transparent",
  fillStyle: "solid",
  roughness: 1,
  strokeWidth: 2,
  strokeStyle: "solid",
  opacity: 1,
  cornorRadius: 0,
  fontFamily: "'Gochi Hand', 'Caveat', cursive",
  fontSize: 20,
  fontBold: false,
  fontItalic: false,
  fontUnderline: false,
  textAlign: "left",
  verticalAlign: "middle",
  isHighlighter: false,
};

export function createSeed(): number {
  return Math.floor(Math.random() * 2147483647) + 1;
}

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
  fillStyle: FillStyle;
  roughness: RoughnessLevel;
  seed: number;
  strokeWidth: number;
  strokeStyle: strokStyleType;
  opacity: number;
  cornorRadius: number;
  fontFamily: string;
  fontSize: number;
  fontBold: boolean;
  fontItalic: boolean;
  fontUnderline: boolean;
  textAlign: "left" | "center" | "right";
  verticalAlign: VerticalAlign;
  locked: boolean = false;
  hidden: boolean = false;
  flipX: boolean = false;
  flipY: boolean = false;
  label: string = "";
  link: string = "";
  groupIds: string[] = [];

  constructor(
    x: number,
    y: number,
    width: number,
    height: number,
    style: ElementStyle = {},
    id?: string,
    seed?: number,
  ) {
    this.id = id ?? nanoid();
    this.seed = seed ?? createSeed();
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;

    const merged = { ...DEFAULT_STYLE, ...style };
    this.strokeColor = merged.strokeColor;
    this.fillColor = merged.fillColor;
    this.fillStyle = merged.fillStyle;
    this.roughness = merged.roughness;
    this.strokeWidth = merged.strokeWidth;
    this.strokeStyle = merged.strokeStyle;
    this.opacity = merged.opacity;
    this.cornorRadius = merged.cornorRadius;
    this.fontSize = merged.fontSize;
    this.fontFamily = merged.fontFamily;
    this.fontBold = merged.fontBold;
    this.fontItalic = merged.fontItalic;
    this.fontUnderline = merged.fontUnderline;
    this.textAlign = merged.textAlign;
    this.verticalAlign = merged.verticalAlign;

    makeObservable(this, {
      x: observable,
      y: observable,
      width: observable,
      height: observable,
      angle: observable,
      strokeColor: observable,
      fillColor: observable,
      fillStyle: observable,
      roughness: observable,
      seed: observable,
      strokeStyle: observable,
      strokeWidth: observable,
      opacity: observable,
      cornorRadius: observable,
      fontFamily: observable,
      fontSize: observable,
      fontBold: observable,
      fontItalic: observable,
      fontUnderline: observable,
      textAlign: observable,
      verticalAlign: observable,
      locked: observable,
      hidden: observable,
      flipX: observable,
      flipY: observable,
      label: observable,
      link: observable,
      groupIds: observable,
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

  toJSON(): Record<string, unknown> {
    return {
      type: this.type,
      id: this.id,
      seed: this.seed,
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
      angle: this.angle,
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
      locked: this.locked,
      hidden: this.hidden,
      flipX: this.flipX,
      flipY: this.flipY,
      label: this.label,
      link: this.link,
      groupIds: [...this.groupIds],
    };
  }
}
