import { BaseElementManager, type ElementStyle } from "./BaseElementManager";
import { makeObservable } from "mobx";

export class LineElementManager extends BaseElementManager {
    readonly type = "line" as const;


    constructor(x: number, y:number, width:number, height: number, style: ElementStyle = {}, id?: string)  {
        super(x,y,width, height, style, id);
        makeObservable(this)
    }

    toJSON() {
        return super.toJSON();
    }
}