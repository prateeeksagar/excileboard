import { BaseElementManager, type ElementStyle } from "./BaseElementManager";
import { makeObservable, observable } from "mobx";

export class DrawElementManager extends BaseElementManager {
    readonly type = "draw" as const;
    pathData: unknown[] = []; //fabric path command array
    constructor(x: number, y:number, width:number, height: number, style: ElementStyle = {}, id?: string)  {
        super(x,y,width, height, style, id);
        makeObservable(this, { pathData : observable })
    }

    toJSON() {
        return {
            ...super.toJSON(),
            pathData: this.pathData,
        };
    }
}