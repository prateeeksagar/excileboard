import type { RootStore } from "@/store/RootStore";
import { makeAutoObservable } from "mobx";
import { nanoid } from "nanoid";
import type { BaseElementManager } from "./BaseElementManager";
import { ElementFactoryManager } from "./ElementFactoryManager";
import type { ArrowElementManager } from "./ArrowElementManager";

export type AlignMode = "left" | "center" | "right" | "top" | "middle" | "bottom";
export type DistributeAxis = "horizontal" | "vertical";

export class ElementManager {
  // id → model. A Map gives O(1) lookup/removal AND preserves insertion order,
  // which doubles as z-order (draw order).
  elements = new Map<string, BaseElementManager>();
  readonly root: RootStore;

  constructor(root: RootStore) {
    this.root = root;
    makeAutoObservable(this, { root: false });
  }

  add(element: BaseElementManager) {
    this.elements.set(element.id, element);
    return element;
  }

  addToBack(element: BaseElementManager) {
    const existing = this.all.filter((el) => el.id !== element.id);
    this.applyOrder([element, ...existing]);
    return element;
  }

  remove(element: BaseElementManager) {
    this.removeById(element.id);
  }

  removeById(id: string) {
    this.detachArrowsBoundTo(new Set([id]));
    this.elements.delete(id);
  }

  removeElements(ids: string[]): number {
    const idSet = new Set(ids);
    if (idSet.size === 0) return 0;
    this.detachArrowsBoundTo(idSet);
    let removed = 0;
    for (const id of idSet) {
      if (this.elements.delete(id)) removed++;
    }
    return removed;
  }

  private detachArrowsBoundTo(deletedIds: Set<string>) {
    for (const el of this.elements.values()) {
      if (el.type !== "arrow" || deletedIds.has(el.id)) continue;
      const arrow = el as ArrowElementManager;
      if (arrow.startBindingId && deletedIds.has(arrow.startBindingId)) {
        const target = this.elements.get(arrow.startBindingId);
        if (target) {
          const [ex, ey] = this.rayEdgePoint(target.getBounds(), arrow.x2, arrow.y2);
          arrow.x1 = ex;
          arrow.y1 = ey;
        }
        arrow.setStartBinding(null);
      }
      if (arrow.endBindingId && deletedIds.has(arrow.endBindingId)) {
        const target = this.elements.get(arrow.endBindingId);
        if (target) {
          const [ex, ey] = this.rayEdgePoint(target.getBounds(), arrow.x1, arrow.y1);
          arrow.x2 = ex;
          arrow.y2 = ey;
        }
        arrow.setEndBinding(null);
      }
    }
  }

  private rayEdgePoint(
    bounds: { x: number; y: number; width: number; height: number },
    tx: number,
    ty: number,
  ): [number, number] {
    const cx = bounds.x + bounds.width / 2;
    const cy = bounds.y + bounds.height / 2;
    const hw = bounds.width / 2;
    const hh = bounds.height / 2;
    const dx = tx - cx;
    const dy = ty - cy;
    if ((dx === 0 && dy === 0) || hw === 0 || hh === 0) return [cx, cy];
    const t = Math.min(hw / Math.abs(dx), hh / Math.abs(dy));
    return [cx + dx * t, cy + dy * t];
  }

  get(id: string) {
    return this.elements.get(id);
  }

  // computed — recomputes only when the map changes
  get all(): BaseElementManager[] {
    return [...this.elements.values()];
  }

  clear() {
    this.elements.clear();
  }

  private applyOrder(ordered: BaseElementManager[]) {
    this.elements.clear();
    for (const el of ordered) {
      this.elements.set(el.id, el);
    }
  }

  bringToFront(ids: string[]) {
    const idSet = new Set(ids);
    if (idSet.size === 0) return;
    const items = this.all;
    const rest = items.filter((el) => !idSet.has(el.id));
    const moved = items.filter((el) => idSet.has(el.id));
    this.applyOrder([...rest, ...moved]);
  }

  sendToBack(ids: string[]) {
    const idSet = new Set(ids);
    if (idSet.size === 0) return;
    const items = this.all;
    const moved = items.filter((el) => idSet.has(el.id));
    const rest = items.filter((el) => !idSet.has(el.id));
    this.applyOrder([...moved, ...rest]);
  }

  bringForward(ids: string[]) {
    const idSet = new Set(ids);
    if (idSet.size === 0) return;
    const items = this.all;
    for (let i = items.length - 2; i >= 0; i--) {
      if (idSet.has(items[i].id) && !idSet.has(items[i + 1].id)) {
        [items[i], items[i + 1]] = [items[i + 1], items[i]];
      }
    }
    this.applyOrder(items);
  }

  sendBackward(ids: string[]) {
    const idSet = new Set(ids);
    if (idSet.size === 0) return;
    const items = this.all;
    for (let i = 1; i < items.length; i++) {
      if (idSet.has(items[i].id) && !idSet.has(items[i - 1].id)) {
        [items[i], items[i - 1]] = [items[i - 1], items[i]];
      }
    }
    this.applyOrder(items);
  }

  cloneSerializedElements(
    serializedItems: Record<string, unknown>[],
    offsetX = 24,
    offsetY = 24,
    commitToBoard = true,
  ): BaseElementManager[] {
    const idMap = new Map<string, string>();
    const groupMap = new Map<string, string>();
    for (const item of serializedItems) {
      if (typeof item.id === "string") {
        idMap.set(item.id, nanoid());
      }
      if (Array.isArray(item.groupIds)) {
        for (const gid of item.groupIds) {
          if (typeof gid === "string" && !groupMap.has(gid)) {
            groupMap.set(gid, nanoid());
          }
        }
      }
    }

    const cloned: BaseElementManager[] = [];
    for (const raw of serializedItems) {
      const rawId = typeof raw.id === "string" ? raw.id : undefined;
      const nextId = (rawId ? idMap.get(rawId) : undefined) ?? nanoid();
      const copy: Record<string, unknown> = {
        ...raw,
        id: nextId,
        locked: false,
      };
      if (Array.isArray(raw.groupIds)) {
        copy.groupIds = raw.groupIds
          .filter((g): g is string => typeof g === "string")
          .map((g) => groupMap.get(g) ?? g);
      }
      if (copy.type === "arrow") {
        const sId = typeof copy.startBindingId === "string" ? copy.startBindingId : null;
        const eId = typeof copy.endBindingId === "string" ? copy.endBindingId : null;
        copy.startBindingId = sId ? (idMap.get(sId) ?? null) : null;
        copy.endBindingId = eId ? (idMap.get(eId) ?? null) : null;
      }
      const el = ElementFactoryManager.fromJSON(copy);
      el.move(offsetX, offsetY);
      if (commitToBoard) {
        this.add(el);
      }
      cloned.push(el);
    }
    return cloned;
  }

  duplicateElements(ids: string[], offset = 24): BaseElementManager[] {
    const idSet = new Set(ids);
    const items = this.all.filter((el) => idSet.has(el.id));
    if (items.length === 0) return [];
    return this.cloneSerializedElements(
      items.map((el) => el.toJSON()),
      offset,
      offset,
    );
  }

  alignElements(ids: string[], mode: AlignMode) {
    const targets = ids
      .map((id) => this.get(id))
      .filter((el): el is BaseElementManager => Boolean(el && !el.locked));
    if (targets.length < 2) return;

    const boundsList = targets.map((el) => ({ el, b: el.getBounds() }));
    const minX = Math.min(...boundsList.map((i) => i.b.x));
    const maxX = Math.max(...boundsList.map((i) => i.b.x + i.b.width));
    const minY = Math.min(...boundsList.map((i) => i.b.y));
    const maxY = Math.max(...boundsList.map((i) => i.b.y + i.b.height));
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    for (const { el, b } of boundsList) {
      switch (mode) {
        case "left":
          el.move(minX - b.x, 0);
          break;
        case "center":
          el.move(centerX - (b.x + b.width / 2), 0);
          break;
        case "right":
          el.move(maxX - (b.x + b.width), 0);
          break;
        case "top":
          el.move(0, minY - b.y);
          break;
        case "middle":
          el.move(0, centerY - (b.y + b.height / 2));
          break;
        case "bottom":
          el.move(0, maxY - (b.y + b.height));
          break;
      }
    }
  }

  distributeElements(ids: string[], axis: DistributeAxis) {
    const targets = ids
      .map((id) => this.get(id))
      .filter((el): el is BaseElementManager => Boolean(el && !el.locked));
    if (targets.length < 3) return;

    const items = targets.map((el) => ({ el, b: el.getBounds() }));
    if (axis === "horizontal") {
      items.sort((a, b) => a.b.x - b.b.x);
      const first = items[0];
      const last = items[items.length - 1];
      const totalSpan = last.b.x + last.b.width - first.b.x;
      const sumWidths = items.reduce((acc, item) => acc + item.b.width, 0);
      const gap = (totalSpan - sumWidths) / (items.length - 1);
      let cursor = first.b.x + first.b.width + gap;
      for (let i = 1; i < items.length - 1; i++) {
        items[i].el.move(cursor - items[i].b.x, 0);
        cursor += items[i].b.width + gap;
      }
    } else {
      items.sort((a, b) => a.b.y - b.b.y);
      const first = items[0];
      const last = items[items.length - 1];
      const totalSpan = last.b.y + last.b.height - first.b.y;
      const sumHeights = items.reduce((acc, item) => acc + item.b.height, 0);
      const gap = (totalSpan - sumHeights) / (items.length - 1);
      let cursor = first.b.y + first.b.height + gap;
      for (let i = 1; i < items.length - 1; i++) {
        items[i].el.move(0, cursor - items[i].b.y);
        cursor += items[i].b.height + gap;
      }
    }
  }

  flipElements(ids: string[], axis: "horizontal" | "vertical") {
    const targets = ids
      .map((id) => this.get(id))
      .filter((el): el is BaseElementManager => Boolean(el && !el.locked));
    if (targets.length === 0) return;

    const boundsList = targets.map((el) => ({ el, b: el.getBounds() }));
    const minX = Math.min(...boundsList.map((i) => i.b.x));
    const maxX = Math.max(...boundsList.map((i) => i.b.x + i.b.width));
    const minY = Math.min(...boundsList.map((i) => i.b.y));
    const maxY = Math.max(...boundsList.map((i) => i.b.y + i.b.height));
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    for (const { el } of boundsList) {
      if (el.type === "arrow" || el.type === "line") {
        const lineLike = el as unknown as {
          x1: number;
          y1: number;
          x2: number;
          y2: number;
          waypoints: Array<{ x: number; y: number }>;
          setEndpoints: (x1: number, y1: number, x2: number, y2: number) => void;
          setWaypoints: (pts: Array<{ x: number; y: number }>) => void;
          startAnchor?: { x: number; y: number; side: string } | null;
          endAnchor?: { x: number; y: number; side: string } | null;
          curveOffset?: number | null;
          elbowOffset?: number;
        };
        if (axis === "horizontal") {
          lineLike.setWaypoints(
            lineLike.waypoints.map((p) => ({ x: 2 * centerX - p.x, y: p.y })),
          );
          lineLike.setEndpoints(
            2 * centerX - lineLike.x1,
            lineLike.y1,
            2 * centerX - lineLike.x2,
            lineLike.y2,
          );
          if (typeof lineLike.curveOffset === "number") {
            lineLike.curveOffset = -lineLike.curveOffset;
          }
          if (typeof lineLike.elbowOffset === "number" && lineLike.elbowOffset !== 0) {
            lineLike.elbowOffset = -lineLike.elbowOffset;
          }
        } else {
          lineLike.setWaypoints(
            lineLike.waypoints.map((p) => ({ x: p.x, y: 2 * centerY - p.y })),
          );
          lineLike.setEndpoints(
            lineLike.x1,
            2 * centerY - lineLike.y1,
            lineLike.x2,
            2 * centerY - lineLike.y2,
          );
          if (typeof lineLike.curveOffset === "number") {
            lineLike.curveOffset = -lineLike.curveOffset;
          }
          if (typeof lineLike.elbowOffset === "number" && lineLike.elbowOffset !== 0) {
            lineLike.elbowOffset = -lineLike.elbowOffset;
          }
        }
        continue;
      }

      if (axis === "horizontal") {
        el.update({
          x: 2 * centerX - (el.x + el.width),
          angle: el.angle ? -el.angle : 0,
          flipX: !el.flipX,
        });
      } else {
        el.update({
          y: 2 * centerY - (el.y + el.height),
          angle: el.angle ? -el.angle : 0,
          flipY: !el.flipY,
        });
      }
    }
  }

  tidyGrid(ids: string[], gap = 24) {
    const targets = ids
      .map((id) => this.get(id))
      .filter((el): el is BaseElementManager => Boolean(el && !el.locked));
    if (targets.length < 2) return;

    const items = targets.map((el) => ({ el, b: el.getBounds() }));
    items.sort((a, b) => (Math.abs(a.b.y - b.b.y) < 30 ? a.b.x - b.b.x : a.b.y - b.b.y));

    const cols = Math.max(2, Math.ceil(Math.sqrt(items.length)));
    const startX = Math.min(...items.map((i) => i.b.x));
    const startY = Math.min(...items.map((i) => i.b.y));

    const colWidths: number[] = Array(cols).fill(0);
    const rows = Math.ceil(items.length / cols);
    const rowHeights: number[] = Array(rows).fill(0);

    items.forEach((item, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      colWidths[c] = Math.max(colWidths[c], item.b.width);
      rowHeights[r] = Math.max(rowHeights[r], item.b.height);
    });

    const colOffsets: number[] = [startX];
    for (let c = 1; c < cols; c++) {
      colOffsets[c] = colOffsets[c - 1] + colWidths[c - 1] + gap;
    }

    const rowOffsets: number[] = [startY];
    for (let r = 1; r < rows; r++) {
      rowOffsets[r] = rowOffsets[r - 1] + rowHeights[r - 1] + gap;
    }

    items.forEach((item, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      item.el.move(colOffsets[c] - item.b.x, rowOffsets[r] - item.b.y);
    });
  }

  getContentBounds(): { x: number; y: number; width: number; height: number } | null {
    const items = this.all;
    if (items.length === 0) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const el of items) {
      const b = el.getBounds();
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.width);
      maxY = Math.max(maxY, b.y + b.height);
    }
    if (!Number.isFinite(minX)) return null;
    return {
      x: minX,
      y: minY,
      width: Math.max(maxX - minX, 1),
      height: Math.max(maxY - minY, 1),
    };
  }

  loadFromJSON(data: unknown[]) {
    this.elements.clear();
    data.forEach((item) => {
      const el = ElementFactoryManager.fromJSON(item);
      this.elements.set(el.id, el);
    });
  }
}
