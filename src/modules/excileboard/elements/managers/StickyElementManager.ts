import { makeObservable, observable } from "mobx";
import { BaseElementManager, type ElementStyle } from "./BaseElementManager";

export const DEFAULT_STICKY_COLOR = "#fff3bf";

export class StickyElementManager extends BaseElementManager {
  readonly type = "sticky" as const;
  text: string = "";
  isEditing: boolean = false;

  constructor(
    x: number,
    y: number,
    width: number = 200,
    height: number = 180,
    style: ElementStyle = {},
    id?: string,
  ) {
    const mergedStyle: ElementStyle = {
      ...style,
      fillColor:
        style.fillColor && style.fillColor !== "transparent"
          ? style.fillColor
          : DEFAULT_STICKY_COLOR,
      strokeColor: style.strokeColor || "#1e1e1e",
      cornorRadius: style.cornorRadius || 12,
      textAlign: style.textAlign ?? "left",
    };
    super(x, y, width || 200, height || 180, mergedStyle, id);
    makeObservable(this, {
      text: observable,
      isEditing: observable,
    });
  }

  enterTextEditing(): void {
    this.isEditing = true;
  }

  exitTextEditing(finalText: string): void {
    this.text = finalText.trimEnd();
    this.isEditing = false;
  }

  toJSON() {
    return {
      ...super.toJSON(),
      text: this.text,
      isEditing: false,
    };
  }
}
