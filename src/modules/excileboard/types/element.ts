
export type ElementType =
  | "rectangle"
  | "circle"
  | "diamond"
  | "text"
  | "arrow"
  | "image"
  | "line"
  | "draw"
  | "sticky"
  | "frame"
  | "table";

export type strokStyleType = "solid" | "dashed" | "dotted";

export type FillStyle = "solid" | "hachure" | "cross-hatch" | "dots" | "zigzag";

export type RoughnessLevel = 0 | 1 | 2;

export type ArrowHeadType = "arrow" | "dot" | "bar" | "none";

export type ArrowRouting = "straight" | "curved" | "elbow";

export type VerticalAlign = "top" | "middle" | "bottom";

export interface BaseElement {
    id: string;
    type: ElementType;

    // shared across all shapes and elements
    x: number; y: number
    width: number; height: number; 
    strokeColor: string; angle: number;
    fillColor: string;
    strokeWidth: number;
    strokeStyle: strokStyleType;
    opacity: number;
    locked?: boolean;
}

