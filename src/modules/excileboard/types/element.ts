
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
  | "frame";

export type strokStyleType = "solid" | "dashed" | "dotted";

export type ArrowHeadType = "arrow" | "dot" | "bar" | "none";

export type ArrowRouting = "straight" | "curved" | "elbow";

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

