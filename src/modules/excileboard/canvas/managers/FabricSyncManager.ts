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
import type { ArrowElementManager } from "../../elements/managers/ArrowElementManager";
import type { BaseElementManager } from "../../elements/managers/BaseElementManager";
import type { DiamonElementManager } from "../../elements/managers/DiamondElementManager";
import { DrawElementManager } from "../../elements/managers/DrawElementManager";
import type { FrameElementManager } from "../../elements/managers/FrameElementManager";
import type { ImageElementManager } from "../../elements/managers/ImageElementManager";
import type { LineElementManager } from "../../elements/managers/LineElementManager";
import type { RectangleElementManager } from "../../elements/managers/RectangleElementManager";
import type { StickyElementManager } from "../../elements/managers/StickyElementManager";
import type { TableElementManager } from "../../elements/managers/TableElementManager";
import type { TextElementManager } from "../../elements/managers/TextElementManager";
import { StickyNoteObject } from "../objects/StickyNoteObject";
import {
  buildFillPatternPath,
  buildRoughDiamondPaths,
  buildRoughEllipsePaths,
  buildRoughLinePath,
  buildRoughRectPaths,
} from "../rough/roughEngine";
import {
  buildSmartConnectorGeometry,
  resolveBoundEndpoint,
  type BindingSide,
  type ShapeGeometryInfo,
  type SmartConnectorResult,
} from "../connectors/smartConnectorEngine";

interface EndpointsLocal {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

type FabricWithMeta = FabricObject & {
  elementId?: string;
  _endpointsLocal?: EndpointsLocal;
  _waypointsLocal?: Array<{ x: number; y: number }>;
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

    // Expand selection to include group members sharing outermost groupId
    const expanded = new Set<string>(ids);
    const groupIdsToExpand = new Set<string>();
    for (const id of ids) {
      const el = this.root.elementManager.get(id);
      const outerGroup = el?.groupIds?.[el.groupIds.length - 1];
      if (outerGroup) groupIdsToExpand.add(outerGroup);
    }

    if (groupIdsToExpand.size > 0) {
      for (const el of this.root.elementManager.all) {
        if (el.locked || el.hidden) continue;
        const outerGroup = el.groupIds[el.groupIds.length - 1];
        if (outerGroup && groupIdsToExpand.has(outerGroup)) {
          expanded.add(el.id);
        }
      }
    }

    const finalIds = Array.from(expanded);
    this.root.selectionManager.setSelectedIds(finalIds);
    if (finalIds.length > ids.length) {
      setTimeout(() => this.selectFabricObjects(finalIds), 0);
    }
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
        const wpLocal = (obj as FabricWithMeta)._waypointsLocal;
        const nextWaypoints = wpLocal
          ? wpLocal.map((pt) => {
              const transformed = util.transformPoint(new Point(pt.x, pt.y), m);
              return { x: transformed.x, y: transformed.y };
            })
          : [];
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
          a.setWaypoints(nextWaypoints);
          a.setEndpoints(s1.x, s1.y, s2.x, s2.y);
        } else {
          const l = el as LineElementManager;
          l.setWaypoints(nextWaypoints);
          l.setEndpoints(s1.x, s1.y, s2.x, s2.y);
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

    const isHighlighter = this.root.toolManager.activeTool === "highlighter";
    const { strokeColor, strokeWidth, strokeStyle, opacity } =
      this.root.styleManager;
    const effectiveColor = isHighlighter
      ? strokeColor === "#1e1e1e"
        ? "#f59f00"
        : strokeColor
      : strokeColor;
    const el = new DrawElementManager(
      path.left ?? 0,
      path.top ?? 0,
      path.width ?? 0,
      path.height ?? 0,
      {
        strokeColor: effectiveColor,
        strokeWidth: isHighlighter ? Math.max(16, strokeWidth * 4) : strokeWidth,
        strokeStyle: isHighlighter ? "solid" : strokeStyle,
        opacity: isHighlighter ? 0.35 : opacity,
      },
    );
    el.isHighlighter = isHighlighter;
    el.pathData = path.path as unknown[];
    if (isHighlighter) {
      this.root.elementManager.addToBack(el);
    } else {
      this.root.elementManager.add(el);
    }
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
        flipX: el.flipX,
        flipY: el.flipY,
        scaleX: el.type === "draw" ? (el as DrawElementManager).scaleX : 1,
        scaleY: el.type === "draw" ? (el as DrawElementManager).scaleY : 1,
        cropX: el.type === "image" ? (el as ImageElementManager).cropX : 0,
        cropY: el.type === "image" ? (el as ImageElementManager).cropY : 0,
        cropW: el.type === "image" ? (el as ImageElementManager).cropW : 1,
        cropH: el.type === "image" ? (el as ImageElementManager).cropH : 1,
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
        fillStyle: el.fillStyle,
        roughness: el.roughness,
        seed: el.seed,
        strokeWidth: el.strokeWidth,
        strokeStyle: el.strokeStyle,
        opacity: el.opacity,
        locked: el.locked,
        hidden: el.hidden,
        label: el.label,
        fontSize: el.fontSize,
        fontFamily: el.fontFamily,
        fontBold: el.fontBold,
        fontItalic: el.fontItalic,
        fontUnderline: el.fontUnderline,
        verticalAlign: el.verticalAlign,
        textAlign: el.textAlign,
        tableKey:
          el.type === "table"
            ? (() => {
                const t = el as TableElementManager;
                return `${t.rows}x${t.cols}|${t.headerRow ? 1 : 0}|${t.cells
                  .map((r) => r.join("\u0001"))
                  .join("\u0002")}`;
              })()
            : "",
        cornorRadius:
          el.type === "rectangle" ||
          el.type === "diamond" ||
          el.type === "frame" ||
          el.type === "image"
            ? (el as RectangleElementManager | DiamonElementManager | FrameElementManager | ImageElementManager).cornorRadius
            : undefined,
      }),
      () => {
        if (el.type === "image") {
          this.applyToFabric(el, fabricObj);
        } else {
          this.applyStyle(el, fabricObj);
        }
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
    const isInteractive = isSelect && !el.hidden;

    if (el.type === "image") {
      obj.set({
        opacity: el.opacity,
        visible: !el.hidden,
        selectable: isInteractive && !el.locked,
        evented: isInteractive,
      });
      return;
    }

    obj.set({
      stroke: el.strokeColor,
      fill: el.type === "draw" || el.type === "arrow" ? "" : el.fillColor,
      strokeWidth: el.strokeWidth,
      opacity: el.opacity,
      visible: !el.hidden,
      selectable: isInteractive && !el.locked,
      evented: isInteractive,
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
        fontBold: el.fontBold,
        fontItalic: el.fontItalic,
        fontUnderline: el.fontUnderline,
        locked: el.locked,
        hidden: el.hidden,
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
        fontBold: el.fontBold,
        fontItalic: el.fontItalic,
        fontUnderline: el.fontUnderline,
        locked: el.locked,
        hidden: el.hidden,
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
      () => ({
        x1: el.x1,
        y1: el.y1,
        x2: el.x2,
        y2: el.y2,
        waypoints: el.waypoints.map((p) => `${p.x},${p.y}`).join("|"),
      }),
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
        roughness: el.roughness,
        seed: el.seed,
        locked: el.locked,
        hidden: el.hidden,
      }),
      () => {
        this.applyToFabric(el, fabricObj);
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
        roughness: el.roughness,
        seed: el.seed,
        curveOffset: el.curveOffset,
        elbowOffset: el.elbowOffset,
        startAnchor: el.startAnchor
          ? `${el.startAnchor.x},${el.startAnchor.y},${el.startAnchor.side}`
          : "",
        endAnchor: el.endAnchor
          ? `${el.endAnchor.x},${el.endAnchor.y},${el.endAnchor.side}`
          : "",
        waypoints: el.waypoints.map((p) => `${p.x},${p.y}`).join("|"),
        sx: el.startBindingId ? this.root.elementManager.get(el.startBindingId)?.x : null,
        sy: el.startBindingId ? this.root.elementManager.get(el.startBindingId)?.y : null,
        sw: el.startBindingId ? this.root.elementManager.get(el.startBindingId)?.width : null,
        sh: el.startBindingId ? this.root.elementManager.get(el.startBindingId)?.height : null,
        sa: el.startBindingId ? this.root.elementManager.get(el.startBindingId)?.angle : null,
        ex: el.endBindingId ? this.root.elementManager.get(el.endBindingId)?.x : null,
        ey: el.endBindingId ? this.root.elementManager.get(el.endBindingId)?.y : null,
        ew: el.endBindingId ? this.root.elementManager.get(el.endBindingId)?.width : null,
        eh: el.endBindingId ? this.root.elementManager.get(el.endBindingId)?.height : null,
        ea: el.endBindingId ? this.root.elementManager.get(el.endBindingId)?.angle : null,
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
        hidden: el.hidden,
        label: el.label,
        fontSize: el.fontSize,
        fontFamily: el.fontFamily,
        fontBold: el.fontBold,
        fontItalic: el.fontItalic,
        fontUnderline: el.fontUnderline,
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
        const linePath = this.buildLinePath(l);
        obj = new Path(
          linePath,
          { ...common, fill: "", hasBorders: false, perPixelTargetFind: true, strokeLineCap: "round" },
        );
        break;
      }
      case "arrow": {
        const a = el as ArrowElementManager;
        const resolved = this.getResolvedArrowState(a);
        obj = new Path(resolved.geom.path, { ...common, fill: "" });
        this.attachArrowLabelRender(obj, el.id);
        break;
      }
      case "table":
        obj = new Rect(common);
        this.attachTableRender(obj, el.id);
        break;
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
      hasControls: false,
      lockScalingX: true,
      lockScalingY: true,
      lockRotation: true,
      padding: 6,
      strokeWidth: Math.max(el.strokeWidth, 2),
      strokeLineCap: "round",
      strokeLineJoin: "round",
      perPixelTargetFind: true,
      targetFindTolerance: 14,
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

  private buildLinePath(l: LineElementManager): string {
    const pts = [{ x: l.x1, y: l.y1 }, ...l.waypoints, { x: l.x2, y: l.y2 }];
    if (l.roughness > 0) {
      const segs: string[] = [];
      for (let i = 0; i < pts.length - 1; i++) {
        segs.push(
          buildRoughLinePath(
            pts[i].x,
            pts[i].y,
            pts[i + 1].x,
            pts[i + 1].y,
            l.seed + i * 17,
            l.roughness,
          ),
        );
      }
      return segs.join(" ");
    }
    return [
      `M ${pts[0].x} ${pts[0].y}`,
      ...pts.slice(1).map((p) => `L ${p.x} ${p.y}`),
    ].join(" ");
  }

  private getLiveShapeGeometry(bindingId: string | null): ShapeGeometryInfo | null {
    if (!bindingId) return null;
    const model = this.root.elementManager.get(bindingId);
    if (!model) return null;
    const fabricObj = this.fabricMap.get(bindingId);
    if (fabricObj) {
      const center = fabricObj.getCenterPoint();
      const w = Math.max(2, fabricObj.getScaledWidth());
      const h = Math.max(2, fabricObj.getScaledHeight());
      return {
        type: model.type,
        x: center.x - w / 2,
        y: center.y - h / 2,
        width: w,
        height: h,
        angle: fabricObj.angle ?? model.angle,
      };
    }
    const b = model.getBounds();
    return {
      type: model.type,
      x: b.x,
      y: b.y,
      width: b.width,
      height: b.height,
      angle: model.angle,
    };
  }

  getResolvedArrowState(a: ArrowElementManager): {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    startSide: BindingSide;
    endSide: BindingSide;
    geom: SmartConnectorResult;
  } {
    let x1 = a.x1;
    let y1 = a.y1;
    let x2 = a.x2;
    let y2 = a.y2;
    let startSide: BindingSide = a.startAnchor?.side ?? "auto";
    let endSide: BindingSide = a.endAnchor?.side ?? "auto";

    const startShape = this.getLiveShapeGeometry(a.startBindingId);
    const endShape = this.getLiveShapeGeometry(a.endBindingId);

    const startAimX =
      a.waypoints.length > 0
        ? a.waypoints[0].x
        : endShape
          ? endShape.x + endShape.width / 2
          : x2;
    const startAimY =
      a.waypoints.length > 0
        ? a.waypoints[0].y
        : endShape
          ? endShape.y + endShape.height / 2
          : y2;

    if (startShape) {
      const res = resolveBoundEndpoint(
        startShape,
        startAimX,
        startAimY,
        a.startAnchor,
        4,
      );
      x1 = res.x;
      y1 = res.y;
      startSide = res.side;
    }

    const endAimX =
      a.waypoints.length > 0
        ? a.waypoints[a.waypoints.length - 1].x
        : x1;
    const endAimY =
      a.waypoints.length > 0
        ? a.waypoints[a.waypoints.length - 1].y
        : y1;

    if (endShape) {
      const res = resolveBoundEndpoint(
        endShape,
        endAimX,
        endAimY,
        a.endAnchor,
        4,
      );
      x2 = res.x;
      y2 = res.y;
      endSide = res.side;
    }

    const geom = buildSmartConnectorGeometry({
      x1,
      y1,
      x2,
      y2,
      startHead: a.startArrowhead,
      endHead: a.endArrowhead,
      routing: a.routing,
      seed: a.seed,
      roughness: a.roughness,
      waypoints: a.waypoints,
      curveOffset: a.curveOffset,
      elbowOffset: a.elbowOffset,
      startSide,
      endSide,
    });

    return { x1, y1, x2, y2, startSide, endSide, geom };
  }

  refreshArrowsBoundTo(targetIds: Set<string>) {
    if (targetIds.size === 0) return;
    let updated = false;
    for (const el of this.root.elementManager.all) {
      if (el.type !== "arrow") continue;
      const a = el as ArrowElementManager;
      if (
        (a.startBindingId && targetIds.has(a.startBindingId)) ||
        (a.endBindingId && targetIds.has(a.endBindingId))
      ) {
        const obj = this.fabricMap.get(a.id);
        if (obj) {
          this.applyToFabric(a, obj);
          obj.set({ dirty: true });
          updated = true;
        }
      }
    }
    if (updated) {
      this.root.canvasManager.canvas?.requestRenderAll();
    }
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

    const isInteractive = isSelect && !el.hidden;

    obj.set({
      visible: !el.hidden,
      selectable: isInteractive && !el.locked,
      evented: isInteractive,
    });

    if (el.type === "image") {
      const imgModel = el as ImageElementManager;
      const imgObj = obj as FabricImage;
      const srcEl = imgObj.getElement() as { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number } | undefined;
      const origW = srcEl?.naturalWidth || srcEl?.width || imgModel.naturalWidth || imgObj.width || 1;
      const origH = srcEl?.naturalHeight || srcEl?.height || imgModel.naturalHeight || imgObj.height || 1;

      const cw = Math.max(0.05, Math.min(1, imgModel.cropW || 1));
      const ch = Math.max(0.05, Math.min(1, imgModel.cropH || 1));
      const cx = Math.max(0, Math.min(1 - cw, imgModel.cropX || 0));
      const cy = Math.max(0, Math.min(1 - ch, imgModel.cropY || 0));

      const cropPxX = Math.round(cx * origW);
      const cropPxY = Math.round(cy * origH);
      const cropPxW = Math.max(8, Math.round(cw * origW));
      const cropPxH = Math.max(8, Math.round(ch * origH));
      const sx = el.width / cropPxW;
      const sy = el.height / cropPxH;

      let clipPath: Rect | undefined;
      if (el.cornorRadius > 0) {
        const rx = el.cornorRadius / Math.max(sx, 0.01);
        const ry = el.cornorRadius / Math.max(sy, 0.01);
        clipPath = new Rect({
          width: cropPxW,
          height: cropPxH,
          rx,
          ry,
          originX: "center",
          originY: "center",
        });
      }

      imgObj.set({
        left: el.x,
        top: el.y,
        cropX: cropPxX,
        cropY: cropPxY,
        width: cropPxW,
        height: cropPxH,
        scaleX: sx,
        scaleY: sy,
        angle: el.angle,
        flipX: el.flipX,
        flipY: el.flipY,
        opacity: el.opacity,
        clipPath,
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
        fontWeight: s.fontBold ? "bold" : "normal",
        fontStyle: s.fontItalic ? "italic" : "normal",
        underline: s.fontUnderline,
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
        fontWeight: t.fontBold ? "bold" : "normal",
        fontStyle: t.fontItalic ? "italic" : "normal",
        underline: t.fontUnderline,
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
      const { x1, y1, x2, y2, geom } = this.getResolvedArrowState(a);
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
      pathObj._setPath(geom.path, true);
      (pathObj as FabricWithMeta)._endpointsLocal = {
        x1: x1 - pathObj.pathOffset.x,
        y1: y1 - pathObj.pathOffset.y,
        x2: x2 - pathObj.pathOffset.x,
        y2: y2 - pathObj.pathOffset.y,
      };
      (pathObj as FabricWithMeta)._waypointsLocal = a.waypoints.map((p) => ({
        x: p.x - pathObj.pathOffset.x,
        y: p.y - pathObj.pathOffset.y,
      }));
      (pathObj as FabricWithMeta)._arrowMidLocal = {
        x: geom.midX - pathObj.pathOffset.x,
        y: geom.midY - pathObj.pathOffset.y,
      };
      pathObj.setCoords();
      return;
    }

    if (el.type === "line") {
      const l = el as LineElementManager;
      const pathStr = this.buildLinePath(l);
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
      (pathObj as FabricWithMeta)._waypointsLocal = l.waypoints.map((p) => ({
        x: p.x - pathObj.pathOffset.x,
        y: p.y - pathObj.pathOffset.y,
      }));
      pathObj.setCoords();
      return;
    }

    obj.set({
      stroke: el.strokeColor,
      fill: el.fillColor,
      strokeWidth: el.strokeWidth,
      opacity: el.opacity,
      angle: el.angle,
      flipX: el.flipX,
      flipY: el.flipY,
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

  private getDashValues(el: BaseElementManager): number[] {
    switch (el.strokeStyle) {
      case "dashed":
        return [8, 4];
      case "dotted":
        return [2, 4];
      case "solid":
      default:
        return [];
    }
  }

  private attachShapeLabelRender(obj: FabricObject, elementId: string) {
    const target = obj as FabricObject & {
      _render: (ctx: CanvasRenderingContext2D) => void;
      _toSVG: () => string[];
    };
    const origRender = target._render.bind(obj);
    target._render = (ctx: CanvasRenderingContext2D) => {
      const el = this.root.elementManager.get(elementId);
      if (!el) {
        origRender(ctx);
        return;
      }

      const usesCustomSketch =
        el.roughness > 0 ||
        (el.fillStyle &&
          el.fillStyle !== "solid" &&
          Boolean(el.fillColor) &&
          el.fillColor !== "transparent");

      if (!usesCustomSketch) {
        origRender(ctx);
      } else {
        const w = Math.max(2, el.width);
        const h = Math.max(2, el.height);
        const geom =
          el.type === "circle"
            ? buildRoughEllipsePaths(w, h, el.seed, el.roughness)
            : el.type === "diamond"
              ? buildRoughDiamondPaths(w, h, el.cornorRadius, el.seed, el.roughness)
              : buildRoughRectPaths(w, h, el.cornorRadius, el.seed, el.roughness);

        if (el.fillColor && el.fillColor !== "transparent") {
          ctx.save();
          if (el.fillStyle === "solid") {
            ctx.fillStyle = el.fillColor;
            ctx.fill(new Path2D(geom.clipPath));
          } else {
            ctx.clip(new Path2D(geom.clipPath));
            const patternPath = buildFillPatternPath(w, h, el.fillStyle, el.seed);
            if (patternPath) {
              ctx.strokeStyle = el.fillColor;
              ctx.lineWidth = Math.max(1.5, el.strokeWidth * 0.85);
              ctx.lineCap = "round";
              ctx.stroke(new Path2D(patternPath));
            }
          }
          ctx.restore();
        }

        if (el.strokeColor && el.strokeColor !== "transparent" && el.strokeWidth > 0) {
          ctx.save();
          ctx.setLineDash(this.getDashValues(el));
          ctx.strokeStyle = el.strokeColor;
          ctx.lineWidth = el.strokeWidth;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.stroke(new Path2D(geom.strokePath));
          ctx.restore();
        }
      }

      const label = el.label?.trim();
      if (!label) return;

      const fontSize = Math.max(12, Math.min(el.fontSize || 18, 42));
      const lineHeight = fontSize * 1.25;
      const maxWidth = Math.max(24, (el.width || 60) - 20);
      const weight = el.fontBold ? "700" : "500";
      const italic = el.fontItalic ? "italic " : "";

      ctx.save();
      ctx.font = `${italic}${weight} ${fontSize}px ${el.fontFamily || "'Inter Variable', sans-serif"}`;
      ctx.fillStyle = el.strokeColor || "#1e1e1e";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const lines = this.wrapTextLines(ctx, label, maxWidth);
      const totalH = lines.length * lineHeight;
      let startY = -((lines.length - 1) * lineHeight) / 2;
      if (el.verticalAlign === "top") {
        startY = -el.height / 2 + 16 + lineHeight / 2;
      } else if (el.verticalAlign === "bottom") {
        startY = el.height / 2 - 16 - totalH + lineHeight / 2;
      }

      lines.forEach((line, idx) => {
        const y = startY + idx * lineHeight;
        ctx.fillText(line, 0, y, maxWidth);
        if (el.fontUnderline) {
          const lineW = Math.min(ctx.measureText(line).width, maxWidth);
          ctx.beginPath();
          ctx.strokeStyle = el.strokeColor || "#1e1e1e";
          ctx.lineWidth = Math.max(1, fontSize / 14);
          ctx.moveTo(-lineW / 2, y + fontSize * 0.45);
          ctx.lineTo(lineW / 2, y + fontSize * 0.45);
          ctx.stroke();
        }
      });
      ctx.restore();
    };

    const origToSvg = target._toSVG.bind(obj);
    target._toSVG = () => {
      const el = this.root.elementManager.get(elementId);
      if (!el) return origToSvg();

      const usesCustomSketch =
        el.roughness > 0 ||
        (el.fillStyle &&
          el.fillStyle !== "solid" &&
          Boolean(el.fillColor) &&
          el.fillColor !== "transparent");

      let base: string[];
      if (!usesCustomSketch) {
        base = origToSvg();
      } else {
        const w = Math.max(2, el.width);
        const h = Math.max(2, el.height);
        const geom =
          el.type === "circle"
            ? buildRoughEllipsePaths(w, h, el.seed, el.roughness)
            : el.type === "diamond"
              ? buildRoughDiamondPaths(w, h, el.cornorRadius, el.seed, el.roughness)
              : buildRoughRectPaths(w, h, el.cornorRadius, el.seed, el.roughness);
        base = [];
        if (el.fillColor && el.fillColor !== "transparent") {
          if (el.fillStyle === "solid") {
            base.push(`<path d="${geom.clipPath}" fill="${el.fillColor}" stroke="none" />`);
          } else {
            const pat = buildFillPatternPath(w, h, el.fillStyle, el.seed);
            const clipId = `clip-${el.id}`;
            base.push(
              `<defs><clipPath id="${clipId}"><path d="${geom.clipPath}" /></clipPath></defs>`,
            );
            base.push(
              `<path d="${pat}" clip-path="url(#${clipId})" fill="none" stroke="${el.fillColor}" stroke-width="${Math.max(1.5, el.strokeWidth * 0.85)}" stroke-linecap="round" />`,
            );
          }
        }
        if (el.strokeColor && el.strokeColor !== "transparent" && el.strokeWidth > 0) {
          const dash = this.getDashValues(el);
          const dashAttr = dash.length ? ` stroke-dasharray="${dash.join(",")}"` : "";
          base.push(
            `<path d="${geom.strokePath}" fill="none" stroke="${el.strokeColor}" stroke-width="${el.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${dashAttr} />`,
          );
        }
      }

      const label = el.label?.trim();
      if (!label) return base;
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

  private attachTableRender(obj: FabricObject, elementId: string) {
    const target = obj as FabricObject & {
      _render: (ctx: CanvasRenderingContext2D) => void;
      _toSVG: () => string[];
    };
    const origRender = target._render.bind(obj);
    target._render = (ctx: CanvasRenderingContext2D) => {
      origRender(ctx);
      const raw = this.root.elementManager.get(elementId);
      if (!raw || raw.type !== "table") return;
      const el = raw as TableElementManager;

      const w = obj.width ?? el.width;
      const h = obj.height ?? el.height;
      const rows = Math.max(1, el.rows);
      const cols = Math.max(1, el.cols);
      const cellW = w / cols;
      const cellH = h / rows;
      const startX = -w / 2;
      const startY = -h / 2;

      ctx.save();
      if (el.headerRow && rows > 0) {
        ctx.fillStyle = "rgba(148, 163, 184, 0.22)";
        ctx.fillRect(startX, startY, w, cellH);
      }

      ctx.strokeStyle = el.strokeColor || "#334155";
      ctx.lineWidth = Math.max(1, (el.strokeWidth || 2) * 0.65);
      ctx.beginPath();
      for (let c = 1; c < cols; c++) {
        const cx = startX + c * cellW;
        ctx.moveTo(cx, startY);
        ctx.lineTo(cx, startY + h);
      }
      for (let r = 1; r < rows; r++) {
        const ry = startY + r * cellH;
        ctx.moveTo(startX, ry);
        ctx.lineTo(startX + w, ry);
      }
      ctx.stroke();

      const fontSize = Math.max(11, Math.min(el.fontSize || 14, 24));
      const family = el.fontFamily || "Inter, sans-serif";
      const align = el.textAlign || "left";
      const activeEdit = this.root.canvasManager.editingTableCell;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (
            activeEdit &&
            activeEdit.id === elementId &&
            activeEdit.row === r &&
            activeEdit.col === c
          ) {
            continue;
          }
          const val = el.cells[r]?.[c] ?? "";
          if (!val) continue;
          const x = startX + c * cellW;
          const y = startY + r * cellH;

          ctx.save();
          ctx.beginPath();
          ctx.rect(x + 4, y + 3, Math.max(2, cellW - 8), Math.max(2, cellH - 6));
          ctx.clip();

          const weight = (r === 0 && el.headerRow) || el.fontBold ? "600" : "400";
          const style = el.fontItalic ? "italic" : "normal";
          ctx.font = `${style} ${weight} ${fontSize}px ${family}`;
          ctx.fillStyle = el.strokeColor || "#1e1e1e";
          ctx.textBaseline = "middle";
          ctx.textAlign = align;

          let textX = x + 10;
          if (align === "center") textX = x + cellW / 2;
          else if (align === "right") textX = x + cellW - 10;

          ctx.fillText(val, textX, y + cellH / 2 + 0.5);
          ctx.restore();
        }
      }
      ctx.restore();
    };

    const origToSvg = target._toSVG.bind(obj);
    target._toSVG = () => {
      const base = origToSvg();
      const raw = this.root.elementManager.get(elementId);
      if (!raw || raw.type !== "table") return base;
      const el = raw as TableElementManager;
      const w = el.width;
      const h = el.height;
      const rows = Math.max(1, el.rows);
      const cols = Math.max(1, el.cols);
      const cellW = w / cols;
      const cellH = h / rows;
      const startX = -w / 2;
      const startY = -h / 2;
      const stroke = el.strokeColor || "#334155";
      const sw = Math.max(1, (el.strokeWidth || 2) * 0.65);

      if (el.headerRow && rows > 0) {
        base.push(
          `<rect x="${startX}" y="${startY}" width="${w}" height="${cellH}" fill="rgba(148,163,184,0.22)" />`,
        );
      }
      for (let c = 1; c < cols; c++) {
        const cx = startX + c * cellW;
        base.push(
          `<line x1="${cx}" y1="${startY}" x2="${cx}" y2="${startY + h}" stroke="${stroke}" stroke-width="${sw}" />`,
        );
      }
      for (let r = 1; r < rows; r++) {
        const ry = startY + r * cellH;
        base.push(
          `<line x1="${startX}" y1="${ry}" x2="${startX + w}" y2="${ry}" stroke="${stroke}" stroke-width="${sw}" />`,
        );
      }
      const fontSize = Math.max(11, Math.min(el.fontSize || 14, 24));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const val = (el.cells[r]?.[c] ?? "").trim();
          if (!val) continue;
          const esc = val
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
          const tx = startX + c * cellW + 10;
          const ty = startY + r * cellH + cellH / 2 + fontSize * 0.35;
          base.push(
            `<text x="${tx}" y="${ty}" font-size="${fontSize}" font-weight="${r === 0 && el.headerRow ? 600 : 400}" fill="${stroke}">${esc}</text>`,
          );
        }
      }
      return base;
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
