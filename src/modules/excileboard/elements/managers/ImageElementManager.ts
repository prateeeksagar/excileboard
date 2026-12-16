import { makeObservable, observable } from "mobx";
import { BaseElementManager, type ElementStyle } from "./BaseElementManager";

export class ImageElementManager extends BaseElementManager {
  readonly type = "image" as const;
  src: string = "";
  naturalWidth: number = 0;
  naturalHeight: number = 0;
  fileName: string = "";

  constructor(
    x: number,
    y: number,
    width: number,
    height: number,
    style: ElementStyle = {},
    id?: string,
  ) {
    super(x, y, width, height, style, id);
    makeObservable(this, {
      src: observable,
      naturalWidth: observable,
      naturalHeight: observable,
      fileName: observable,
    });
  }

  toJSON() {
    return {
      ...super.toJSON(),
      src: this.src,
      naturalWidth: this.naturalWidth,
      naturalHeight: this.naturalHeight,
      fileName: this.fileName,
    };
  }
}
