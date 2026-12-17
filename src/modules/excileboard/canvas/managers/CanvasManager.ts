import {
  ActiveSelection,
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
import { ArrowElementManager } from "../../elements/managers/ArrowElementManager";
import { LineElementManager } from "../../elements/managers/LineElementManager";
import { TableElementManager } from "../../elements/managers/TableElementManager";
import { getCircleEraserCursor } from "../../tools/components/ErasorCursor";
import { GridAndGuidesManager } from "./GridAndGuidesManager";
import { LaserManager } from "./LaserManager";
import { LassoManager } from "./LassoManager";
import {
  computeAnchorFromPoint,
  distanceToPolyline,
  getShapeCardinalPorts,
  resolveBoundEndpoint,
  type ConnectorAnchor,
} from "../connectors/smartConnectorEngine";

type ActiveConnectorDrag =
  | {
      kind: "endpoint";
      id: string;
      end: "start" | "end";
    }
  | {
      kind: "waypoint";
      id: string;
      index: number;
    }
  | {
      kind: "curve";
      id: string;
    }
  | {
      kind: "elbow";
      id: string;
      axis: "x" | "y";
      startCursorX: number;
      startCursorY: number;
      startOffset: number;
    }
  | {
      kind: "body";
      id: string;
      axisLock: "free" | "vertical";
      startCursorX: number;
      startCursorY: number;
      origX1: number;
      origY1: number;
      origX2: number;
      origY2: number;
      origResolvedX1: number;
      origResolvedY1: number;
      origResolvedX2: number;
      origResolvedY2: number;
      origWaypoints: Array<{ x: number; y: number }>;
      origStartBindingId: string | null;
      origStartAnchor: ConnectorAnchor | null;
      origEndBindingId: string | null;
      origEndAnchor: ConnectorAnchor | null;
    };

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
  lassoManager: LassoManager;
  readonly root: RootStore;
  canvasBackground: string;
  isSpacePanning: boolean = false;
  editingLabelId: string | null = null;
  editingTableCell: { id: string; row: number; col: number } | null = null;
  isInteracting: boolean = false;
  hoverConnectState: {
    targetId: string;
    activePort: { x: number; y: number } | null;
  } | null = null;
  private activeConnectorDrag: ActiveConnectorDrag | null = null;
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
    this.lassoManager = new LassoManager(this.root);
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

  startTableCellEdit(id: string, row: number, col: number) {
    this.editingTableCell = { id, row, col };
  }

  stopTableCellEdit() {
    this.editingTableCell = null;
  }

  clearConnectionHover() {
    if (this.hoverConnectState) {
      this.hoverConnectState = null;
      this.canvas?.requestRenderAll();
    }
  }

  snapToArrowPort(
    sceneX: number,
    sceneY: number,
    excludeId?: string,
  ): {
    targetId: string;
    port: { x: number; y: number };
    anchor: ConnectorAnchor;
  } | null {
    const zoom = this.canvas?.getZoom() || 1;
    const portThreshold = 15 / zoom;
    const margin = 20 / zoom;
    const items = this.root.elementManager.all;

    for (let i = items.length - 1; i >= 0; i--) {
      const el = items[i];
      if (
        el.id === excludeId ||
        el.hidden ||
        el.type === "arrow" ||
        el.type === "line" ||
        el.type === "frame" ||
        el.type === "draw"
      ) {
        continue;
      }
      const b = el.getBounds();
      if (
        sceneX < b.x - margin ||
        sceneX > b.x + b.width + margin ||
        sceneY < b.y - margin ||
        sceneY > b.y + b.height + margin
      ) {
        continue;
      }

      const shapeInfo = {
        type: el.type,
        x: b.x,
        y: b.y,
        width: b.width,
        height: b.height,
        angle: el.angle,
      };
      const ports = getShapeCardinalPorts(shapeInfo);
      let nearestPort: (typeof ports)[number] | null = null;
      let minDist = portThreshold;
      for (const p of ports) {
        const d = Math.hypot(sceneX - p.x, sceneY - p.y);
        if (d <= minDist) {
          minDist = d;
          nearestPort = p;
        }
      }
      if (nearestPort) {
        return {
          targetId: el.id,
          port: { x: nearestPort.x, y: nearestPort.y },
          anchor: nearestPort.anchor,
        };
      }

      // Snap to shape border/perimeter anywhere along edge, or dynamic auto-bind near center
      const cx = b.x + b.width / 2;
      const cy = b.y + b.height / 2;
      const coreW = b.width * 0.28;
      const coreH = b.height * 0.28;
      if (
        Math.abs(sceneX - cx) <= coreW &&
        Math.abs(sceneY - cy) <= coreH
      ) {
        return {
          targetId: el.id,
          port: { x: sceneX, y: sceneY },
          anchor: { x: 0.5, y: 0.5, side: "auto" },
        };
      }

      const anchor = computeAnchorFromPoint(shapeInfo, sceneX, sceneY);
      const edge = resolveBoundEndpoint(shapeInfo, sceneX, sceneY, anchor, 0);
      return {
        targetId: el.id,
        port: { x: edge.x, y: edge.y },
        anchor,
      };
    }
    return null;
  }

  private updateHoverConnectionPorts(
    sceneX: number,
    sceneY: number,
    excludeId?: string,
  ) {
    const zoom = this.canvas?.getZoom() || 1;
    const margin = 24 / zoom;
    const items = this.root.elementManager.all;
    let nextState: {
      targetId: string;
      activePort: { x: number; y: number } | null;
    } | null = null;

    for (let i = items.length - 1; i >= 0; i--) {
      const el = items[i];
      if (
        el.id === excludeId ||
        el.hidden ||
        el.type === "arrow" ||
        el.type === "line" ||
        el.type === "frame" ||
        el.type === "draw"
      ) {
        continue;
      }
      const b = el.getBounds();
      if (
        sceneX >= b.x - margin &&
        sceneX <= b.x + b.width + margin &&
        sceneY >= b.y - margin &&
        sceneY <= b.y + b.height + margin
      ) {
        const snapped = this.snapToArrowPort(sceneX, sceneY, excludeId);
        nextState = {
          targetId: el.id,
          activePort:
            snapped && snapped.targetId === el.id ? snapped.port : null,
        };
        break;
      }
    }

    const changed =
      this.hoverConnectState?.targetId !== nextState?.targetId ||
      this.hoverConnectState?.activePort?.x !== nextState?.activePort?.x ||
      this.hoverConnectState?.activePort?.y !== nextState?.activePort?.y;
    if (changed) {
      this.hoverConnectState = nextState;
      this.canvas?.requestRenderAll();
    }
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
    if (
      opt.e.ctrlKey ||
      opt.e.metaKey ||
      this.root.themeManager.wheelBehavior === "zoom"
    ) {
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
    this.canvas.on("object:scaling", this.handleObjectTransforming);
    this.canvas.on("object:rotating", this.handleObjectTransforming);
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
        const pencil = !space && (tool === "pencil" || tool === "highlighter");
        const isHighlighter = !space && tool === "highlighter";
        const erasor = !space && tool === "eraser";
        const laser = !space && tool === "laser";
        const lasso = !space && tool === "lasso";
        const eyedropper = !space && tool === "eyedropper";
        const drawing = !hand && tool !== "select";

        this.canvas.isDrawingMode = pencil;
        if (pencil) {
          const brush = new PencilBrush(this.canvas);
          brush.decimate = 3.5;
          brush.color = isHighlighter
            ? colorWithOpacity(
                strokeColor === "#1e1e1e" ? "#f59f00" : strokeColor,
                0.35,
              )
            : colorWithOpacity(strokeColor, opacity);
          brush.width = isHighlighter ? Math.max(16, strokeWidth * 4) : strokeWidth;
          this.canvas.freeDrawingBrush = brush;
        }

        const isSelect = !hand && tool === "select";
        this.canvas.selection = isSelect;

        const eraserCursor = getCircleEraserCursor(20);
        if (hand) {
          this.canvas.defaultCursor = "grab";
          this.canvas.hoverCursor = "grab";
        } else if (laser || lasso || eyedropper) {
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
    this.lassoManager.render(opt.ctx, this.canvas);
    this.renderLinkBadges(opt.ctx, this.canvas);
    this.renderConnectionPorts(opt.ctx, this.canvas);
    this.renderWaypointHandles(opt.ctx, this.canvas);
    this.laserManager.render(opt.ctx, this.canvas);
  };

  private renderConnectionPorts(ctx: CanvasRenderingContext2D, canvas: Canvas) {
    const showDuringArrowDraw = this.root.toolManager.activeTool === "arrow";
    const showDuringRebind = this.activeConnectorDrag?.kind === "endpoint";
    if (!this.hoverConnectState || (!showDuringArrowDraw && !showDuringRebind)) {
      return;
    }
    const target = this.root.elementManager.get(this.hoverConnectState.targetId);
    if (!target) return;
    const vpt = canvas.viewportTransform;
    if (!vpt) return;
    const zoom = vpt[0] || 1;
    const b = target.getBounds();
    const ports = getShapeCardinalPorts({
      type: target.type,
      x: b.x,
      y: b.y,
      width: b.width,
      height: b.height,
      angle: target.angle,
    });

    ctx.save();
    ctx.transform(vpt[0], vpt[1], vpt[2], vpt[3], vpt[4], vpt[5]);
    ctx.strokeStyle = "rgba(0, 161, 144, 0.65)";
    ctx.lineWidth = 2 / zoom;
    ctx.strokeRect(b.x - 4 / zoom, b.y - 4 / zoom, b.width + 8 / zoom, b.height + 8 / zoom);

    for (const port of ports) {
      const isHot =
        this.hoverConnectState.activePort &&
        Math.hypot(
          this.hoverConnectState.activePort.x - port.x,
          this.hoverConnectState.activePort.y - port.y,
        ) < 2;
      const r = (isHot ? 7 : 4.5) / zoom;
      ctx.beginPath();
      ctx.arc(port.x, port.y, r, 0, Math.PI * 2);
      ctx.fillStyle = isHot ? "#00A190" : "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#00A190";
      ctx.lineWidth = 2 / zoom;
      ctx.stroke();
    }

    if (
      this.hoverConnectState.activePort &&
      !ports.some(
        (p) =>
          Math.hypot(
            this.hoverConnectState!.activePort!.x - p.x,
            this.hoverConnectState!.activePort!.y - p.y,
          ) < 2,
      )
    ) {
      const ap = this.hoverConnectState.activePort;
      ctx.beginPath();
      ctx.arc(ap.x, ap.y, 6 / zoom, 0, Math.PI * 2);
      ctx.fillStyle = "#00A190";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2 / zoom;
      ctx.stroke();
    }
    ctx.restore();
  }

  private getConnectorInspection(el: ArrowElementManager | LineElementManager) {
    if (el.type === "arrow") {
      const resolved = this.fabricSyncManager.getResolvedArrowState(el);
      return {
        x1: resolved.x1,
        y1: resolved.y1,
        x2: resolved.x2,
        y2: resolved.y2,
        polyline: resolved.geom.polyline,
        bendHandle: resolved.geom.bendHandle,
        segmentMidpoints: resolved.geom.segmentMidpoints,
      };
    }
    const polyline = [{ x: el.x1, y: el.y1 }, ...el.waypoints, { x: el.x2, y: el.y2 }];
    const segmentMidpoints: Array<{ x: number; y: number; insertIndex: number }> = [];
    if (el.waypoints.length > 0) {
      for (let i = 0; i < polyline.length - 1; i++) {
        if (Math.hypot(polyline[i + 1].x - polyline[i].x, polyline[i + 1].y - polyline[i].y) >= 36) {
          segmentMidpoints.push({
            x: (polyline[i].x + polyline[i + 1].x) / 2,
            y: (polyline[i].y + polyline[i + 1].y) / 2,
            insertIndex: i,
          });
        }
      }
    }
    return {
      x1: el.x1,
      y1: el.y1,
      x2: el.x2,
      y2: el.y2,
      polyline,
      bendHandle: {
        x: el.waypoints[0]?.x ?? (el.x1 + el.x2) / 2,
        y: el.waypoints[0]?.y ?? (el.y1 + el.y2) / 2,
        kind: "straight" as const,
      },
      segmentMidpoints,
    };
  }

  private renderWaypointHandles(ctx: CanvasRenderingContext2D, canvas: Canvas) {
    if (this.root.toolManager.activeTool !== "select") return;
    const selected = this.root.selectionManager.selectedElements;
    if (selected.length !== 1) return;
    const el = selected[0];
    if (el.locked || (el.type !== "arrow" && el.type !== "line")) return;
    const conn = el as ArrowElementManager | LineElementManager;
    const info = this.getConnectorInspection(conn);
    const vpt = canvas.viewportTransform;
    if (!vpt) return;
    const zoom = vpt[0] || 1;

    ctx.save();
    ctx.transform(vpt[0], vpt[1], vpt[2], vpt[3], vpt[4], vpt[5]);

    const endR = 6 / zoom;
    const startBound = conn.type === "arrow" && Boolean((conn as ArrowElementManager).startBindingId);
    const endBound = conn.type === "arrow" && Boolean((conn as ArrowElementManager).endBindingId);

    for (const seg of info.segmentMidpoints) {
      ctx.beginPath();
      ctx.arc(seg.x, seg.y, 4 / zoom, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
      ctx.fill();
      ctx.strokeStyle = "rgba(171, 100, 39, 0.65)";
      ctx.lineWidth = 1.5 / zoom;
      ctx.stroke();
    }

    if (conn.waypoints.length > 0) {
      for (const wp of conn.waypoints) {
        ctx.beginPath();
        ctx.arc(wp.x, wp.y, 5.5 / zoom, 0, Math.PI * 2);
        ctx.fillStyle = "#ab6427";
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.8 / zoom;
        ctx.stroke();
      }
    } else {
      const bh = info.bendHandle;
      const isCustom =
        conn.type === "arrow" &&
        ((conn as ArrowElementManager).curveOffset !== null ||
          (conn as ArrowElementManager).elbowOffset !== 0);
      ctx.beginPath();
      ctx.arc(bh.x, bh.y, 5.5 / zoom, 0, Math.PI * 2);
      ctx.fillStyle = isCustom ? "#ab6427" : "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#ab6427";
      ctx.lineWidth = 2 / zoom;
      ctx.stroke();
    }

    const drawEndpointHandle = (x: number, y: number, bound: boolean) => {
      ctx.beginPath();
      ctx.arc(x, y, endR, 0, Math.PI * 2);
      ctx.fillStyle = bound ? "#00A190" : "#ffffff";
      ctx.fill();
      ctx.strokeStyle = bound ? "#ffffff" : "#1971c2";
      ctx.lineWidth = 2 / zoom;
      ctx.stroke();
    };
    drawEndpointHandle(info.x1, info.y1, startBound);
    drawEndpointHandle(info.x2, info.y2, endBound);

    ctx.restore();
  }

  private findConnectorShaftAt(
    sceneX: number,
    sceneY: number,
    tolerance: number,
  ): ArrowElementManager | LineElementManager | null {
    const items = this.root.elementManager.all;
    for (let i = items.length - 1; i >= 0; i--) {
      const el = items[i];
      if (el.hidden || el.locked || (el.type !== "arrow" && el.type !== "line")) {
        continue;
      }
      const conn = el as ArrowElementManager | LineElementManager;
      const info = this.getConnectorInspection(conn);
      if (distanceToPolyline(sceneX, sceneY, info.polyline) <= tolerance) {
        return conn;
      }
    }
    return null;
  }

  private tryStartConnectorInteraction(
    sceneX: number,
    sceneY: number,
    altKey = false,
  ): boolean {
    if (this.root.toolManager.activeTool !== "select") return false;
    const zoom = this.canvas?.getZoom() || 1;
    const hitR = 12 / zoom;
    const selected = this.root.selectionManager.selectedElements;

    if (selected.length === 1 && !selected[0].locked && (selected[0].type === "arrow" || selected[0].type === "line")) {
      const conn = selected[0] as ArrowElementManager | LineElementManager;
      const info = this.getConnectorInspection(conn);

      if (Math.hypot(sceneX - info.x1, sceneY - info.y1) <= hitR) {
        this.activeConnectorDrag = { kind: "endpoint", id: conn.id, end: "start" };
        this.canvas!.selection = false;
        this.isInteracting = true;
        return true;
      }
      if (Math.hypot(sceneX - info.x2, sceneY - info.y2) <= hitR) {
        this.activeConnectorDrag = { kind: "endpoint", id: conn.id, end: "end" };
        this.canvas!.selection = false;
        this.isInteracting = true;
        return true;
      }

      for (let i = 0; i < conn.waypoints.length; i++) {
        const wp = conn.waypoints[i];
        if (Math.hypot(sceneX - wp.x, sceneY - wp.y) <= hitR) {
          this.activeConnectorDrag = { kind: "waypoint", id: conn.id, index: i };
          this.canvas!.selection = false;
          this.isInteracting = true;
          return true;
        }
      }

      for (const seg of info.segmentMidpoints) {
        if (Math.hypot(sceneX - seg.x, sceneY - seg.y) <= hitR) {
          const next = [...conn.waypoints];
          next.splice(seg.insertIndex, 0, { x: seg.x, y: seg.y });
          conn.setWaypoints(next);
          this.activeConnectorDrag = {
            kind: "waypoint",
            id: conn.id,
            index: seg.insertIndex,
          };
          this.canvas!.selection = false;
          this.isInteracting = true;
          return true;
        }
      }

      if (conn.waypoints.length === 0 && Math.hypot(sceneX - info.bendHandle.x, sceneY - info.bendHandle.y) <= hitR) {
        if (conn.type === "arrow" && (conn as ArrowElementManager).routing === "curved") {
          this.activeConnectorDrag = { kind: "curve", id: conn.id };
        } else if (conn.type === "arrow" && (conn as ArrowElementManager).routing === "elbow") {
          const a = conn as ArrowElementManager;
          this.activeConnectorDrag = {
            kind: "elbow",
            id: conn.id,
            axis: info.bendHandle.axis ?? "y",
            startCursorX: sceneX,
            startCursorY: sceneY,
            startOffset: a.elbowOffset,
          };
        } else {
          conn.setWaypoints([{ x: info.bendHandle.x, y: info.bendHandle.y }]);
          this.activeConnectorDrag = { kind: "waypoint", id: conn.id, index: 0 };
        }
        this.canvas!.selection = false;
        this.isInteracting = true;
        return true;
      }
    }

    if (selected.length > 1) {
      return false;
    }

    const shaftHit = this.findConnectorShaftAt(sceneX, sceneY, 14 / zoom);
    if (!shaftHit) return false;

    this.root.selectionManager.selectElements([shaftHit.id]);
    const dragMode = this.root.styleManager.connectorDragMode;
    const isBend = dragMode === "bend" || altKey;
    const info = this.getConnectorInspection(shaftHit);

    if (isBend) {
      if (shaftHit.type === "arrow" && (shaftHit as ArrowElementManager).routing === "elbow") {
        const a = shaftHit as ArrowElementManager;
        this.activeConnectorDrag = {
          kind: "elbow",
          id: a.id,
          axis: info.bendHandle.axis ?? "y",
          startCursorX: sceneX,
          startCursorY: sceneY,
          startOffset: a.elbowOffset,
        };
      } else if (
        shaftHit.type === "arrow" &&
        (shaftHit as ArrowElementManager).routing === "curved" &&
        shaftHit.waypoints.length === 0
      ) {
        this.activeConnectorDrag = { kind: "curve", id: shaftHit.id };
      } else {
        if (shaftHit.waypoints.length === 0) {
          shaftHit.setWaypoints([{ x: sceneX, y: sceneY }]);
        }
        let bestIdx = 0;
        let bestDist = Infinity;
        shaftHit.waypoints.forEach((wp, i) => {
          const d = Math.hypot(sceneX - wp.x, sceneY - wp.y);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        });
        this.activeConnectorDrag = { kind: "waypoint", id: shaftHit.id, index: bestIdx };
      }
      this.canvas!.selection = false;
      this.isInteracting = true;
      return true;
    }

    const arrowModel = shaftHit.type === "arrow" ? (shaftHit as ArrowElementManager) : null;
    this.activeConnectorDrag = {
      kind: "body",
      id: shaftHit.id,
      axisLock: dragMode === "vertical" ? "vertical" : "free",
      startCursorX: sceneX,
      startCursorY: sceneY,
      origX1: shaftHit.x1,
      origY1: shaftHit.y1,
      origX2: shaftHit.x2,
      origY2: shaftHit.y2,
      origResolvedX1: info.x1,
      origResolvedY1: info.y1,
      origResolvedX2: info.x2,
      origResolvedY2: info.y2,
      origWaypoints: shaftHit.waypoints.map((p) => ({ x: p.x, y: p.y })),
      origStartBindingId: arrowModel?.startBindingId ?? null,
      origStartAnchor: arrowModel?.startAnchor ? { ...arrowModel.startAnchor } : null,
      origEndBindingId: arrowModel?.endBindingId ?? null,
      origEndAnchor: arrowModel?.endAnchor ? { ...arrowModel.endAnchor } : null,
    };
    this.canvas!.selection = false;
    this.isInteracting = true;
    return true;
  }

  private tryDeleteHandleOnDoubleClick(sceneX: number, sceneY: number): boolean {
    const selected = this.root.selectionManager.selectedElements;
    if (selected.length !== 1 || selected[0].locked) return false;
    const el = selected[0];
    if (el.type !== "arrow" && el.type !== "line") return false;
    const conn = el as ArrowElementManager | LineElementManager;
    const zoom = this.canvas?.getZoom() || 1;
    const hitR = 12 / zoom;

    for (let i = 0; i < conn.waypoints.length; i++) {
      const wp = conn.waypoints[i];
      if (Math.hypot(sceneX - wp.x, sceneY - wp.y) <= hitR) {
        conn.setWaypoints(conn.waypoints.filter((_, idx) => idx !== i));
        this.root.historyManager.snapshot();
        return true;
      }
    }

    if (conn.type === "arrow") {
      const a = conn as ArrowElementManager;
      const info = this.getConnectorInspection(a);
      if (
        Math.hypot(sceneX - info.bendHandle.x, sceneY - info.bendHandle.y) <= hitR &&
        (a.curveOffset !== null || a.elbowOffset !== 0)
      ) {
        a.setCurveOffset(null);
        a.setElbowOffset(0);
        this.root.historyManager.snapshot();
        return true;
      }
    }
    return false;
  }

  private renderLinkBadges(ctx: CanvasRenderingContext2D, canvas: Canvas) {
    const vpt = canvas.viewportTransform;
    if (!vpt) return;
    const zoom = vpt[0] || 1;
    const linked = this.root.elementManager.all.filter(
      (el) => !el.hidden && Boolean(el.link?.trim()),
    );
    if (linked.length === 0) return;

    ctx.save();
    ctx.transform(vpt[0], vpt[1], vpt[2], vpt[3], vpt[4], vpt[5]);
    const r = 9 / zoom;
    for (const el of linked) {
      const b = el.getBounds();
      const cx = b.x + b.width - 4 / zoom;
      const cy = b.y + 4 / zoom;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = "#1971c2";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5 / zoom;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${Math.round(10 / zoom)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("↗", cx, cy + 0.5 / zoom);
    }
    ctx.restore();
  }

  private tryTriggerLinkAt(sceneX: number, sceneY: number): boolean {
    const zoom = this.canvas?.getZoom() || 1;
    const hitRadius = 12 / zoom;
    for (const el of this.root.elementManager.all) {
      if (el.hidden || !el.link?.trim()) continue;
      const b = el.getBounds();
      const cx = b.x + b.width - 4 / zoom;
      const cy = b.y + 4 / zoom;
      if (Math.hypot(sceneX - cx, sceneY - cy) <= hitRadius) {
        const href = el.link.trim();
        if (href.startsWith("#frame:")) {
          const targetId = href.slice("#frame:".length);
          const frame = this.root.elementManager.get(targetId);
          if (frame) {
            const fb = frame.getBounds();
            this.panningManager.panToSceneCenter(fb.x + fb.width / 2, fb.y + fb.height / 2);
          }
        } else {
          const safeUrl = /^https?:\/\//i.test(href) ? href : `https://${href}`;
          window.open(safeUrl, "_blank", "noopener,noreferrer");
        }
        return true;
      }
    }
    return false;
  }

  pickColorAtEvent(e: MouseEvent | TouchEvent) {
    if (!this.canvas) return;
    const vp = this.canvas.getViewportPoint(e);
    const retina = this.canvas.getRetinaScaling();
    const ctx = this.canvas.lowerCanvasEl.getContext("2d");
    if (!ctx) return;
    const px = Math.max(0, Math.min(this.canvas.lowerCanvasEl.width - 1, Math.round(vp.x * retina)));
    const py = Math.max(0, Math.min(this.canvas.lowerCanvasEl.height - 1, Math.round(vp.y * retina)));
    const data = ctx.getImageData(px, py, 1, 1).data;
    const toHex = (n: number) => n.toString(16).padStart(2, "0");
    const hex = `#${toHex(data[0])}${toHex(data[1])}${toHex(data[2])}`;
    if ((e as MouseEvent).shiftKey) {
      this.root.styleManager.setFillColor(hex);
      this.root.toastManager.show(`Fill color: ${hex}`, "info");
    } else {
      this.root.styleManager.setStrokeColor(hex);
      this.root.toastManager.show(`Stroke color: ${hex}`, "info");
    }
    if (!this.root.toolManager.toolLocked) {
      this.root.toolManager.setActiveTool("select");
    }
  }

  private getTransformingTargetIds(target?: FabricObject): Set<string> {
    const ids = new Set<string>();
    if (!target) return ids;
    if (target instanceof ActiveSelection) {
      for (const child of target.getObjects()) {
        const cid = (child as FabricObject & { elementId?: string }).elementId;
        if (cid) ids.add(cid);
      }
    } else {
      const id = (target as FabricObject & { elementId?: string }).elementId;
      if (id) ids.add(id);
    }
    return ids;
  }

  private handleObjectTransforming = (opt: { target?: FabricObject }) => {
    this.isInteracting = true;
    const ids = this.getTransformingTargetIds(opt.target);
    this.fabricSyncManager.refreshArrowsBoundTo(ids);
  };

  private handleObjectMoving = (opt: { target?: FabricObject }) => {
    this.isInteracting = true;
    if (opt.target) {
      this.gridManager.onObjectMoving(opt.target);
      const ids = this.getTransformingTargetIds(opt.target);
      this.fabricSyncManager.refreshArrowsBoundTo(ids);
    }
  };

  private handleMouseDown = (opt: TPointerEventInfo<MouseEvent | TouchEvent>) => {
    if (this.editingLabelId) {
      this.stopLabelEditing();
    }
    if (this.editingTableCell) {
      this.stopTableCellEdit();
    }
    if (this.effectivePanMode) {
      this.isInteracting = true;
      this.panningManager.startDrag(opt.e);
      return;
    }
    if (this.root.toolManager.activeTool === "eyedropper") {
      this.pickColorAtEvent(opt.e);
      return;
    }
    const p = this.canvas!.getScenePoint(opt.e);
    if (this.root.toolManager.activeTool === "select" && this.tryTriggerLinkAt(p.x, p.y)) {
      return;
    }
    if (this.tryStartConnectorInteraction(p.x, p.y, Boolean((opt.e as MouseEvent).altKey))) {
      return;
    }
    this.root.toolManager.onPointerDown(p.x, p.y);
  };

  private handleDoubleClick = (opt: TPointerEventInfo<MouseEvent | TouchEvent>) => {
    const tool = this.root.toolManager.activeTool;
    if (this.effectivePanMode || tool === "eraser" || tool === "laser") return;

    const p = this.canvas!.getScenePoint(opt.e);
    if (tool === "select" && this.tryDeleteHandleOnDoubleClick(p.x, p.y)) {
      return;
    }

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
      if (el && !el.locked && el instanceof TableElementManager) {
        const colW = Math.max(1, el.width / el.cols);
        const rowH = Math.max(1, el.height / el.rows);
        const col = Math.max(0, Math.min(el.cols - 1, Math.floor((p.x - el.x) / colW)));
        const row = Math.max(0, Math.min(el.rows - 1, Math.floor((p.y - el.y) / rowH)));
        this.startTableCellEdit(el.id, row, col);
        return;
      }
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

    this.root.toolManager.setActiveTool("text");
    this.root.toolManager.onPointerDown(p.x, p.y);
  };

  private handleMouseUp = () => {
    this.isInteracting = false;
    this.gridManager.clearGuides();
    if (this.activeConnectorDrag) {
      this.activeConnectorDrag = null;
      this.clearConnectionHover();
      if (this.canvas) {
        this.canvas.selection = this.root.toolManager.activeTool === "select";
      }
      this.root.historyManager.snapshot();
      return;
    }
    if (this.effectivePanMode) {
      this.panningManager.endDrag();
    } else {
      this.root.toolManager.onPointerUp();
    }
  };

  private applyConnectorBodyDrag(
    drag: Extract<ActiveConnectorDrag, { kind: "body" }>,
    sceneX: number,
    sceneY: number,
    shiftKey: boolean,
  ) {
    const raw = this.root.elementManager.get(drag.id);
    if (!raw || (raw.type !== "arrow" && raw.type !== "line")) return;
    const conn = raw as ArrowElementManager | LineElementManager;

    let dx = drag.axisLock === "vertical" ? 0 : sceneX - drag.startCursorX;
    let dy = sceneY - drag.startCursorY;
    if (shiftKey && drag.axisLock === "free") {
      if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
      else dx = 0;
    }

    if (conn.type === "line") {
      conn.setEndpoints(
        drag.origX1 + dx,
        drag.origY1 + dy,
        drag.origX2 + dx,
        drag.origY2 + dy,
      );
      conn.setWaypoints(
        drag.origWaypoints.map((w) => ({ x: w.x + dx, y: w.y + dy })),
      );
      return;
    }

    const a = conn as ArrowElementManager;
    const hasStart = Boolean(drag.origStartBindingId);
    const hasEnd = Boolean(drag.origEndBindingId);

    if (!hasStart && !hasEnd) {
      a.setEndpoints(
        drag.origX1 + dx,
        drag.origY1 + dy,
        drag.origX2 + dx,
        drag.origY2 + dy,
      );
      a.setWaypoints(
        drag.origWaypoints.map((w) => ({ x: w.x + dx, y: w.y + dy })),
      );
      return;
    }

    const startEl = drag.origStartBindingId
      ? this.root.elementManager.get(drag.origStartBindingId)
      : undefined;
    const endEl = drag.origEndBindingId
      ? this.root.elementManager.get(drag.origEndBindingId)
      : undefined;

    const targetS = {
      x: drag.origResolvedX1 + dx,
      y: drag.origResolvedY1 + dy,
    };
    const targetE = {
      x: drag.origResolvedX2 + dx,
      y: drag.origResolvedY2 + dy,
    };

    const margin = drag.axisLock === "vertical" ? 120 : 28;
    const withinBox = (
      pt: { x: number; y: number },
      el: { getBounds: () => { x: number; y: number; width: number; height: number } } | undefined,
    ) => {
      if (!el) return true;
      const b = el.getBounds();
      return (
        pt.x >= b.x - margin &&
        pt.x <= b.x + b.width + margin &&
        pt.y >= b.y - margin &&
        pt.y <= b.y + b.height + margin
      );
    };

    const keepBound =
      drag.axisLock === "vertical" ||
      (withinBox(targetS, startEl) && withinBox(targetE, endEl));

    if (!keepBound) {
      a.setStartBinding(null);
      a.setEndBinding(null);
      a.setEndpoints(
        drag.origResolvedX1 + dx,
        drag.origResolvedY1 + dy,
        drag.origResolvedX2 + dx,
        drag.origResolvedY2 + dy,
      );
      a.setWaypoints(
        drag.origWaypoints.map((w) => ({ x: w.x + dx, y: w.y + dy })),
      );
      return;
    }

    if (startEl && drag.origStartBindingId) {
      const sb = startEl.getBounds();
      const sInfo = {
        type: startEl.type,
        x: sb.x,
        y: sb.y,
        width: sb.width,
        height: sb.height,
        angle: startEl.angle,
      };
      const nextSide =
        drag.origStartAnchor && drag.origStartAnchor.side !== "auto"
          ? drag.origStartAnchor.side
          : computeAnchorFromPoint(sInfo, targetS.x, targetS.y).side;
      const ax =
        nextSide === "left"
          ? 0
          : nextSide === "right"
            ? 1
            : Math.max(0.06, Math.min(0.94, (targetS.x - sb.x) / Math.max(sb.width, 1)));
      const ay =
        nextSide === "top"
          ? 0
          : nextSide === "bottom"
            ? 1
            : Math.max(0.06, Math.min(0.94, (targetS.y - sb.y) / Math.max(sb.height, 1)));
      a.setStartBinding(drag.origStartBindingId, { x: ax, y: ay, side: nextSide });
    } else {
      a.setEndpoints(targetS.x, targetS.y, a.x2, a.y2);
    }

    if (endEl && drag.origEndBindingId) {
      const eb = endEl.getBounds();
      const eInfo = {
        type: endEl.type,
        x: eb.x,
        y: eb.y,
        width: eb.width,
        height: eb.height,
        angle: endEl.angle,
      };
      const nextSide =
        drag.origEndAnchor && drag.origEndAnchor.side !== "auto"
          ? drag.origEndAnchor.side
          : computeAnchorFromPoint(eInfo, targetE.x, targetE.y).side;
      const ax =
        nextSide === "left"
          ? 0
          : nextSide === "right"
            ? 1
            : Math.max(0.06, Math.min(0.94, (targetE.x - eb.x) / Math.max(eb.width, 1)));
      const ay =
        nextSide === "top"
          ? 0
          : nextSide === "bottom"
            ? 1
            : Math.max(0.06, Math.min(0.94, (targetE.y - eb.y) / Math.max(eb.height, 1)));
      a.setEndBinding(drag.origEndBindingId, { x: ax, y: ay, side: nextSide });
    } else {
      a.setEndpoints(a.x1, a.y1, targetE.x, targetE.y);
    }

    a.setWaypoints(
      drag.origWaypoints.map((w) => ({ x: w.x + dx, y: w.y + dy })),
    );
  }

  private handleMouseMove = (opt: TPointerEventInfo<MouseEvent | TouchEvent>) => {
    const ev = opt.e as MouseEvent;
    if (this.activeConnectorDrag) {
      const p = this.canvas!.getScenePoint(opt.e);
      const drag = this.activeConnectorDrag;
      const raw = this.root.elementManager.get(drag.id);
      if (!raw || (raw.type !== "arrow" && raw.type !== "line")) return;
      const conn = raw as ArrowElementManager | LineElementManager;

      if (drag.kind === "endpoint") {
        if (conn.type === "arrow") {
          const a = conn as ArrowElementManager;
          this.updateHoverConnectionPorts(p.x, p.y, a.id);
          const oppX = drag.end === "start" ? a.x2 : a.x1;
          const oppY = drag.end === "start" ? a.y2 : a.y1;
          let tx = p.x;
          let ty = p.y;
          if (ev.shiftKey) {
            const dx = p.x - oppX;
            const dy = p.y - oppY;
            const len = Math.hypot(dx, dy);
            if (len > 0) {
              const step = Math.PI / 12;
              const angle = Math.round(Math.atan2(dy, dx) / step) * step;
              tx = oppX + Math.cos(angle) * len;
              ty = oppY + Math.sin(angle) * len;
            }
          }
          const snapped = !ev.shiftKey ? this.snapToArrowPort(p.x, p.y, a.id) : null;
          if (snapped) {
            tx = snapped.port.x;
            ty = snapped.port.y;
          }
          if (drag.end === "start") {
            a.setStartBinding(snapped?.targetId ?? null, snapped?.anchor ?? null);
            a.setEndpoints(tx, ty, a.x2, a.y2);
          } else {
            a.setEndBinding(snapped?.targetId ?? null, snapped?.anchor ?? null);
            a.setEndpoints(a.x1, a.y1, tx, ty);
          }
        } else {
          if (drag.end === "start") {
            conn.setEndpoints(p.x, p.y, conn.x2, conn.y2);
          } else {
            conn.setEndpoints(conn.x1, conn.y1, p.x, p.y);
          }
        }
        return;
      }

      if (drag.kind === "waypoint") {
        const next = conn.waypoints.map((w, idx) =>
          idx === drag.index ? { x: p.x, y: p.y } : w,
        );
        conn.setWaypoints(next);
        return;
      }

      if (drag.kind === "curve" && conn.type === "arrow") {
        const a = conn as ArrowElementManager;
        const resolved = this.fabricSyncManager.getResolvedArrowState(a);
        const dx = resolved.x2 - resolved.x1;
        const dy = resolved.y2 - resolved.y1;
        const dist = Math.hypot(dx, dy);
        if (dist > 4) {
          const nx = -dy / dist;
          const ny = dx / dist;
          const mx = (resolved.x1 + resolved.x2) / 2;
          const my = (resolved.y1 + resolved.y2) / 2;
          const signedDist = (p.x - mx) * nx + (p.y - my) * ny;
          a.setCurveOffset(Math.abs(signedDist) < 4 ? 0 : signedDist);
        }
        return;
      }

      if (drag.kind === "elbow" && conn.type === "arrow") {
        const a = conn as ArrowElementManager;
        const delta =
          drag.axis === "y"
            ? p.y - drag.startCursorY
            : p.x - drag.startCursorX;
        a.setElbowOffset(drag.startOffset + delta);
        return;
      }

      if (drag.kind === "body") {
        this.applyConnectorBodyDrag(drag, p.x, p.y, Boolean(ev.shiftKey));
        return;
      }
    }

    if (this.effectivePanMode) {
      this.panningManager.drag(opt.e);
    } else {
      const p = this.canvas!.getScenePoint(opt.e);
      if (this.root.toolManager.activeTool === "arrow") {
        this.updateHoverConnectionPorts(p.x, p.y);
      } else {
        if (this.hoverConnectState) {
          this.clearConnectionHover();
        }
        if (this.canvas && this.root.toolManager.activeTool === "select") {
          const zoom = this.canvas.getZoom() || 1;
          const selected = this.root.selectionManager.selectedElements;
          let nextCursor: string | null = null;
          if (selected.length === 1 && !selected[0].locked && (selected[0].type === "arrow" || selected[0].type === "line")) {
            const info = this.getConnectorInspection(selected[0] as ArrowElementManager | LineElementManager);
            const hr = 12 / zoom;
            if (Math.hypot(p.x - info.x1, p.y - info.y1) <= hr || Math.hypot(p.x - info.x2, p.y - info.y2) <= hr) {
              nextCursor = "grab";
            } else if (selected[0].type === "arrow" && (selected[0] as ArrowElementManager).routing === "elbow" && Math.hypot(p.x - info.bendHandle.x, p.y - info.bendHandle.y) <= hr) {
              nextCursor = info.bendHandle.axis === "x" ? "ew-resize" : "ns-resize";
            }
          }
          if (!nextCursor && this.findConnectorShaftAt(p.x, p.y, 12 / zoom)) {
            nextCursor =
              this.root.styleManager.connectorDragMode === "vertical"
                ? "ns-resize"
                : "move";
          }
          this.canvas.hoverCursor = nextCursor ?? "move";
        }
      }
      this.root.toolManager.onPointerMove(p.x, p.y, {
        shiftKey: Boolean(ev.shiftKey),
        altKey: Boolean(ev.altKey),
      });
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

  focusBounds(
    bounds: { x: number; y: number; width: number; height: number },
    padding = 96,
  ) {
    const res = this.zoomManager.fitToBounds(bounds, padding);
    if (res) {
      this.panningManager.syncFromViewport();
    }
  }

  focusElement(id: string) {
    const el = this.root.elementManager.get(id);
    if (!el) return;
    this.focusBounds(el.getBounds(), 110);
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
