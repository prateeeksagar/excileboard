import { makeAutoObservable } from "mobx";
import type { RootStore } from "@/store/RootStore";
import type { ToolType } from "../../types/tools";
import type { ElementType } from "../../types/element";
import type { BaseElementManager } from "../../elements/managers/BaseElementManager";
import { ElementFactoryManager } from "../../elements/managers/ElementFactoryManager";
import type { TextElementManager } from "../../elements/managers/TextElementManager";
import type { ArrowElementManager } from "../../elements/managers/ArrowElementManager";
import type { LineElementManager } from "../../elements/managers/LineElementManager";
import type { StickyElementManager } from "../../elements/managers/StickyElementManager";
import { DEFAULT_STICKY_COLOR } from "../../elements/managers/StickyElementManager";
import type { FrameElementManager } from "../../elements/managers/FrameElementManager";
import type { TableElementManager } from "../../elements/managers/TableElementManager";

const TOOL_TO_ELEMENT: Partial<Record<ToolType, ElementType>> = {
    rectangle: "rectangle",
    circle: "circle",
    arrow: "arrow",
    diamond: "diamond",
    text: "text",
    line: "line",
    pencil: "draw",
    highlighter: "draw",
    sticky: "sticky",
    frame: "frame",
    table: "table",
};

export interface PointerModifiers {
  shiftKey?: boolean;
  altKey?: boolean;
}

export interface SidebarControlsTools {
  showStroke:       boolean;
  showBackground:   boolean;
  showFillStyle:    boolean;
  showRoughness:    boolean;
  showStickyColors: boolean;
  showStrokeWidth:  boolean;
  showStrokeStyle:  boolean;
  showArrowheads:   boolean;
  showEdges:        boolean;
  showFontSize:     boolean;
  showFontFamily:   boolean;
  showTextFormat:   boolean;
  showTableControls: boolean;
  showOpacity:      boolean;
  isHandActive:     boolean;
  showTextAlign:    boolean;
  hasSelection:     boolean;
}

export class ToolManager {
  activeTool: ToolType = "select";
  toolLocked: boolean = false;
  private draft: BaseElementManager | null = null;   // element being dragged out
  private startX = 0;
  private startY = 0;
  private imagePickerHandler: (() => void) | null = null;
  readonly root: RootStore;

  constructor(root: RootStore) {
    this.root = root;
    makeAutoObservable(this, { root: false }, { autoBind: true });
  }

  setActiveTool(tool: ToolType) {
    if (tool === "image") {
      this.imagePickerHandler?.();
      return;
    }
    this.activeTool = tool;
  }

  registerImagePicker(handler: (() => void) | null) {
    this.imagePickerHandler = handler;
  }

  toggleToolLock() {
    this.toolLocked = !this.toolLocked;
  }

  private finishToolPlacement() {
    if (!this.toolLocked) {
      this.setActiveTool("select");
    }
  }

  private snapValue(val: number): number {
    return this.root.canvasManager.gridManager.snapValue(val);
  }

  onPointerDown(x: number, y: number) {
    if (this.activeTool === "lasso") {
      this.root.canvasManager.lassoManager.start(x, y);
      return;
    }

    if (this.activeTool === "laser") {
      this.root.canvasManager.laserManager.start(x, y);
      return;
    }

    // Eraser: delete whatever the cursor is over, and keep deleting while dragging.
    if (this.activeTool === "eraser") {
      this.root.eraserManager.startErasing();
      this.root.eraserManager.eraseAtPoint(x, y);
      return;
    }

    const elementType = TOOL_TO_ELEMENT[this.activeTool];
    if (!elementType) return;

    const sx = this.snapValue(x);
    const sy = this.snapValue(y);

    if (elementType === "text") {
      const el = ElementFactoryManager.create(
        "text",
        sx,
        sy,
        0,
        0,
        this.root.styleManager.currentDefaults,
      ) as TextElementManager;
      this.root.elementManager.add(el);
      el.enterTextEditing();
      this.finishToolPlacement();
      return;
    }

    if (elementType === "sticky") {
      this.startX = sx;
      this.startY = sy;
      const defaults = this.root.styleManager.currentDefaults;
      const stickyStyle = {
        ...defaults,
        fillColor:
          defaults.fillColor && defaults.fillColor !== "transparent"
            ? defaults.fillColor
            : DEFAULT_STICKY_COLOR,
      };
      const sticky = ElementFactoryManager.create(
        "sticky",
        sx,
        sy,
        1,
        1,
        stickyStyle,
      ) as StickyElementManager;
      this.draft = sticky;
      this.root.elementManager.add(sticky);
      return;
    }

    if (elementType === "frame") {
      this.startX = sx;
      this.startY = sy;
      const frame = ElementFactoryManager.create("frame", sx, sy, 1, 1, {
        strokeColor: "#64748b",
        fillColor: "rgba(148, 163, 184, 0.06)",
        strokeStyle: "dashed",
        strokeWidth: 2,
        cornorRadius: 12,
      }) as FrameElementManager;
      this.draft = frame;
      this.root.elementManager.addToBack(frame);
      return;
    }

    if (elementType === "arrow") {
      const snappedStart = this.root.canvasManager.snapToArrowPort(x, y);
      const ax = snappedStart ? snappedStart.port.x : sx;
      const ay = snappedStart ? snappedStart.port.y : sy;
      this.startX = ax;
      this.startY = ay;
      const arrow = ElementFactoryManager.create(
        "arrow",
        ax,
        ay,
        0,
        0,
        this.root.styleManager.currentDefaults,
      ) as ArrowElementManager;
      arrow.startArrowhead = this.root.styleManager.startArrowhead;
      arrow.endArrowhead = this.root.styleManager.endArrowhead;
      arrow.routing = this.root.styleManager.arrowRouting;
      if (snappedStart) {
        arrow.setStartBinding(snappedStart.targetId, snappedStart.anchor);
      } else {
        const hitId = this.root.canvasManager.fabricSyncManager.elementIdAt(x, y);
        if (hitId) {
          arrow.setStartBinding(hitId, { x: 0.5, y: 0.5, side: "auto" });
        }
      }
      this.draft = arrow;
      this.root.elementManager.add(arrow);
      return;
    }

    if (elementType === "line") {
      this.startX = sx;
      this.startY = sy;
      const line = ElementFactoryManager.create(
        "line",
        sx,
        sy,
        0,
        0,
        this.root.styleManager.currentDefaults,
      ) as LineElementManager;
      this.draft = line;
      this.root.elementManager.add(line);
      return;
    }

    this.startX = sx;
    this.startY = sy;
    this.draft = ElementFactoryManager.create(
      elementType,
      sx,
      sy,
      0,
      0,
      this.root.styleManager.currentDefaults,
    );
    this.root.elementManager.add(this.draft);
  }

  onPointerMove(x: number, y: number, modifiers: PointerModifiers = {}) {
    if (this.activeTool === "lasso") {
      this.root.canvasManager.lassoManager.move(x, y);
      return;
    }

    if (this.activeTool === "laser") {
      this.root.canvasManager.laserManager.move(x, y);
      return;
    }

    if (this.activeTool === "eraser") {
      this.root.eraserManager.eraseAtPoint(x, y);
      return;
    }

    if (!this.draft) return;

    const sx = this.snapValue(x);
    const sy = this.snapValue(y);
    const { shiftKey = false, altKey = false } = modifiers;

    if (this.draft.type === "arrow" || this.draft.type === "line") {
      let tx = sx;
      let ty = sy;
      if (shiftKey) {
        const dx = sx - this.startX;
        const dy = sy - this.startY;
        const len = Math.hypot(dx, dy);
        if (len > 0) {
          const step = Math.PI / 12; // 15-degree increments
          const snapped = Math.round(Math.atan2(dy, dx) / step) * step;
          tx = this.startX + Math.cos(snapped) * len;
          ty = this.startY + Math.sin(snapped) * len;
        }
      }
      if (this.draft.type === "arrow") {
        const snappedEnd = !shiftKey
          ? this.root.canvasManager.snapToArrowPort(x, y, this.draft.id)
          : null;
        if (snappedEnd) {
          tx = snappedEnd.port.x;
          ty = snappedEnd.port.y;
        }
        (this.draft as ArrowElementManager).setEnd(tx, ty);
      } else {
        (this.draft as LineElementManager).setEnd(tx, ty);
      }
      return;
    }

    let dx = sx - this.startX;
    let dy = sy - this.startY;
    if (shiftKey) {
      const side = Math.max(Math.abs(dx), Math.abs(dy));
      dx = dx >= 0 ? side : -side;
      dy = dy >= 0 ? side : -side;
    }

    if (altKey) {
      const w = Math.abs(dx) * 2;
      const h = Math.abs(dy) * 2;
      this.draft.update({
        x: this.startX - Math.abs(dx),
        y: this.startY - Math.abs(dy),
        width: w,
        height: h,
      });
      return;
    }

    const endX = this.startX + dx;
    const endY = this.startY + dy;
    this.draft.update({
      x: Math.min(endX, this.startX),
      y: Math.min(endY, this.startY),
      width: Math.abs(dx),
      height: Math.abs(dy),
    });
  }

  onPointerUp() {
    if (this.activeTool === "lasso") {
      const ids = this.root.canvasManager.lassoManager.end();
      if (ids.length > 0) {
        this.root.selectionManager.selectElements(ids);
      }
      this.finishToolPlacement();
      return;
    }

    if (this.activeTool === "laser") {
      this.root.canvasManager.laserManager.end();
      return;
    }

    if (this.activeTool === "eraser") {
      this.root.eraserManager.stopErasing();
      return;
    }

    if (!this.draft) return;

    if (this.draft.type === "arrow") {
      const a = this.draft as ArrowElementManager;
      const snappedEnd = this.root.canvasManager.snapToArrowPort(a.x2, a.y2, a.id);
      if (snappedEnd) {
        a.setEndBinding(snappedEnd.targetId, snappedEnd.anchor);
      } else {
        const hitId = this.root.canvasManager.fabricSyncManager.elementIdAt(
          a.x2,
          a.y2,
          a.id,
        );
        a.setEndBinding(
          hitId,
          hitId ? { x: 0.5, y: 0.5, side: "auto" } : null,
        );
      }
      this.root.canvasManager.clearConnectionHover();
      if (Math.hypot(a.x2 - a.x1, a.y2 - a.y1) < 4) {
        this.root.elementManager.remove(a);
      } else {
        this.root.historyManager.snapshot();
        if (!this.toolLocked) {
          this.finishToolPlacement();
          this.root.selectionManager.selectElements([a.id]);
          this.draft = null;
          return;
        }
      }
      this.draft = null;
      this.finishToolPlacement();
      return;
    }

    if (this.draft.type === "table") {
      const tbl = this.draft as TableElementManager;
      if (tbl.width < 40 && tbl.height < 40) {
        tbl.update({
          x: this.startX - 180,
          y: this.startY - 80,
          width: 360,
          height: 160,
        });
      } else {
        tbl.update({
          width: Math.max(tbl.width, 180),
          height: Math.max(tbl.height, 96),
        });
      }
      this.draft = null;
      this.finishToolPlacement();
      this.root.historyManager.snapshot();
      return;
    }

    if (this.draft.type === "line") {
      const l = this.draft as LineElementManager;
      if (Math.hypot(l.x2 - l.x1, l.y2 - l.y1) < 4) {
        this.root.elementManager.remove(l);
      } else {
        this.root.historyManager.snapshot();
      }
      this.draft = null;
      this.finishToolPlacement();
      return;
    }

    if (this.draft.type === "frame") {
      const frame = this.draft as FrameElementManager;
      if (frame.width < 40 && frame.height < 40) {
        frame.update({
          x: this.startX - 210,
          y: this.startY - 150,
          width: 420,
          height: 300,
        });
      } else {
        frame.update({
          width: Math.max(frame.width, 140),
          height: Math.max(frame.height, 100),
        });
      }
      this.draft = null;
      this.finishToolPlacement();
      this.root.historyManager.snapshot();
      return;
    }

    if (this.draft.type === "sticky") {
      const sticky = this.draft as StickyElementManager;
      if (sticky.width < 40 && sticky.height < 40) {
        sticky.update({
          x: this.startX - 100,
          y: this.startY - 90,
          width: 200,
          height: 180,
        });
      } else {
        sticky.update({
          width: Math.max(sticky.width, 140),
          height: Math.max(sticky.height, 120),
        });
      }
      sticky.enterTextEditing();
      this.draft = null;
      this.finishToolPlacement();
      this.root.historyManager.snapshot();
      return;
    }

    // discard zero-size accidental clicks
    if (this.draft.width < 2 && this.draft.height < 2) {
      this.root.elementManager.remove(this.draft);
    } else {
      this.root.historyManager.snapshot();
    }
    this.draft = null;
    this.finishToolPlacement();
  }

  sidebarToolControlAccess(): SidebarControlsTools {
    const hasSelection = this.root.selectionManager.hasSelection;
    const selected = this.root.selectionManager.selectedElements[0];
    const type = selected?.type ?? this.activeTool ?? null;

    if (
      !type ||
      type === "select" ||
      type === "hand" ||
      type === "eraser" ||
      type === "laser" ||
      type === "lasso" ||
      type === "eyedropper"
    ) {
      return {
        showStroke: false,
        showBackground: false,
        showFillStyle: false,
        showRoughness: false,
        showStickyColors: false,
        showStrokeWidth: false,
        showStrokeStyle: false,
        showArrowheads: false,
        showEdges: false,
        showFontSize: false,
        showFontFamily: false,
        showTextFormat: false,
        showTableControls: false,
        showOpacity: false,
        isHandActive: !hasSelection,
        showTextAlign: false,
        hasSelection,
      };
    }

    if (type === "image") {
      return {
        showStroke: false,
        showBackground: false,
        showFillStyle: false,
        showRoughness: false,
        showStickyColors: false,
        showStrokeWidth: false,
        showStrokeStyle: false,
        showArrowheads: false,
        showEdges: true,
        showFontSize: false,
        showFontFamily: false,
        showTextFormat: false,
        showTableControls: false,
        showOpacity: true,
        isHandActive: false,
        showTextAlign: false,
        hasSelection,
      };
    }

    if (type === "sticky") {
      return {
        showStroke: true,
        showBackground: false,
        showFillStyle: false,
        showRoughness: false,
        showStickyColors: true,
        showStrokeWidth: false,
        showStrokeStyle: false,
        showArrowheads: false,
        showEdges: false,
        showFontSize: true,
        showFontFamily: true,
        showTextFormat: true,
        showTableControls: false,
        showOpacity: true,
        isHandActive: false,
        showTextAlign: true,
        hasSelection,
      };
    }

    const hasLabel = Boolean(selected?.label?.trim());
    const isShape = type === "rectangle" || type === "circle" || type === "diamond";
    const isStrokeOnly =
      type === "text" ||
      type === "line" ||
      type === "arrow" ||
      type === "pencil" ||
      type === "highlighter" ||
      type === "draw";

    return {
      showStroke: true,
      showBackground: !isStrokeOnly,
      showFillStyle: isShape,
      showRoughness: isShape || type === "line" || type === "arrow",
      showStickyColors: false,
      showStrokeWidth: type !== "text",
      showStrokeStyle: type !== "text",
      showArrowheads: type === "arrow",
      showEdges: type === "rectangle" || type === "diamond" || type === "frame",
      showFontSize: type === "text" || type === "table" || hasLabel,
      showFontFamily: type === "text" || type === "table" || hasLabel,
      showTextFormat: type === "text" || hasLabel,
      showTableControls: type === "table",
      showOpacity: true,
      isHandActive: false,
      showTextAlign: type === "text",
      hasSelection,
    };
  }
}
