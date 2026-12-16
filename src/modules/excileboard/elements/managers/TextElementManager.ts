import { makeObservable, observable } from "mobx";
import { BaseElementManager, type ElementStyle } from "./BaseElementManager"

export class TextElementManager extends BaseElementManager {
    readonly type = "text" as const;
    text: string = "";   // empty → blinking cursor on create (Excalidraw-style); removed on exit if untouched
    isEditing:boolean = false;
    autoWidth:boolean = true;

    constructor(x:number, y: number, width: number, height: number, styles: ElementStyle = {}, id?: string) {
        super(x, y, width, height, styles, id);
        makeObservable(this, {
            text: observable,
            isEditing: observable,
            autoWidth: observable
        })
    }

    enterTextEditing():void {
        this.isEditing = true;
    }

    exitTextEditing(finalText:string):void {
        this.text = finalText.trim();
        this.isEditing = false;
    }
    setManualWidth(width: number) {
        this.width = width;
        this.autoWidth = false;   // user fixed the width → wrap from now on
    }

    get isEmpty(): boolean {
        return this.text.trim() === "";
    }

    override getBounds() {
        return {
            x: this.x,
            y: this.y,
            width: Math.max(this.width, 24),
            height: Math.max(this.height, this.fontSize * 1.35),
        };
    }

    toJSON() {
    return {
        ...super.toJSON(),
        text:      this.text,
        isEditing: false,        // never persist editing state
        autoWidth: this.autoWidth,
    };
}
}