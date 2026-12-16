import type { RootStore } from "@/store/RootStore";
import {
  ActiveSelection,
  Ellipse,
  FabricImage,
  FabricObject,
  FabricText,
  InteractiveFabricObject,
  Path,
  Point,
  Rect,
  Textbox,
  util,
} from "fabric";
import { makeAutoObservable, reaction, type IReactionDisposer } from "mobx";
import type { ArrowHeadType, ArrowRouting } from "../../types/element";
import type { ArrowElementManager } from "../../elements/managers/ArrowElementManager";
import type { BaseElementManager } from "../../elements/managers/BaseElementManager";
import type { DiamonElementManager } from "../../elements/managers/DiamondElementManager";
import { DrawElementManager } from "../../elements/managers/DrawElementManager";
import type { FrameElementManager } from "../../elements/managers/FrameElementManager";
import type { ImageElementManager } from "../../elements/managers/ImageElementManager";
import type { LineElementManager } from "../../elements/managers/LineElementManager";
import type { RectangleElementManager } from "../../elements/managers/RectangleElementManager";
import type { StickyElementManager } from "../../elements/managers/StickyElementManager";
import type { TextElementManager } from "../../elements/managers/TextElementManager";
import { StickyNoteObject } from "../objects/StickyNoteObject";

interface EndpointsLocal {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

type FabricWithMeta = FabricObject & {
  elementId?: string;
  _endpointsLocal?: EndpointsLocal;
  _arrowMidLocal?: { x: number; y: number };
};

export class FabricSyncManager {
  private disposeReaction: IReactionDisposer | null = null;
  private fabricMap = new Map<string, FabricObject>();
  private elementDisposers = new Map<string, () => void>();
  private elementModelMap = new Map<string, BaseElementManager>();
  private loadingImageIds = new Set<string>();
  private suppressSelectionSync = false;
  root: RootStore;

  constructor(root: RootStore) {
    this.root = root;
    makeAutoObservable(this, { root: false });
  }

  start() {
    this.applyGlobalFabricDefaults();
    const canvas = this.root.canvasManager.canvas;
    if (!canvas) return;

    this.disposeReaction = reaction(
      () =>
        Array.from(this.root.elementManager.elements.values()).map(
          (el) => el.id,
        ),
      () => this.sync(),
      { fireImmediately: true },
    );

    canvas.on("object:modified", this.handleObjectModified);
    canvas.on("path:created", this.handlePathCreated);
    canvas.on("text:changed", this.handleTextChanged);
    canvas.on("selection:created", this.handleSelectionCreated);
    canvas.on("selection:updated", this.handleSelectionCreated);
    canvas.on("selection:cleared", this.handleSelectionCleared);
  }

  private handleSelectionCreated = (opt: { selected?: FabricObject[] }) => {
    if (this.suppressSelectionSync) return;
    const selected = opt.selected ?? [];
    const ids = selected
      .map((obj) => (obj as FabricWithMeta).elementId)
      .filter(Boolean) as string[];
    this.root.selectionManager.setSelectedIds(ids);
  };

  private handleSelectionCleared = () => {
    if (this.suppressSelectionSync) return;
    this.root.selectionManager.clearSelection();
  };

  selectFabricObjects(ids: string[]) {
    const canvas = this.root.canvasManager.canvas;
    if (!canvas) return;

    const objs = ids
      .map((id) => this.fabricMap.get(id))
      .filter((o): o is FabricObject => Boolean(o));

    this.suppressSelectionSync = true;
    try {
      canvas.discardActiveObject();
      if (objs.length === 1) {
        canvas.setActiveObject(objs[0]);
      } else if (objs.length > 1) {
        const sel = new ActiveSelection(objs, { canvas });
        canvas.setActiveObject(sel);
      }
      canvas.requestRenderAll();
    } finally {
      this.suppressSelectionSync = false;
    }
  }

  clearFabricSelection() {
    const canvas = this.root.canvasManager.canvas;
    if (!canvas) return;
    this.suppressSelectionSync = true;
    try {
      canvas.discardActiveObject();
      canvas.requestRenderAll();
    } finally {
      this.suppressSelectionSync = false;
    }
  }

  refreshActiveSelectionCoords() {
    const canvas = this.root.canvasManager.canvas;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active) return;
    if (active instanceof ActiveSelection) {
      const children = active.getObjects().slice();
      this.suppressSelectionSync = true;
      try {
        canvas.discardActiveObject();
        const nextSel = new ActiveSelection(children, { canvas });
        canvas.setActiveObject(nextSel);
      } finally {
        this.suppressSelectionSync = false;
      }
    } else {
      active.setCoords();
    }
    canvas.requestRenderAll();
  }

  private handleObjectModified = (opt: { target?: FabricObject }) => {
    const obj = opt.target;
    const canvas = this.root.canvasManager.canvas;
    if (!obj || !canvas) return;

    if (obj instanceof ActiveSelection) {
      const children = obj.getObjects().slice();
      const groupIds = new Set(
        children
          .map((c) => (c as FabricWithMeta).elementId)
          .filter(Boolean) as string[],
      );
      this.suppressSelectionSync = true;
      try {
        canvas.discardActiveObject();
        for (const child of children) {
          this.syncModifiedSingleObject(child, groupIds);
        }
        if (children.length > 1) {
          const nextSel = new ActiveSelection(children, { canvas });
          canvas.setActiveObject(nextSel);
        } else if (children.length === 1) {
          canvas.setActiveObject(children[0]);
        }
        canvas.requestRenderAll();
      } finally {
        this.suppressSelectionSync = false;
      }
      this.root.historyManager.snapshot();
      return;
    }

    this.syncModifiedSingleObject(obj);
    this.root.historyManager.snapshot();
  };

  private syncModifiedSingleObject(obj: FabricObject, groupIds?: Set<string>) {
    const id = (obj as FabricWithMeta).elementId;
    if (!id) return;
    const el = this.root.elementManager.get(id);
    if (!el) return;

    if (el.type === "text") {
      const w = (obj.width ?? 0) * (obj.scaleX ?? 1);
      (el as TextElementManager).setManualWidth(w);
      obj.set({ width: w, scaleX: 1, scaleY: 1 });
      obj.setCoords();
      el.update({
        x: obj.left ?? el.x,
        y: obj.top ?? el.y,
        height: obj.height ?? el.height,
        angle: obj.angle ?? el.angle,
      } as Partial<BaseElementManager>);
      return;
    }

    if (el.type === "sticky") {
      const stickyObj = obj as StickyNoteObject;
      const w = Math.max(100, (obj.width ?? 0) * (obj.scaleX ?? 1));
      const h = Math.max(80, (obj.height ?? 0) * (obj.scaleY ?? 1));
      stickyObj.stickyMinHeight = h;
      stickyObj.set({ width: w, scaleX: 1, scaleY: 1 });
      stickyObj.initDimensions();
      stickyObj.setCoords();
      el.update({
        x: stickyObj.left ?? el.x,
        y: stickyObj.top ?? el.y,
        width: w,
        height: Math.max(h, stickyObj.height ?? h),
        angle: stickyObj.angle ?? el.angle,
      } as Partial<BaseElementManager>);
      return;
    }

    if (el.type === "image") {
      const w = Math.max(16, (obj.width ?? 1) * (obj.scaleX ?? 1));
      const h = Math.max(16, (obj.height ?? 1) * (obj.scaleY ?? 1));
      obj.setCoords();
      el.update({
        x: obj.left ?? el.x,
        y: obj.top ?? el.y,
        width: w,
        height: h,
        angle: obj.angle ?? el.angle,
      } as Partial<BaseElementManager>);
      return;
    }

    if (el.type === "draw") {
      const drawEl = el as DrawElementManager;
      obj.setCoords();
      drawEl.update({
        x: obj.left ?? el.x,
        y: obj.top ?? el.y,
        scaleX: obj.scaleX ?? drawEl.scaleX,
        scaleY: obj.scaleY ?? drawEl.scaleY,
        angle: obj.angle ?? el.angle,
      } as Partial<DrawElementManager>);
      return;
    }

    if (el.type === "arrow" || el.type === "line") {
      const local = (obj as FabricWithMeta)._endpointsLocal;
      if (local) {
        const m = obj.calcTransformMatrix();
        const s1 = util.transformPoint(new Point(local.x1, local.y1), m);
        const s2 = util.transformPoint(new Point(local.x2, local.y2), m);
        obj.set({ scaleX: 1, scaleY: 1, angle: 0 });
        if (el.type === "arrow") {
          const a = el as ArrowElementManager;
          // Detach endpoint bindings unless the bound target moved in the same group
          if (a.startBindingId && !(groupIds && groupIds.has(a.startBindingId))) {
            a.setStartBinding(null);
          }
          if (a.endBindingId && !(groupIds && groupIds.has(a.endBindingId))) {
            a.setEndBinding(null);
          }
          a.setEndpoints(s1.x, s1.y, s2.x, s2.y);
        } else {
          (el as LineElementManager).setEndpoints(s1.x, s1.y, s2.x, s2.y);
        }
        this.applyToFabric(el, obj);
      }
      return;
    }

    const width = Math.max(2, (obj.width ?? 0) * (obj.scaleX ?? 1));
    const height = Math.max(2, (obj.height ?? 0) * (obj.scaleY ?? 1));
    obj.set({ width, height, scaleX: 1, scaleY: 1, dirty: true });
    obj.setCoords();

    const nextX = obj.left ?? el.x;
    const nextY = obj.top ?? el.y;

    // Frame: carry contained non-locked elements along when dragged
    if (el.type === "frame") {
      const dx = nextX - el.x;
      const dy = nextY - el.y;
      const isPureMove =
        Math.abs(width - el.width) < 1 && Math.abs(height - el.height) < 1;
      if (isPureMove && (Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1)) {
        for (const candidate of this.root.elementManager.all) {
          if (
            candidate.id === el.id ||
            candidate.type === "frame" ||
            candidate.locked ||
            (groupIds && groupIds.has(candidate.id))
          ) {
            continue;
          }
          const b = candidate.getBounds();
          const cx = b.x + b.width / 2;
          const cy = b.y + b.height / 2;
          if (
            cx >= el.x &&
            cx <= el.x + el.width &&
            cy >= el.y &&
            cy <= el.y + el.height
          ) {
            candidate.move(dx, dy);
          }
        }
      }
    }

    el.update({
      x: nextX,
      y: nextY,
      width,
      height,
      angle: obj.angle ?? el.angle,
    } as Partial<BaseElementManager>);
  }

  private handleTextChanged = (opt: { target?: FabricObject }) => {
    const obj = opt.target as Textbox | undefined;
    const id = (obj as FabricWithMeta | undefined)?.elementId;
    const el = id ? this.root.elementManager.get(id) : undefined;
    if (!obj || !el) return;

    if (el.type === "sticky") {
      const sticky = el as StickyElementManager;
      sticky.update({
        text: obj.text ?? "",
        height: Math.max(sticky.height, obj.height ?? sticky.height),
      } as Partial<StickyElementManager>);
      this.root.canvasManager.canvas?.requestRenderAll();
      return;
    }

    if (el.type !== "text") return;
    const t = el as TextElementManager;
    if (!t.autoWidth) return;

    const natural = this.naturalTextWidth(
      obj.text ?? "",
      obj.fontSize ?? t.fontSize,
      obj.fontFamily ?? t.fontFamily,
    );

    const newWidth = Math.max(natural, 20);
    obj.set({ width: newWidth });
    t.width = newWidth;
    t.height = obj.height ?? t.height;
    this.root.canvasManager.canvas?.requestRenderAll();
  };

  private naturalTextWidth(
    text: string,
    fontSize: number,
    fontFamily: string,
  ): number {
    const probe = new FabricText((text || " ") + "|", { fontSize, fontFamily });
    const sentinel = new FabricText("|", { fontSize, fontFamily });
    return Math.ceil(probe.width - sentinel.width) + 8;
  }

  private handlePathCreated = (opt: { path?: FabricObject }) => {
    const path = opt.path as Path | undefined;
    const canvas = this.root.canvasManager.canvas;
    if (!path || !canvas) return;

    canvas.remove(path);

    const { strokeColor, strokeWidth, strokeStyle, opacity } =
      this.root.styleManager;
    const el = new DrawElementManager(
      path.left ?? 0,
      path.top ?? 0,
      path.width ?? 0,
      path.height ?? 0,
      {
        strokeColor,
        strokeWidth,
        strokeStyle,
        opacity,
      },
    );
    el.pathData = path.path as unknown[];
    this.root.elementManager.add(el);
    this.root.historyManager.snapshot();
  };

  private sync() {
    const canvas = this.root.canvasManager.canvas;
    if (!canvas) return;

    const elements = Array.from(this.root.elementManager.elements.values());
    const currentIds = new Set(elements.map((e) => e.id));

    // Remove deleted elements
    this.fabricMap.forEach((fabricObj, id) => {
      if (!currentIds.has(id)) {
        canvas.remove(fabricObj);
        this.fabricMap.delete(id);
        this.elementDisposers.get(id)?.();
        this.elementDisposers.delete(id);
        this.elementModelMap.delete(id);
      }
    });

    // Add new elements or rewire restored model instances
    elements.forEach((el) => {
      if (!this.fabricMap.has(el.id)) {
        if (el.type === "image") {
          this.createAsyncImageObject(el as ImageElementManager);
          return;
        }
        const fabricObj = this.createFabricObject(el);
        if (!fabricObj) return;
        (fabricObj as FabricWithMeta).elementId = el.id;
        this.fabricMap.set(el.id, fabricObj);
        this.elementModelMap.set(el.id, el);
        canvas.add(fabricObj);
        this.watchElement(el, fabricObj);
      } else if (this.elementModelMap.get(el.id) !== el) {
        this.elementDisposers.get(el.id)?.();
        this.elementDisposers.delete(el.id);
        this.elementModelMap.set(el.id, el);
        const fabricObj = this.fabricMap.get(el.id)!;
        this.applyToFabric(el, fabricObj);
        this.watchElement(el, fabricObj);
      }
    });

    // Keep Fabric draw order synced with ElementManager insertion order
    let stackIdx = 0;
    for (const el of elements) {
      const obj = this.fabricMap.get(el.id);
      if (obj) {
        canvas.moveObjectTo(obj, stackIdx);
        stackIdx++;
      }
    }

    canvas.renderAll();
  }

  private createAsyncImageObject(el: ImageElementManager) {
    if (this.loadingImageIds.has(el.id) || !el.src) return;
    this.loadingImageIds.add(el.id);
    const common = this.commonFabricCreateOptions(el);

    FabricImage.fromURL(el.src)
      .then((imgObj) => {
        this.loadingImageIds.delete(el.id);
        const canvas = this.root.canvasManager.canvas;
        const latest = this.root.elementManager.get(el.id);
        if (!canvas || !latest || this.fabricMap.has(el.id)) return;

        imgObj.set(common);
        (imgObj as FabricWithMeta).elementId = el.id;
        this.fabricMap.set(el.id, imgObj);
        this.elementModelMap.set(el.id, latest);
        canvas.add(imgObj);
        this.applyToFabric(latest, imgObj);
        this.watchElement(latest, imgObj);

        // Restore z-order position
        const ordered = Array.from(this.root.elementManager.elements.values());
        let stackIdx = 0;
        for (const item of ordered) {
          const obj = this.fabricMap.get(item.id);
          if (obj) {
            canvas.moveObjectTo(obj, stackIdx);
            stackIdx++;
          }
        }
        canvas.requestRenderAll();
      })
      .catch(() => {
        this.loadingImageIds.delete(el.id);
      });
  }

  private watchElement(el: BaseElementManager, fabricObj: FabricObject) {
    if (el.type === "text") {
      this.watchTextElement(el as TextElementManager, fabricObj);
      return;
    }
    if (el.type === "sticky") {
      this.watchStickyElement(el as StickyElementManager, fabricObj);
      return;
    }
    if (el.type === "arrow") {
      this.watchArrowElement(el as ArrowElementManager, fabricObj);
      return;
    }
    if (el.type === "line") {
      this.watchLineElement(el as LineElementManager, fabricObj);
      return;
    }

    const dGeom = reaction(
      () => ({
        x: el.x,
        y: el.y,
        width: el.width,
        height: el.height,
        angle: el.angle,
        scaleX: el.type === "draw" ? (el as DrawElementManager).scaleX : 1,
        scaleY: el.type === "draw" ? (el as DrawElementManager).scaleY : 1,
      }),
      () => {
        this.applyToFabric(el, fabricObj);
        this.root.canvasManager.canvas?.requestRenderAll();
      },
    );

    const dStyle = reaction(
      () => ({
        strokeColor: el.strokeColor,
        fillColor: el.fillColor,
        strokeWidth: el.strokeWidth,
        opacity: el.opacity,
        strokeStyle: el.strokeStyle,
        locked: el.locked,
        label: el.label,
        fontSize: el.fontSize,
        fontFamily: el.fontFamily,
        cornorRadius:
          el.type === "rectangle" || el.type === "diamond" || el.type === "frame"
            ? (el as RectangleElementManager | DiamonElementManager | FrameElementManager).cornorRadius
            : undefined,
      }),
      () => {
        this.applyStyle(el, fabricObj);
        fabricObj.set({ dirty: true });
        this.root.canvasManager.canvas?.requestRenderAll();
      },
    );

    this.elementDisposers.set(el.id, () => {
      dGeom();
      dStyle();
    });
  }

  private applyStyle(el: BaseElementManager, obj: FabricObject) {
    const isSelect =
      this.root.toolManager.activeTool === "select" &&
      !this.root.canvasManager.isSpacePanning;

    if (el.type === "image") {
      obj.set({
        opacity: el.opacity,
        selectable: isSelect && !el.locked,
        evented: isSelect,
      });
      return;
    }

    obj.set({
      stroke: el.strokeColor,
      fill: el.type === "draw" || el.type === "arrow" ? "" : el.fillColor,
      strokeWidth: el.strokeWidth,
      opacity: el.opacity,
      selectable: isSelect && !el.locked,
      evented: isSelect,
      ...this.getStrokeDashArray(el),
      ...this.getCornorRadius(el as RectangleElementManager),
    });

    if (el.type === "diamond") {
      const d = el as DiamonElementManager;
      (obj as Path)._setPath(
        this.buildDiamondPath(el.width, el.height, d.cornorRadius),
        false,
      );
    }
  }

  private getStrokeDashArray(el: BaseElementManager): object {
    if (!this.canHaveStrokeDashArray(el)) return {};

    switch (el.strokeStyle) {
      case "dashed":
        return { strokeDashArray: [8, 4] };
      case "dotted":
        return { strokeDashArray: [2, 4] };
      case "solid":
      default:
        return { strokeDashArray: [] };
    }
  }

  private getCornorRadius(el: RectangleElementManager) {
    if (el.type === "rectangle" || el.type === "frame") {
      return {
        rx: el.cornorRadius ?? 0,
        ry: el.cornorRadius ?? 0,
      };
    }
    return {};
  }

  private canHaveStrokeDashArray(el: BaseElementManager): boolean {
    return el.type !== "text" && el.type !== "sticky" && el.type !== "image";
  }

  private watchTextElement(el: TextElementManager, fabricObj: FabricObject) {
    const canvas = this.root.canvasManager.canvas;
    const textbox = fabricObj as Textbox;

    const styleDisposer = reaction(
      () => ({
        x: el.x,
        y: el.y,
        width: el.width,
        angle: el.angle,
        text: el.text,
        fontSize: el.fontSize,
        fontFamily: el.fontFamily,
        strokeColor: el.strokeColor,
        opacity: el.opacity,
        textAlign: el.textAlign,
        locked: el.locked,
      }),
      () => {
        if (!textbox.isEditing) {
          this.applyToFabric(el, fabricObj);
          canvas?.requestRenderAll();
        }
      },
    );

    const editingDisposer = reaction(
      () => el.isEditing,
      (isEditing) => {
        if (!isEditing) return;

        textbox.set({ selectable: true, evented: true });
        canvas?.setActiveObject(textbox);

        setTimeout(() => {
          textbox.enterEditing();
          textbox.selectAll();
          canvas?.requestRenderAll();
        }, 0);

        textbox.once("editing:exited", () => {
          el.exitTextEditing(textbox.text ?? "");
          if (el.isEmpty) {
            this.root.elementManager.removeById(el.id);
          } else {
            el.update({
              height: textbox.height ?? el.height,
            } as Partial<TextElementManager>);
            this.root.historyManager.snapshot();
          }
          if (!this.root.toolManager.toolLocked) {
            this.root.toolManager.setActiveTool("select");
          }
          canvas?.requestRenderAll();
        });
      },
      { fireImmediately: true },
    );

    this.elementDisposers.set(el.id, () => {
      styleDisposer();
      editingDisposer();
    });
  }

  private watchStickyElement(
    el: StickyElementManager,
    fabricObj: FabricObject,
  ) {
    const canvas = this.root.canvasManager.canvas;
    const stickyObj = fabricObj as StickyNoteObject;

    const styleDisposer = reaction(
      () => ({
        x: el.x,
        y: el.y,
        width: el.width,
        height: el.height,
        angle: el.angle,
        text: el.text,
        fillColor: el.fillColor,
        strokeColor: el.strokeColor,
        fontSize: el.fontSize,
        fontFamily: el.fontFamily,
        opacity: el.opacity,
        textAlign: el.textAlign,
        locked: el.locked,
      }),
      () => {
        if (!stickyObj.isEditing) {
          this.applyToFabric(el, fabricObj);
          canvas?.requestRenderAll();
        }
      },
    );

    const editingDisposer = reaction(
      () => el.isEditing,
      (isEditing) => {
        if (!isEditing) return;
        stickyObj.set({ selectable: true, evented: true });
        canvas?.setActiveObject(stickyObj);

        setTimeout(() => {
          stickyObj.enterEditing();
          stickyObj.selectAll();
          canvas?.requestRenderAll();
        }, 0);

        stickyObj.once("editing:exited", () => {
          el.exitTextEditing(stickyObj.text ?? "");
          el.update({
            height: Math.max(el.height, stickyObj.height ?? el.height),
          } as Partial<StickyElementManager>);
          this.root.historyManager.snapshot();
          if (!this.root.toolManager.toolLocked) {
            this.root.toolManager.setActiveTool("select");
          }
          canvas?.requestRenderAll();
        });
      },
      { fireImmediately: true },
    );

    this.elementDisposers.set(el.id, () => {
      styleDisposer();
      editingDisposer();
    });
  }

  private watchLineElement(el: LineElementManager, fabricObj: FabricObject) {
    const dGeom = reaction(
      () => ({ x1: el.x1, y1: el.y1, x2: el.x2, y2: el.y2 }),
      () => {
        this.applyToFabric(el, fabricObj);
        this.root.canvasManager.canvas?.requestRenderAll();
      },
    );

    const dStyle = reaction(
      () => ({
        stroke: el.strokeColor,
        strokeWidth: el.strokeWidth,
        opacity: el.opacity,
        strokeStyle: el.strokeStyle,
        locked: el.locked,
      }),
      () => {
        this.applyStyle(el, fabricObj);
        this.root.canvasManager.canvas?.requestRenderAll();
      },
    );

    this.elementDisposers.set(el.id, () => {
      dGeom();
      dStyle();
    });
  }

  private watchArrowElement(el: ArrowElementManager, fabricObj: FabricObject) {
    const geometryDisposer = reaction(
      () => ({
        x1: el.x1,
        y1: el.y1,
        x2: el.x2,
        y2: el.y2,
        sId: el.startBindingId,
        eId: el.endBindingId,
        startHead: el.startArrowhead,
        endHead: el.endArrowhead,
        routing: el.routing,
        sx: el.startBindingId ? this.root.elementManager.get(el.startBindingId)?.x : null,
        sy: el.startBindingId ? this.root.elementManager.get(el.startBindingId)?.y : null,
        sw: el.startBindingId ? this.root.elementManager.get(el.startBindingId)?.width : null,
        sh: el.startBindingId ? this.root.elementManager.get(el.startBindingId)?.height : null,
        ex: el.endBindingId ? this.root.elementManager.get(el.endBindingId)?.x : null,
        ey: el.endBindingId ? this.root.elementManager.get(el.endBindingId)?.y : null,
        ew: el.endBindingId ? this.root.elementManager.get(el.endBindingId)?.width : null,
        eh: el.endBindingId ? this.root.elementManager.get(el.endBindingId)?.height : null,
      }),
      () => {
        this.applyToFabric(el, fabricObj);
        fabricObj.set({ dirty: true });
        this.root.canvasManager.canvas?.requestRenderAll();
      },
    );

    const styleDisposer = reaction(
      () => ({
        stroke: el.strokeColor,
        strokeWidth: el.strokeWidth,
        opacity: el.opacity,
        strokeStyle: el.strokeStyle,
        locked: el.locked,
        label: el.label,
        fontSize: el.fontSize,
        fontFamily: el.fontFamily,
      }),
      () => {
        this.applyToFabric(el, fabricObj);
        fabricObj.set({ dirty: true });
        this.root.canvasManager.canvas?.requestRenderAll();
      },
    );

    this.elementDisposers.set(el.id, () => {
      geometryDisposer();
      styleDisposer();
    });
  }

  private createFabricObject(el: BaseElementManager): FabricObject | null {
    const common = this.commonFabricCreateOptions(el);

    let obj: FabricObject;
    switch (el.type) {
      case "rectangle":
        obj = new Rect(common);
        this.attachShapeLabelRender(obj, el.id);
        break;
      case "frame":
        obj = new Rect(common);
        this.attachFrameLabelRender(obj, el.id);
        break;
      case "circle":
        obj = new Ellipse(common);
        this.attachShapeLabelRender(obj, el.id);
        break;
      case "diamond": {
        const d = el as DiamonElementManager;
        obj = new Path(
          this.buildDiamondPath(el.width, el.height, d.cornorRadius),
          common,
        );
        this.attachShapeLabelRender(obj, el.id);
        break;
      }
      case "line": {
        const l = el as LineElementManager;
        obj = new Path(
          `M ${l.x1} ${l.y1} L ${l.x2} ${l.y2}`,
          { ...common, fill: "", hasBorders: false, perPixelTargetFind: true, strokeLineCap: "round" },
        );
        break;
      }
      case "arrow": {
        const [x1, y1, x2, y2] = this.resolveArrowEndpoints(
          el as ArrowElementManager,
        );
        const a = el as ArrowElementManager;
        const { path } = this.buildArrowPath(
          x1,
          y1,
          x2,
          y2,
          a.startArrowhead,
          a.endArrowhead,
          a.routing,
        );
        obj = new Path(path, { ...common, fill: "" });
        this.attachArrowLabelRender(obj, el.id);
        break;
      }
      case "draw":
        obj = new Path(
          (el as DrawElementManager).pathData as ConstructorParameters<typeof Path>[0],
          common,
        );
        break;
      case "text":
        obj = new Textbox((el as TextElementManager).text, common);
        break;
      case "sticky": {
        const s = el as StickyElementManager;
        obj = new StickyNoteObject(s.text, {
          ...common,
          width: Math.max(s.width, 100),
          stickyMinHeight: Math.max(s.height, 80),
          stickyColor: s.fillColor,
          fill: s.strokeColor || "#1e1e1e",
          fontSize: s.fontSize,
          fontFamily: s.fontFamily,
          textAlign: s.textAlign,
        });
        break;
      }
      default:
        return null;
    }

    this.applyToFabric(el, obj);
    return obj;
  }

  private commonFabricCreateOptions(el: BaseElementManager) {
    const isSelect =
      this.root.toolManager.activeTool === "select" &&
      !this.root.canvasManager.isSpacePanning;

    let common: Record<string, unknown> = {
      originX: "left",
      originY: "top",
      selectable: isSelect && !el.locked,
      evented: isSelect,
      ...this.getStrokeDashArray(el),
    };

    if (el.type === "text") {
      common = { ...common, ...this.commonFabricTextCreateOptions(el) };
    }
    if (el.type === "arrow" || el.type === "line") {
      common = {
        ...common,
        ...this.commonFabricArrowCreateOptions(el),
      };
    }
    if (el.type === "rectangle" || el.type === "diamond" || el.type === "frame") {
      common = {
        ...common,
        ...this.commonFabricRectAndDiamondOptions(
          el as RectangleElementManager | DiamonElementManager,
        ),
      };
    }

    return common;
  }

  private commonFabricRectAndDiamondOptions(
    el: RectangleElementManager | DiamonElementManager,
  ) {
    return {
      rx: el.cornorRadius ?? 0,
      ry: el.cornorRadius ?? 0,
    };
  }

  private commonFabricTextCreateOptions(el: BaseElementManager) {
    return {
      originX: "left",
      originY: "top",
      splitByGrapheme: false,
      breakWords: false,
      lockScalingY: true,
      width: Math.max(el.width, 20),
      minWidth: 10,
      fontSize: el.fontSize,
      fontFamily: el.fontFamily,
      textAlign: el.textAlign,
    };
  }

  private commonFabricArrowCreateOptions(el: BaseElementManager) {
    return {
      hasBorders: false,
      strokeWidth: Math.max(el.strokeWidth, 2),
      strokeLineCap: "round",
      strokeLineJoin: "round",
      perPixelTargetFind: true,
    };
  }

  beginEdit(id: string) {
    const obj = this.fabricMap.get(id);
    const canvas = this.root.canvasManager.canvas;
    if (!(obj instanceof Textbox) || !canvas) return;
    canvas.setActiveObject(obj);
    obj.enterEditing();
    obj.selectAll();
    canvas.requestRenderAll();
  }

  private buildDiamondPath(
    width: number,
    height: number,
    radius: number = 0,
  ): string {
    const w = Math.max(width, 1);
    const h = Math.max(height, 1);
    const points = [
      { x: w / 2, y: 0 },
      { x: w, y: h / 2 },
      { x: w / 2, y: h },
      { x: 0, y: h / 2 },
    ];

    if (radius <= 0) {
      return (
        `M ${points[0].x} ${points[0].y} ` +
        `L ${points[1].x} ${points[1].y} ` +
        `L ${points[2].x} ${points[2].y} ` +
        `L ${points[3].x} ${points[3].y} Z`
      );
    }

    const maxRadius = Math.min(w, h) / 4;
    const r = Math.min(radius, maxRadius);
    const path: string[] = [];
    const n = points.length;

    for (let i = 0; i < n; i++) {
      const curr = points[i];
      const prev = points[(i - 1 + n) % n];
      const next = points[(i + 1) % n];
      const fromPrev = this.offsetTowards(curr, prev, r);
      const toNext = this.offsetTowards(curr, next, r);
      if (i === 0) {
        path.push(`M ${fromPrev.x} ${fromPrev.y}`);
      } else {
        path.push(`L ${fromPrev.x} ${fromPrev.y}`);
      }
      path.push(`Q ${curr.x} ${curr.y} ${toNext.x} ${toNext.y}`);
    }

    path.push("Z");
    return path.join(" ");
  }

  private offsetTowards(
    from: { x: number; y: number },
    to: { x: number; y: number },
    distance: number,
  ) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len === 0) return { x: from.x, y: from.y };
    const ratio = distance / len;
    return { x: from.x + dx * ratio, y: from.y + dy * ratio };
  }

  private buildArrowHeadPath(
    tipX: number,
    tipY: number,
    angle: number,
    headType: ArrowHeadType,
  ): string {
    if (headType === "none") return "";
    if (headType === "arrow") {
      const head = 14;
      const spread = Math.PI / 7;
      const bx1 = tipX - head * Math.cos(angle - spread);
      const by1 = tipY - head * Math.sin(angle - spread);
      const bx2 = tipX - head * Math.cos(angle + spread);
      const by2 = tipY - head * Math.sin(angle + spread);
      return `M ${bx1} ${by1} L ${tipX} ${tipY} L ${bx2} ${by2}`;
    }
    if (headType === "bar") {
      const half = 8;
      const perp = angle + Math.PI / 2;
      const px1 = tipX + half * Math.cos(perp);
      const py1 = tipY + half * Math.sin(perp);
      const px2 = tipX - half * Math.cos(perp);
      const py2 = tipY - half * Math.sin(perp);
      return `M ${px1} ${py1} L ${px2} ${py2}`;
    }
    // dot
    const r = 4.5;
    return `M ${tipX + r} ${tipY} A ${r} ${r} 0 1 0 ${tipX - r} ${tipY} A ${r} ${r} 0 1 0 ${tipX + r} ${tipY}`;
  }

  private buildArrowPath(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    startHead: ArrowHeadType,
    endHead: ArrowHeadType,
    routing: ArrowRouting = "straight",
  ): { path: string; midX: number; midY: number } {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);

    let shaft = `M ${x1} ${y1} L ${x2} ${y2}`;
    let startAngle = Math.atan2(dy, dx) + Math.PI;
    let endAngle = Math.atan2(dy, dx);
    let midX = (x1 + x2) / 2;
    let midY = (y1 + y2) / 2;

    if (routing === "curved" && dist > 8) {
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const nx = -dy / dist;
      const ny = dx / dist;
      const offset = Math.min(72, dist * 0.24);
      const cx = mx + nx * offset;
      const cy = my + ny * offset;
      shaft = `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
      startAngle = Math.atan2(y1 - cy, x1 - cx);
      endAngle = Math.atan2(y2 - cy, x2 - cx);
      midX = 0.25 * x1 + 0.5 * cx + 0.25 * x2;
      midY = 0.25 * y1 + 0.5 * cy + 0.25 * y2;
    } else if (routing === "elbow" && dist > 8) {
      if (Math.abs(dx) >= Math.abs(dy)) {
        const mx = (x1 + x2) / 2;
        shaft = `M ${x1} ${y1} L ${mx} ${y1} L ${mx} ${y2} L ${x2} ${y2}`;
        startAngle = dx >= 0 ? Math.PI : 0;
        endAngle = dx >= 0 ? 0 : Math.PI;
        midX = mx;
        midY = (y1 + y2) / 2;
      } else {
        const my = (y1 + y2) / 2;
        shaft = `M ${x1} ${y1} L ${x1} ${my} L ${x2} ${my} L ${x2} ${y2}`;
        startAngle = dy >= 0 ? -Math.PI / 2 : Math.PI / 2;
        endAngle = dy >= 0 ? Math.PI / 2 : -Math.PI / 2;
        midX = (x1 + x2) / 2;
        midY = my;
      }
    }

    const parts = [shaft];
    const startMarkup = this.buildArrowHeadPath(x1, y1, startAngle, startHead);
    const endMarkup = this.buildArrowHeadPath(x2, y2, endAngle, endHead);
    if (startMarkup) parts.push(startMarkup);
    if (endMarkup) parts.push(endMarkup);
    return { path: parts.join(" "), midX, midY };
  }

  private resolveArrowEndpoints(
    a: ArrowElementManager,
  ): [number, number, number, number] {
    let { x1, y1, x2, y2 } = a;
    const startObj = a.startBindingId
      ? this.fabricMap.get(a.startBindingId)
      : undefined;
    const endObj = a.endBindingId
      ? this.fabricMap.get(a.endBindingId)
      : undefined;
    if (startObj) [x1, y1] = this.edgePoint(startObj, x2, y2);
    if (endObj) [x2, y2] = this.edgePoint(endObj, x1, y1);
    return [x1, y1, x2, y2];
  }

  private edgePoint(
    obj: FabricObject,
    tx: number,
    ty: number,
  ): [number, number] {
    const c = obj.getCenterPoint();
    const hw = obj.getScaledWidth() / 2;
    const hh = obj.getScaledHeight() / 2;
    const dx = tx - c.x;
    const dy = ty - c.y;
    if ((dx === 0 && dy === 0) || hw === 0 || hh === 0) return [c.x, c.y];
    const t = Math.min(hw / Math.abs(dx), hh / Math.abs(dy));
    return [c.x + dx * t, c.y + dy * t];
  }

  elementIdAt(x: number, y: number, excludeId?: string): string | null {
    const canvas = this.root.canvasManager.canvas;
    if (!canvas) return null;
    const point = new Point(x, y);
    const objects = canvas.getObjects();
    for (let i = objects.length - 1; i >= 0; i--) {
      const obj = objects[i];
      const id = (obj as FabricWithMeta).elementId;
      if (!id || id === excludeId) continue;
      const target = this.root.elementManager.get(id);
      if (!target || target.type === "arrow" || target.type === "line" || target.type === "frame") continue;
      if (obj.containsPoint(point)) return id;
    }
    return null;
  }

  private applyToFabric(el: BaseElementManager, obj: FabricObject) {
    const isSelect =
      this.root.toolManager.activeTool === "select" &&
      !this.root.canvasManager.isSpacePanning;

    obj.set({
      selectable: isSelect && !el.locked,
      evented: isSelect,
    });

    if (el.type === "image") {
      const imgObj = obj as FabricImage;
      const natW = imgObj.width || (el as ImageElementManager).naturalWidth || 1;
      const natH = imgObj.height || (el as ImageElementManager).naturalHeight || 1;
      imgObj.set({
        left: el.x,
        top: el.y,
        scaleX: el.width / natW,
        scaleY: el.height / natH,
        angle: el.angle,
        opacity: el.opacity,
      });
      imgObj.setCoords();
      return;
    }

    if (el.type === "sticky") {
      const s = el as StickyElementManager;
      const stickyObj = obj as StickyNoteObject;
      stickyObj.stickyColor = s.fillColor;
      stickyObj.stickyMinHeight = Math.max(s.height, 80);
      stickyObj.set({
        text: s.text,
        fontSize: s.fontSize,
        fontFamily: s.fontFamily,
        fill: s.strokeColor || "#1e1e1e",
        strokeWidth: 0,
        left: s.x,
        top: s.y,
        width: Math.max(s.width, 100),
        angle: s.angle,
        opacity: s.opacity,
        textAlign: s.textAlign,
      });
      stickyObj.initDimensions();
      stickyObj.setCoords();
      return;
    }

    if (el.type === "text") {
      const t = el as TextElementManager;
      obj.set({
        text: t.text,
        fontSize: t.fontSize,
        fontFamily: t.fontFamily,
        fill: el.strokeColor || "#000000",
        left: el.x,
        top: el.y,
        angle: el.angle,
        opacity: el.opacity,
        strokeWidth: 0,
        ...(t.autoWidth ? {} : { width: el.width }),
        textAlign: el.textAlign,
      });
      obj.setCoords();
      return;
    }

    if (el.type === "arrow") {
      const a = el as ArrowElementManager;
      const [x1, y1, x2, y2] = this.resolveArrowEndpoints(a);
      const { path: pathStr, midX, midY } = this.buildArrowPath(
        x1,
        y1,
        x2,
        y2,
        a.startArrowhead,
        a.endArrowhead,
        a.routing,
      );
      const pathObj = obj as Path;
      pathObj.set({
        stroke: el.strokeColor,
        strokeWidth: el.strokeWidth,
        opacity: el.opacity,
        fill: "",
        scaleX: 1,
        scaleY: 1,
        angle: 0,
        ...this.getStrokeDashArray(el),
      });
      pathObj._setPath(pathStr, true);
      (pathObj as FabricWithMeta)._endpointsLocal = {
        x1: x1 - pathObj.pathOffset.x,
        y1: y1 - pathObj.pathOffset.y,
        x2: x2 - pathObj.pathOffset.x,
        y2: y2 - pathObj.pathOffset.y,
      };
      (pathObj as FabricWithMeta)._arrowMidLocal = {
        x: midX - pathObj.pathOffset.x,
        y: midY - pathObj.pathOffset.y,
      };
      pathObj.setCoords();
      return;
    }

    if (el.type === "line") {
      const l = el as LineElementManager;
      const pathStr = `M ${l.x1} ${l.y1} L ${l.x2} ${l.y2}`;
      const pathObj = obj as Path;
      pathObj.set({
        stroke: el.strokeColor,
        strokeWidth: el.strokeWidth,
        opacity: el.opacity,
        fill: "",
        scaleX: 1,
        scaleY: 1,
        angle: 0,
        ...this.getStrokeDashArray(el),
      });
      pathObj._setPath(pathStr, true);
      (pathObj as FabricWithMeta)._endpointsLocal = {
        x1: l.x1 - pathObj.pathOffset.x,
        y1: l.y1 - pathObj.pathOffset.y,
        x2: l.x2 - pathObj.pathOffset.x,
        y2: l.y2 - pathObj.pathOffset.y,
      };
      pathObj.setCoords();
      return;
    }

    obj.set({
      stroke: el.strokeColor,
      fill: el.fillColor,
      strokeWidth: el.strokeWidth,
      opacity: el.opacity,
      angle: el.angle,
      ...this.getStrokeDashArray(el),
      ...this.getCornorRadius(el as RectangleElementManager),
    });

    if (obj instanceof Ellipse) {
      obj.set({ rx: el.width / 2, ry: el.height / 2 });
    } else if (el.type === "diamond") {
      const d = el as DiamonElementManager;
      (obj as Path)._setPath(
        this.buildDiamondPath(el.width, el.height, d.cornorRadius),
        false,
      );
      obj.set({ left: el.x, top: el.y });
      obj.setCoords();
      return;
    } else if (el.type === "draw") {
      const drawEl = el as DrawElementManager;
      obj.set({
        left: el.x,
        top: el.y,
        scaleX: drawEl.scaleX,
        scaleY: drawEl.scaleY,
        fill: "",
      });
      obj.setCoords();
      return;
    } else {
      obj.set({ width: el.width, height: el.height });
    }

    obj.set({ left: el.x, top: el.y });
    obj.setCoords();
  }

  stop() {
    this.disposeReaction?.();
    this.disposeReaction = null;
    this.elementDisposers.forEach((d) => d());
    this.elementDisposers.clear();
    const canvas = this.root.canvasManager.canvas;
    canvas?.off("object:modified", this.handleObjectModified);
    canvas?.off("path:created", this.handlePathCreated);
    canvas?.off("text:changed", this.handleTextChanged);
    canvas?.off("selection:created", this.handleSelectionCreated);
    canvas?.off("selection:updated", this.handleSelectionCreated);
    canvas?.off("selection:cleared", this.handleSelectionCleared);
    this.fabricMap.clear();
    this.elementModelMap.clear();
    this.loadingImageIds.clear();
  }

  private wrapTextLines(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number,
  ): string[] {
    const paragraphs = text.split("\n");
    const lines: string[] = [];
    for (const para of paragraphs) {
      if (!para) {
        lines.push("");
        continue;
      }
      const words = para.split(" ");
      let current = "";
      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (ctx.measureText(candidate).width <= maxWidth || !current) {
          current = candidate;
        } else {
          lines.push(current);
          current = word;
        }
      }
      if (current) lines.push(current);
    }
    return lines;
  }

  private attachShapeLabelRender(obj: FabricObject, elementId: string) {
    const target = obj as FabricObject & {
      _render: (ctx: CanvasRenderingContext2D) => void;
      _toSVG: () => string[];
    };
    const origRender = target._render.bind(obj);
    target._render = (ctx: CanvasRenderingContext2D) => {
      origRender(ctx);
      const el = this.root.elementManager.get(elementId);
      const label = el?.label?.trim();
      if (!el || !label) return;

      const fontSize = Math.max(12, Math.min(el.fontSize || 18, 42));
      const lineHeight = fontSize * 1.25;
      const maxWidth = Math.max(24, (el.width || 60) - 20);

      ctx.save();
      ctx.font = `500 ${fontSize}px ${el.fontFamily || "Inter, sans-serif"}`;
      ctx.fillStyle = el.strokeColor || "#1e1e1e";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const lines = this.wrapTextLines(ctx, label, maxWidth);
      const startY = -((lines.length - 1) * lineHeight) / 2;
      lines.forEach((line, idx) => {
        ctx.fillText(line, 0, startY + idx * lineHeight, maxWidth);
      });
      ctx.restore();
    };

    const origToSvg = target._toSVG.bind(obj);
    target._toSVG = () => {
      const base = origToSvg();
      const el = this.root.elementManager.get(elementId);
      const label = el?.label?.trim();
      if (!el || !label) return base;
      const fontSize = Math.max(12, Math.min(el.fontSize || 18, 42));
      const escaped = label
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
      base.push(
        `<text x="0" y="0" text-anchor="middle" dominant-baseline="central" font-size="${fontSize}" fill="${el.strokeColor || "#1e1e1e"}">${escaped}</text>`,
      );
      return base;
    };
  }

  private attachFrameLabelRender(obj: FabricObject, elementId: string) {
    const target = obj as FabricObject & {
      _render: (ctx: CanvasRenderingContext2D) => void;
      _toSVG: () => string[];
    };
    const origRender = target._render.bind(obj);
    target._render = (ctx: CanvasRenderingContext2D) => {
      origRender(ctx);
      const el = this.root.elementManager.get(elementId);
      const title = (el?.label ?? "Frame").trim() || "Frame";
      if (!el) return;

      const w = obj.width ?? el.width;
      const h = obj.height ?? el.height;
      ctx.save();
      ctx.font = `600 12px Inter, sans-serif`;
      const textWidth = Math.min(ctx.measureText(title).width, Math.max(40, w - 24));
      const pillW = textWidth + 16;
      const pillH = 22;
      const px = -w / 2 + 10;
      const py = -h / 2 + 8;

      ctx.fillStyle = el.strokeColor || "#64748b";
      ctx.beginPath();
      ctx.roundRect(px, py, pillW, pillH, 6);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(title, px + 8, py + pillH / 2 + 0.5, Math.max(24, w - 40));
      ctx.restore();
    };

    const origToSvg = target._toSVG.bind(obj);
    target._toSVG = () => {
      const base = origToSvg();
      const el = this.root.elementManager.get(elementId);
      if (!el) return base;
      const title = (el.label ?? "Frame").trim() || "Frame";
      const escaped = title
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
      base.push(
        `<text x="${-el.width / 2 + 16}" y="${-el.height / 2 + 22}" font-size="12" font-weight="600" fill="${el.strokeColor || "#64748b"}">${escaped}</text>`,
      );
      return base;
    };
  }

  private attachArrowLabelRender(obj: FabricObject, elementId: string) {
    const target = obj as FabricWithMeta & {
      _render: (ctx: CanvasRenderingContext2D) => void;
    };
    const origRender = target._render.bind(obj);
    target._render = (ctx: CanvasRenderingContext2D) => {
      origRender(ctx);
      const el = this.root.elementManager.get(elementId);
      const label = el?.label?.trim();
      const mid = target._arrowMidLocal;
      if (!el || !label || !mid) return;

      const fontSize = Math.max(12, Math.min(el.fontSize || 14, 24));
      ctx.save();
      ctx.font = `500 ${fontSize}px ${el.fontFamily || "Inter, sans-serif"}`;
      const metrics = ctx.measureText(label);
      const padX = 8;
      const padY = 4;
      const pillW = metrics.width + padX * 2;
      const pillH = fontSize + padY * 2;

      ctx.fillStyle = this.root.canvasManager.canvasBackground || "#fcfaf7";
      ctx.beginPath();
      ctx.roundRect(mid.x - pillW / 2, mid.y - pillH / 2, pillW, pillH, 6);
      ctx.fill();

      ctx.fillStyle = el.strokeColor || "#1e1e1e";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, mid.x, mid.y + 0.5);
      ctx.restore();
    };
  }

  applyGlobalFabricDefaults() {
    InteractiveFabricObject.ownDefaults = {
      ...InteractiveFabricObject.ownDefaults,
      borderColor: "#00A190",
      borderDashArray: [4, 3],
      borderScaleFactor: 1.5,
      cornerColor: "#ffffff",
      cornerStrokeColor: "#00A190",
      cornerStyle: "circle",
      cornerSize: 10,
      padding: 8,
      transparentCorners: false,
    };
  }
}
