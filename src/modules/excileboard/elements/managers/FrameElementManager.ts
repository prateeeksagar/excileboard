import { makeObservable } from "mobx";
import { BaseElementManager, type ElementStyle } from "./BaseElementManager";

export class FrameElementManager extends BaseElementManager {
  readonly type = "frame" as const;

  constructor(
    x: number,
    y: number,
    width: number = 420,
    height: number = 300,
    style: ElementStyle = {},
    id?: string,
  ) {
    const merged: ElementStyle = {
      ...style,
      strokeColor: style.strokeColor || "#64748b",
      fillColor:
        style.fillColor && style.fillColor !== "transparent"
          ? style.fillColor
          : "rgba(148, 163, 184, 0.06)",
      strokeStyle: style.strokeStyle || "dashed",
      strokeWidth: style.strokeWidth || 2,
      cornorRadius: style.cornorRadius || 12,
    };
    super(x, y, width || 420, height || 300, merged, id);
    this.label = "Frame";
    makeObservable(this);
  }

  toJSON() {
    return super.toJSON();
  }
}
