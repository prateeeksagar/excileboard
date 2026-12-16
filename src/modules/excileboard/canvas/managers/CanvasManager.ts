import {
  Canvas,
  FabricObject,
  PencilBrush,
  Point,
  Textbox,
  type TPointerEventInfo,
} from "fabric";
import { makeAutoObservable, reaction, type IReactionDisposer } from "mobx";
import { CanvasZoomManager } from "./CanvasZoomManager";
import { CanvasPanningManager } from "./CanvasPanningManager";
import type { RootStore } from "@/store/RootStore";
import { FabricSyncManager } from "./FabricSyncManager";
import { TextElementManager } from "../../elements/managers/TextElementManager";
import { StickyElementManager } from "../../elements/managers/StickyElementManager";
import { ImageElementManager } from "../../elements/managers/ImageElementManager";
import { getCircleEraserCursor } from "../../tools/components/ErasorCursor";
import { GridAndGuidesManager } from "./GridAndGuidesManager";
import { LaserManager } from "./LaserManager";

function colorWithOpacity(color: string, opacity: number): string {
  if (!color || color === "transparent") return "rgba(0,0,0,0)";
  if (opacity >= 1) return color;
  if (color.startsWith("#")) {
    const clean = color.slice(1);
    const full =
      clean.length === 3
        ? clean
            .split("")
            .map((c) => c + c)
            .join("")
        : clean;
    if (full.length === 6) {
      const r = parseInt(full.slice(0, 2), 16);
      const g = parseInt(full.slice(2, 4), 16);
      const b = parseInt(full.slice(4, 6), 16);
      return `rgba(${r}, ${g}, ${b}, ${opacity})`;
    }
  }
  return color;
}

export class CanvasManager {
  canvas: Canvas | null = null;
  zoomManager: CanvasZoomManager;
  panningManager: CanvasPanningManager;
  fabricSyncManager: FabricSyncManager;
  gridManager: GridAndGuidesManager;
  laserManager: LaserManager;
  readonly root: RootStore;
  canvasBackground: string;
  isSpacePanning: boolean = false;
  editingLabelId: string | null = null;
  isInteracting: boolean = false;
  private toolReactionDisposer: IReactionDisposer | null = null;

  constructor(root: RootStore) {
    this.root = root;
    this.canvasBackground = "#fcfaf7"; // default color
    const getCanvas = () => this.canvas;
    this.panningManager = new CanvasPanningManager(getCanvas);
    this.zoomManager = new CanvasZoomManager(getCanvas, () =>
      this.panningManager.syncFromViewport(),
    );
    this.fabricSyncManager = new FabricSyncManager(this.root);
    this.gridManager = new GridAndGuidesManager(this.root);
    this.laserManager = new LaserManager(this.root);
    makeAutoObservable(this, { root: false });
  }

  private get effectivePanMode(): boolean {
    return this.isSpacePanning || this.root.toolManager.activeTool === "hand";
  }

  setSpacePanning(active: boolean) {
    if (this.isSpacePanning === active) return;
    this.isSpacePanning = active;
    if (!active) {
      this.panningManager.endDrag();
    }
  }

  startLabelEditing(elementId: string) {
    const el = this.root.elementManager.get(elementId);
    if (!el || el.locked) return;
    if (
      el.type !== "rectangle" &&
      el.type !== "circle" &&
      el.type !== "diamond" &&
      el.type !== "arrow" &&
      el.type !== "frame"
    ) {
      return;
    }
    this.editingLabelId = elementId;
  }

  stopLabelEditing() {
    this.editingLabelId = null;
  }

  sceneBoundsToViewportRect(bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  }): { left: number; top: number; width: number; height: number } {
    const vpt = this.canvas?.viewportTransform ?? [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    return {
      left: bounds.x * zoom + vpt[4],
      top: bounds.y * zoom + vpt[5],
      width: bounds.width * zoom,
      height: bounds.height * zoom,
    };
  }

  private handleWheel = (opt: TPointerEventInfo<WheelEvent>) => {
    opt.e.preventDefault();
    opt.e.stopPropagation();
    if (opt.e.ctrlKey || opt.e.metaKey) {
      this.zoomManager.onWheelZoom(opt);
    } else {
      this.panningManager.onWheelPan(opt);
    }
  };

  init(canvasElement: HTMLCanvasElement) {
    this.dispose();
    const width = canvasElement.parentElement?.clientWidth || window.innerWidth;
    const height = canvasElement.parentElement?.clientHeight || window.innerHeight;
    this.canvas = new Canvas(canvasElement, {
      backgroundColor: this.canvasBackground,
      width,
      height,
      preserveObjectStacking: true,
    });

    // Inject grid rendering right after backgroundColor and before objects
    const canvasAny = this.canvas as unknown as {
      _renderBackground: (ctx: CanvasRenderingContext2D) => void;
    };
    const origRenderBackground = canvasAny._renderBackground.bind(this.canvas);
    canvasAny._renderBackground = (ctx: CanvasRenderingContext2D) => {
      origRenderBackground(ctx);
      if (this.canvas) {
        this.gridManager.renderGrid(ctx, this.canvas);
      }
    };

    this.canvas.on("mouse:wheel", this.handleWheel);
    this.canvas.on("mouse:down", this.handleMouseDown);
    this.canvas.on("mouse:up", this.handleMouseUp);
    this.canvas.on("mouse:move", this.handleMouseMove);
    this.canvas.on("mouse:dblclick", this.handleDoubleClick);
    this.canvas.on("object:moving", this.handleObjectMoving);
    this.canvas.on("after:render", this.handleAfterRender);
    this.canvas.on("text:changed", this.handleTextChanged);
    this.canvas.on("text:editing:exited", this.handleTextEditingExited);

    this.toolReactionDisposer = reaction(
      () => ({
        tool: this.root.toolManager.activeTool,
        space: this.isSpacePanning,
        strokeColor: this.root.styleManager.strokeColor,
        strokeWidth: this.root.styleManager.strokeWidth,
        opacity: this.root.styleManager.opacity,
      }),
      ({ tool, space, strokeColor, strokeWidth, opacity }) => {
        if (!this.canvas) return;
        const hand = space || tool === "hand";
        const pencil = !space && tool === "pencil";
        const erasor = !space && tool === "eraser";
        const laser = !space && tool === "laser";
        const drawing = !hand && tool !== "select";

        this.canvas.isDrawingMode = pencil;
        if (pencil) {
          const brush = new PencilBrush(this.canvas);
          brush.color = colorWithOpacity(strokeColor, opacity);
          brush.width = strokeWidth;
          this.canvas.freeDrawingBrush = brush;
        }

        const isSelect = !hand && tool === "select";
        this.canvas.selection = isSelect;

        const eraserCursor = getCircleEraserCursor(20);
        if (hand) {
          this.canvas.defaultCursor = "grab";
          this.canvas.hoverCursor = "grab";
        } else if (laser) {
          this.canvas.defaultCursor = "crosshair";
          this.canvas.hoverCursor = "crosshair";
        } else {
          this.canvas.defaultCursor = erasor
            ? eraserCursor
            : drawing
              ? "crosshair"
              : "default";
          this.canvas.hoverCursor = erasor ? eraserCursor : isSelect ? "move" : "crosshair";
        }

        this.canvas.forEachObject((o) => {
          const id = (o as FabricObject & { elementId?: string }).elementId;
          const el = id ? this.root.elementManager.get(id) : undefined;
          const interactive = isSelect && !(el?.locked ?? false);
          o.selectable = interactive;
          o.evented = isSelect;
        });
        this.canvas.requestRenderAll();
      },
      { fireImmediately: true },
    );

    this.fabricSyncManager.start();
    // Apply persisted zoom/scroll if board restored before canvas finished mounting
    if (this.zoomManager.zoomPercentage !== 100) {
      this.zoomManager.setZoomPercent(this.zoomManager.zoomPercentage);
    }
    if (
      this.panningManager.scrollX !== null &&
      this.panningManager.scrollY !== null
    ) {
      this.panningManager.setScroll(
        this.panningManager.scrollX,
        this.panningManager.scrollY,
      );
    }
    this.root.historyManager.initialize();
    this.canvas.renderAll();
  }

  resize(width: number, height: number) {
    if (!this.canvas || width <= 0 || height <= 0) return;
    this.canvas.setDimensions({ width, height });
    this.canvas.requestRenderAll();
  }

  private handleAfterRender = (opt: { ctx: CanvasRenderingContext2D }) => {
    if (!this.canvas) return;
    this.gridManager.renderGuides(opt.ctx, this.canvas);
    this.laserManager.render(opt.ctx, this.canvas);
  };

  private handleObjectMoving = (opt: { target?: FabricObject }) => {
    this.isInteracting = true;
    if (opt.target) {
      this.gridManager.onObjectMoving(opt.target);
    }
  };

  private handleMouseDown = (opt: TPointerEventInfo<MouseEvent | TouchEvent>) => {
    if (this.editingLabelId) {
      this.stopLabelEditing();
    }
    if (this.effectivePanMode) {
      this.isInteracting = true;
      this.panningManager.startDrag(opt.e);
      return;
    }
    const p = this.canvas!.getScenePoint(opt.e);
    this.root.toolManager.onPointerDown(p.x, p.y);
  };

  private handleDoubleClick = (opt: TPointerEventInfo<MouseEvent | TouchEvent>) => {
    const tool = this.root.toolManager.activeTool;
    if (this.effectivePanMode || tool === "eraser" || tool === "laser") return;

    if (opt.target) {
      if (
        opt.target.type === "textbox" ||
        opt.target.type === "i-text" ||
        opt.target.type === "text"
      ) {
        return; // Fabric handles text/sticky editing internally on double click
      }
      const id = (opt.target as FabricObject & { elementId?: string }).elementId;
      const el = id ? this.root.elementManager.get(id) : undefined;
      if (
        el &&
        !el.locked &&
        (el.type === "rectangle" ||
          el.type === "circle" ||
          el.type === "diamond" ||
          el.type === "arrow" ||
          el.type === "frame")
      ) {
        this.startLabelEditing(el.id);
        return;
      }
    }

    const p = this.canvas!.getScenePoint(opt.e);
    this.root.toolManager.setActiveTool("text");
    this.root.toolManager.onPointerDown(p.x, p.y);
  };

  private handleMouseUp = () => {
    this.isInteracting = false;
    this.gridManager.clearGuides();
    if (this.effectivePanMode) {
      this.panningManager.endDrag();
    } else {
      this.root.toolManager.onPointerUp();
    }
  };

  private handleMouseMove = (opt: TPointerEventInfo<MouseEvent | TouchEvent>) => {
    if (this.effectivePanMode) {
      this.panningManager.drag(opt.e);
    } else {
      const p = this.canvas!.getScenePoint(opt.e);
      this.root.toolManager.onPointerMove(p.x, p.y);
    }
  };

  private handleTextChanged = (opt: { target?: FabricObject }) => {
    const obj = opt.target as Textbox | undefined;
    const id = (obj as (FabricObject & { elementId?: string }) | undefined)?.elementId;
    const el = id ? this.root.elementManager.get(id) : undefined;
    if (!el || !obj) return;
    if (el instanceof TextElementManager) {
      el.update({ text: obj.text ?? "" });
    } else if (el instanceof StickyElementManager) {
      el.update({ text: obj.text ?? "" });
    }
  };

  private handleTextEditingExited = (opt: { target?: FabricObject }) => {
    this.handleTextChanged(opt);
    const obj = opt.target as Textbox | undefined;
    const id = (obj as (FabricObject & { elementId?: string }) | undefined)?.elementId;
    const el = id ? this.root.elementManager.get(id) : undefined;
    if (el instanceof TextElementManager) {
      el.update({
        height: obj?.height ?? el.height,
      } as Partial<TextElementManager>);
    }
    this.root.historyManager.snapshot();
  };

  getViewportSceneCenter(): { x: number; y: number } {
    if (!this.canvas) return { x: 400, y: 300 };
    const center = new Point(
      this.canvas.getWidth() / 2,
      this.canvas.getHeight() / 2,
    );
    const inv = this.canvas.viewportTransform
      ? [...this.canvas.viewportTransform]
      : [1, 0, 0, 1, 0, 0];
    const zoom = inv[0] || 1;
    return {
      x: (center.x - inv[4]) / zoom,
      y: (center.y - inv[5]) / zoom,
    };
  }

  getScenePointFromClient(clientX: number, clientY: number): { x: number; y: number } {
    if (!this.canvas) return { x: clientX, y: clientY };
    const rect = this.canvas.upperCanvasEl.getBoundingClientRect();
    const vx = clientX - rect.left;
    const vy = clientY - rect.top;
    const vpt = this.canvas.viewportTransform ?? [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    return {
      x: (vx - vpt[4]) / zoom,
      y: (vy - vpt[5]) / zoom,
    };
  }

  fitToContent() {
    const bounds = this.root.elementManager.getContentBounds();
    if (!bounds) {
      this.zoomManager.resetZoom();
      this.panningManager.setScroll(0, 0);
      return;
    }
    const res = this.zoomManager.fitToBounds(bounds);
    if (res) {
      this.panningManager.syncFromViewport();
    }
  }

  resetZoom() {
    this.zoomManager.resetZoom();
  }

  async insertImageFile(file: File, sceneX?: number, sceneY?: number) {
    if (!file.type.startsWith("image/")) return;
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    await this.insertImageFromDataUrl(dataUrl, file.name, sceneX, sceneY);
  }

  async insertImageFromDataUrl(
    dataUrl: string,
    fileName = "image.png",
    sceneX?: number,
    sceneY?: number,
  ) {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = dataUrl;
    });

    const maxPersistDim = 1280;
    let src = dataUrl;
    let natW = img.naturalWidth || 300;
    let natH = img.naturalHeight || 200;

    if (natW > maxPersistDim || natH > maxPersistDim) {
      const ratio = Math.min(maxPersistDim / natW, maxPersistDim / natH);
      const targetW = Math.round(natW * ratio);
      const targetH = Math.round(natH * ratio);
      const offscreen = document.createElement("canvas");
      offscreen.width = targetW;
      offscreen.height = targetH;
      const ctx = offscreen.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, targetW, targetH);
        src = offscreen.toDataURL("image/webp", 0.86);
        natW = targetW;
        natH = targetH;
      }
    }

    const maxDisplayDim = 420;
    const scale = Math.min(1, maxDisplayDim / Math.max(natW, natH));
    const displayW = Math.max(40, Math.round(natW * scale));
    const displayH = Math.max(40, Math.round(natH * scale));

    const center =
      sceneX !== undefined && sceneY !== undefined
        ? { x: sceneX, y: sceneY }
        : this.getViewportSceneCenter();

    const imageEl = new ImageElementManager(
      center.x - displayW / 2,
      center.y - displayH / 2,
      displayW,
      displayH,
      { opacity: this.root.styleManager.opacity },
    );
    imageEl.src = src;
    imageEl.naturalWidth = natW;
    imageEl.naturalHeight = natH;
    imageEl.fileName = fileName;

    this.root.elementManager.add(imageEl);
    this.root.toolManager.setActiveTool("select");
    this.root.historyManager.snapshot();
    setTimeout(() => {
      this.root.selectionManager.selectElements([imageEl.id]);
    }, 60);
  }

  dispose() {
    this.toolReactionDisposer?.();
    this.toolReactionDisposer = null;
    this.fabricSyncManager.stop();
    this.laserManager.dispose();
    this.canvas?.dispose();
    this.canvas = null;
  }

  setCanvasBackground(color: string) {
    this.canvasBackground = color;
    if (this.canvas) {
      this.canvas.backgroundColor = color;
      this.canvas.requestRenderAll();
    }
  }

  clear() {
    if (!this.canvas) return;
    this.canvas.clear();
  }
}
