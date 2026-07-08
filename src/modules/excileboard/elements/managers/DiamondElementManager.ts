import { makeObservable } from "mobx";
import { BaseElementManager, type ElementStyle } from "./BaseElementManager";

export class DiamonElementManager extends BaseElementManager {

    readonly type = "diamond" as const;

    constructor(x:number, y:number, width:number, height: number, style: ElementStyle = {}, id?: string){
        super(x, y, width, height, style, id);
        makeObservable(this);
    }

    toJSON() {
        return super.toJSON();
    }

}