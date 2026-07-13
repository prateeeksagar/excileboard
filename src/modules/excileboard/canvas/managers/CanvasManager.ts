import { Canvas, FabricObject, PencilBrush, Rect, Textbox, type TPointerEventInfo } from "fabric";
import { makeAutoObservable, reaction } from "mobx";
import { CanvasZoomManager } from "./CanvasZoomManager";
import { CanvasPanningManager } from "./CanvasPanningManager";
import type { RootStore } from "@/store/RootStore";
import { FabricSyncManager } from "./FabricSyncManager";
import { TextElementManager } from "../../elements/managers/TextElementManager";
import { getCircleEraserCursor } from "../../tools/components/ErasorCursor";;
export class CanvasManager {
  canvas: Canvas | null = null;
  zoomManager: CanvasZoomManager;
  panningManager: CanvasPanningManager;
  fabricSyncManager: FabricSyncManager;
  readonly root:RootStore
  canvasBackground: string;

  constructor(root: RootStore) {
    this.root = root;
    this.canvasBackground = "#fcfaf7"; // default color
    const getCanvas = () => this.canvas;
    this.zoomManager = new CanvasZoomManager(getCanvas);
    this.panningManager = new CanvasPanningManager(getCanvas);
    this.fabricSyncManager = new FabricSyncManager(this.root)
    makeAutoObservable(this, { root: false });
  }

  private handleWheel = (opt: TPointerEventInfo<WheelEvent>) => {
    opt.e.preventDefault();
    opt.e.stopPropagation();
    if(opt.e.ctrlKey) {
      // pinch (trackpad) or ctrl+wheel => zoom
      this.zoomManager.onWheelZoom(opt);
    } else {
      //plain wheel / two finger scroll => pan
      this.panningManager.onWheelPan(opt);
    }
  };

  init(canvasElement: HTMLCanvasElement) {
    this.canvas?.dispose();
    this.canvas = new Canvas(canvasElement, {
      backgroundColor: this.canvasBackground,
    });
    this.canvas.on("mouse:wheel", this.handleWheel);
    this.canvas.on("mouse:down", this.handleMouseDown);
    this.canvas.on("mouse:up", this.handleMouseUp);
    this.canvas.on("mouse:move", this.handleMouseMove);
    this.canvas.on("mouse:dblclick", this.handleDoubleClick);
    this.canvas?.on("text:changed", this.handleTextChanged);
    this.canvas?.on("text:editing:exited", this.handleTextChanged);
    this.canvas?.on("text:editing:exited", this.handleTextSnapshot)

    reaction(
      () => this.root.toolManager.activeTool,
      (tool) => {
        if (!this.canvas) return;
          const pencil = tool === "pencil";
          const erasor = tool === "eraser";
          const hand = tool === "hand";
          const drawing = tool !== "select" && tool !== "hand"; // drawing shapes/text/eraser

          this.canvas.isDrawingMode = pencil;
          if(pencil) {
            const brush = new PencilBrush(this.canvas);
            brush.color = '#000000'; // todo:later from stylemanager
            brush.width = 2;
            this.canvas.freeDrawingBrush = brush;
          }

          this.canvas.selection = tool === "select";
          
          // cursor logic
          const eraserCursor = getCircleEraserCursor(20);
          if (hand) {
            this.canvas.defaultCursor = "grab";
            this.canvas.hoverCursor = "grab";
          } else {
            this.canvas.defaultCursor = erasor ? eraserCursor : drawing ? "crosshair" : "default";
            this.canvas.hoverCursor = erasor ? eraserCursor : "move";
          }

          this.canvas.forEachObject((o) => {
            o.selectable = tool === "select";
            o.evented = tool === "select";
          });
          this.canvas.requestRenderAll();
      },
      { fireImmediately: true }
    )

    this.fabricSyncManager.start();
    this.root.historyManager.initialize();
    this.canvas.renderAll();

  }

  private handleMouseDown = (opt: TPointerEventInfo<MouseEvent | TouchEvent>) => {
      if (this.root.toolManager.activeTool === "hand") {
          this.panningManager.startDrag(opt.e);
          return;
      }
      const p = this.canvas!.getScenePoint(opt.e);
      this.root.toolManager.onPointerDown(p.x, p.y)
  }

  private handleDoubleClick = (opt: TPointerEventInfo<MouseEvent | TouchEvent>) => {
      if (this.root.toolManager.activeTool === "hand") return;
      
      if (opt.target && (opt.target.type === "textbox" || opt.target.type === "i-text" || opt.target.type === "text")) {
          return; // Fabric handles text editing internally on double click
      }
      
      const p = this.canvas!.getScenePoint(opt.e);
      this.root.toolManager.setActiveTool("text");
      this.root.toolManager.onPointerDown(p.x, p.y);
  }

  private handleMouseUp = () => {
      if (this.root.toolManager.activeTool === "hand") {
          this.panningManager.endDrag();
      } else {
          this.root.toolManager.onPointerUp();
      }
  }

  private handleMouseMove = (opt: TPointerEventInfo<MouseEvent | TouchEvent>) => {
      if (this.root.toolManager.activeTool === "hand") {
          this.panningManager.drag(opt.e);
      } else {
          const p = this.canvas!.getScenePoint(opt.e);
          this.root.toolManager.onPointerMove(p.x, p.y);
      }
  }

  private handleTextChanged = (opt: { target?: FabricObject }) => {
    console.log(opt);
    const obj = opt.target as Textbox | undefined;
    const id = (obj as FabricObject & { elementId?: string })?.elementId;
    const el = id ? this.root.elementManager.get(id) : undefined;
    if (!el || !(el instanceof TextElementManager) || !obj) return;
    el.update({ text: obj.text } as Partial<TextElementManager>);
  };

  private handleTextSnapshot = () => {
    this.root.historyManager.snapshot();
  }

  dispose() {
    this.canvas?.dispose();
    this.canvas = null;
  }

  addRectangle() {
    if (!this.canvas) return;

    const rect = new Rect({
      left: 100,
      top: 100,
      width: 120,
      height: 80,
      fill: "transparent",
      stroke: "#2563eb",
      strokeWidth: 1,
    });

    this.canvas.add(rect);
  }

  setCanvasBackground(color: string) {
    this.canvasBackground = color
    if(this.canvas) {
      this.canvas.backgroundColor = color;
      this.canvas.requestRenderAll();
    }
  }

  removeSelected() {
    if (!this.canvas) return;

    const activeObject = this.canvas.getActiveObject();
    if (!activeObject) return;

    this.canvas.remove(activeObject);
  }

  clear() {
    if (!this.canvas) return;
    this.canvas.clear();
  }
}
