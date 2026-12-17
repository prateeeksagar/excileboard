import { makeAutoObservable } from "mobx";
import { nanoid } from "nanoid";
import type { RootStore } from "@/store/RootStore";
import type { ArrowElementManager } from "../elements/managers/ArrowElementManager";

export interface ShapeLibraryItem {
  id: string;
  name: string;
  category: string;
  builtIn?: boolean;
  elements: Record<string, unknown>[];
  createdAt: number;
}

const LIBRARY_STORAGE_KEY = "excileboard:library:v1";

function makePresetItem(
  id: string,
  name: string,
  category: string,
  elements: Record<string, unknown>[],
): ShapeLibraryItem {
  return {
    id,
    name,
    category,
    builtIn: true,
    elements,
    createdAt: 0,
  };
}

const BUILTIN_ITEMS: ShapeLibraryItem[] = [
  makePresetItem("lib-pill-start", "Start / End Pill", "Flowchart", [
    {
      id: "p1",
      type: "rectangle",
      x: 0,
      y: 0,
      width: 150,
      height: 56,
      strokeColor: "#0f766e",
      fillColor: "#ccfbf1",
      fillStyle: "solid",
      roughness: 1,
      cornorRadius: 28,
      label: "Start",
      fontSize: 16,
      fontBold: true,
    },
  ]),
  makePresetItem("lib-process-step", "Process Step", "Flowchart", [
    {
      id: "p2",
      type: "rectangle",
      x: 0,
      y: 0,
      width: 170,
      height: 76,
      strokeColor: "#1d4ed8",
      fillColor: "#dbeafe",
      fillStyle: "hachure",
      roughness: 1,
      cornorRadius: 10,
      label: "Process",
      fontSize: 16,
    },
  ]),
  makePresetItem("lib-decision", "Decision Node", "Flowchart", [
    {
      id: "p3",
      type: "diamond",
      x: 0,
      y: 0,
      width: 150,
      height: 110,
      strokeColor: "#b45309",
      fillColor: "#fef3c7",
      fillStyle: "solid",
      roughness: 1,
      label: "Condition?",
      fontSize: 15,
    },
  ]),
  makePresetItem("lib-api-service", "Service & Store", "Architecture", [
    {
      id: "a1",
      type: "rectangle",
      x: 0,
      y: 0,
      width: 160,
      height: 68,
      strokeColor: "#4338ca",
      fillColor: "#e0e7ff",
      fillStyle: "solid",
      roughness: 0,
      cornorRadius: 10,
      label: "API Service",
      fontSize: 15,
      fontBold: true,
    },
    {
      id: "a2",
      type: "circle",
      x: 20,
      y: 120,
      width: 120,
      height: 68,
      strokeColor: "#047857",
      fillColor: "#d1fae5",
      fillStyle: "hachure",
      roughness: 0,
      label: "Primary DB",
      fontSize: 14,
    },
    {
      id: "a3",
      type: "arrow",
      x: 80,
      y: 68,
      width: 1,
      height: 52,
      x1: 80,
      y1: 68,
      x2: 80,
      y2: 120,
      startBindingId: "a1",
      endBindingId: "a2",
      startArrowhead: "none",
      endArrowhead: "arrow",
      routing: "straight",
      strokeColor: "#334155",
      strokeWidth: 2,
      label: "queries",
    },
  ]),
  makePresetItem("lib-gateway-queue", "Gateway + Queue", "Architecture", [
    {
      id: "g1",
      type: "rectangle",
      x: 0,
      y: 0,
      width: 145,
      height: 64,
      strokeColor: "#7c3aed",
      fillColor: "#ede9fe",
      fillStyle: "solid",
      roughness: 0,
      cornorRadius: 8,
      label: "API Gateway",
      fontSize: 14,
      fontBold: true,
    },
    {
      id: "g2",
      type: "rectangle",
      x: 200,
      y: 4,
      width: 140,
      height: 56,
      strokeColor: "#c2410c",
      fillColor: "#ffedd5",
      fillStyle: "cross-hatch",
      roughness: 0,
      cornorRadius: 20,
      label: "Event Queue",
      fontSize: 14,
    },
    {
      id: "g3",
      type: "arrow",
      x: 145,
      y: 32,
      width: 55,
      height: 1,
      x1: 145,
      y1: 32,
      x2: 200,
      y2: 32,
      startBindingId: "g1",
      endBindingId: "g2",
      startArrowhead: "none",
      endArrowhead: "arrow",
      routing: "straight",
      strokeColor: "#475569",
      strokeWidth: 2,
    },
  ]),
  makePresetItem("lib-browser-card", "Browser Card", "Wireframe", [
    {
      id: "w1",
      type: "rectangle",
      x: 0,
      y: 0,
      width: 280,
      height: 180,
      strokeColor: "#334155",
      fillColor: "#ffffff",
      fillStyle: "solid",
      roughness: 0,
      cornorRadius: 12,
    },
    {
      id: "w2",
      type: "line",
      x: 0,
      y: 34,
      width: 280,
      height: 1,
      x1: 0,
      y1: 34,
      x2: 280,
      y2: 34,
      strokeColor: "#94a3b8",
      strokeWidth: 1,
    },
    {
      id: "w3",
      type: "text",
      x: 16,
      y: 10,
      width: 120,
      height: 20,
      text: "app.example.com",
      fontSize: 13,
      fontFamily: "JetBrains Mono",
      strokeColor: "#64748b",
    },
    {
      id: "w4",
      type: "rectangle",
      x: 18,
      y: 54,
      width: 244,
      height: 98,
      strokeColor: "#cbd5e1",
      fillColor: "#f8fafc",
      fillStyle: "solid",
      roughness: 0,
      cornorRadius: 8,
      label: "Hero Section",
      fontSize: 15,
    },
  ]),
  makePresetItem("lib-stat-kpi", "KPI Metric Card", "Wireframe", [
    {
      id: "k1",
      type: "rectangle",
      x: 0,
      y: 0,
      width: 190,
      height: 96,
      strokeColor: "#0f172a",
      fillColor: "#f8fafc",
      fillStyle: "solid",
      roughness: 0,
      cornorRadius: 12,
      label: "Active Users\n12,480 (+18%)",
      fontSize: 16,
      fontBold: true,
    },
  ]),
  makePresetItem("lib-pro-con", "Pros / Cons Split", "Notes", [
    {
      id: "s1",
      type: "sticky",
      x: 0,
      y: 0,
      width: 170,
      height: 140,
      strokeColor: "#14532d",
      fillColor: "#d3f9d8",
      text: "Pros:\n- Fast to build\n- Offline first",
      fontSize: 15,
    },
    {
      id: "s2",
      type: "sticky",
      x: 195,
      y: 0,
      width: 170,
      height: 140,
      strokeColor: "#7f1d1d",
      fillColor: "#ffe3e3",
      text: "Cons / Risks:\n- Storage cap\n- Large imports",
      fontSize: 15,
    },
  ]),
];

function convertExcalidrawItemElement(raw: Record<string, unknown>): Record<string, unknown> | null {
  const type = typeof raw.type === "string" ? raw.type : "";
  if (raw.isDeleted === true) return null;

  const base = {
    id: typeof raw.id === "string" ? raw.id : nanoid(),
    x: Number(raw.x ?? 0),
    y: Number(raw.y ?? 0),
    width: Math.max(4, Number(raw.width ?? 100)),
    height: Math.max(4, Number(raw.height ?? 100)),
    strokeColor: typeof raw.strokeColor === "string" ? raw.strokeColor : "#1e1e1e",
    fillColor:
      typeof raw.backgroundColor === "string"
        ? raw.backgroundColor
        : typeof raw.fillColor === "string"
          ? raw.fillColor
          : "transparent",
    fillStyle:
      raw.fillStyle === "hachure" ||
      raw.fillStyle === "cross-hatch" ||
      raw.fillStyle === "dots" ||
      raw.fillStyle === "zigzag"
        ? raw.fillStyle
        : "solid",
    roughness: raw.roughness === 0 || raw.roughness === 2 ? raw.roughness : 1,
    strokeWidth: Number(raw.strokeWidth ?? 2),
    strokeStyle:
      raw.strokeStyle === "dashed" || raw.strokeStyle === "dotted"
        ? raw.strokeStyle
        : "solid",
    opacity:
      typeof raw.opacity === "number"
        ? raw.opacity > 1
          ? Math.max(0, Math.min(1, raw.opacity / 100))
          : raw.opacity
        : 1,
    groupIds: Array.isArray(raw.groupIds)
      ? raw.groupIds.filter((g): g is string => typeof g === "string")
      : [],
  };

  if (type === "rectangle" || type === "diamond" || type === "circle") {
    return {
      ...base,
      type,
      cornorRadius: raw.roundness ? 10 : Number(raw.cornorRadius ?? 0),
      label: typeof raw.label === "string" ? raw.label : "",
    };
  }
  if (type === "ellipse") {
    return {
      ...base,
      type: "circle",
      label: typeof raw.label === "string" ? raw.label : "",
    };
  }
  if (type === "text") {
    return {
      ...base,
      type: "text",
      text: typeof raw.text === "string" ? raw.text : "Text",
      fontSize: Number(raw.fontSize ?? 18),
    };
  }
  if (type === "sticky" || type === "frame" || type === "table") {
    return { ...raw, ...base, type };
  }
  if (type === "line" || type === "arrow") {
    const pts = Array.isArray(raw.points) ? (raw.points as Array<[number, number]>) : null;
    if (pts && pts.length >= 2) {
      const start = pts[0];
      const end = pts[pts.length - 1];
      const waypoints = pts.slice(1, -1).map(([px, py]) => ({
        x: base.x + Number(px ?? 0),
        y: base.y + Number(py ?? 0),
      }));
      return {
        ...base,
        type,
        x1: base.x + Number(start[0] ?? 0),
        y1: base.y + Number(start[1] ?? 0),
        x2: base.x + Number(end[0] ?? 0),
        y2: base.y + Number(end[1] ?? 0),
        waypoints,
        endArrowhead: type === "arrow" ? "arrow" : "none",
      };
    }
    return { ...raw, ...base, type };
  }
  if (type === "freedraw" && Array.isArray(raw.points)) {
    const pts = raw.points as Array<[number, number]>;
    if (pts.length === 0) return null;
    const cmds = pts.map(([px, py], i) => `${i === 0 ? "M" : "L"} ${base.x + px} ${base.y + py}`);
    return {
      ...base,
      type: "draw",
      pathData: cmds.join(" "),
    };
  }
  if (type === "draw") {
    return { ...raw, ...base, type: "draw" };
  }
  return null;
}

export class ShapeLibraryManager {
  readonly root: RootStore;
  userItems: ShapeLibraryItem[] = [];
  private insertCounter = 0;

  constructor(root: RootStore) {
    this.root = root;
    this.loadUserItems();
    makeAutoObservable(this, { root: false });
  }

  get builtInItems(): ShapeLibraryItem[] {
    return BUILTIN_ITEMS;
  }

  get allItems(): ShapeLibraryItem[] {
    return [...this.userItems, ...BUILTIN_ITEMS];
  }

  get categories(): string[] {
    const set = new Set<string>();
    for (const item of this.allItems) set.add(item.category);
    return Array.from(set);
  }

  private loadUserItems() {
    if (typeof localStorage === "undefined") return;
    try {
      const raw = localStorage.getItem(LIBRARY_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        this.userItems = parsed.filter(
          (item): item is ShapeLibraryItem =>
            Boolean(item && typeof item === "object" && Array.isArray((item as ShapeLibraryItem).elements)),
        );
      }
    } catch {
      this.userItems = [];
    }
  }

  private persist() {
    if (typeof localStorage === "undefined") return;
    try {
      localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(this.userItems));
    } catch {
      // ignore storage quota errors
    }
  }

  saveSelectionAsItem(customName?: string): ShapeLibraryItem | null {
    const selected = this.root.selectionManager.selectedElements;
    if (selected.length === 0) return null;

    let minX = Infinity;
    let minY = Infinity;
    for (const el of selected) {
      const b = el.getBounds();
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
    }
    if (!Number.isFinite(minX)) {
      minX = 0;
      minY = 0;
    }

    const cloned = this.root.elementManager.cloneSerializedElements(
      selected.map((el) => el.toJSON()),
      -minX,
      -minY,
      false,
    );
    const serialized = cloned.map((el) => el.toJSON());

    const fallbackName =
      selected.length === 1 && selected[0].label
        ? selected[0].label.slice(0, 26)
        : `Saved Snippet ${this.userItems.length + 1}`;
    const item: ShapeLibraryItem = {
      id: nanoid(),
      name: customName?.trim() || fallbackName,
      category: "Saved",
      builtIn: false,
      elements: serialized,
      createdAt: Date.now(),
    };
    this.userItems = [item, ...this.userItems];
    this.persist();
    this.root.toastManager.show(`Saved "${item.name}" to Library`, "success");
    return item;
  }

  removeUserItem(id: string) {
    this.userItems = this.userItems.filter((item) => item.id !== id);
    this.persist();
  }

  insertItem(itemId: string): number {
    const item = this.allItems.find((entry) => entry.id === itemId);
    if (!item || item.elements.length === 0) return 0;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const temp = this.root.elementManager.cloneSerializedElements(
      item.elements,
      0,
      0,
      false,
    );
    for (const el of temp) {
      const b = el.getBounds();
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.width);
      maxY = Math.max(maxY, b.y + b.height);
    }

    const center = this.root.canvasManager.getViewportSceneCenter();
    const stagger = (this.insertCounter++ % 5) * 18;
    const itemCx = Number.isFinite(minX) ? (minX + maxX) / 2 : 0;
    const itemCy = Number.isFinite(minY) ? (minY + maxY) / 2 : 0;
    const dx = center.x - itemCx + stagger;
    const dy = center.y - itemCy + stagger;

    const inserted = this.root.elementManager.cloneSerializedElements(
      item.elements,
      dx,
      dy,
      true,
    );
    for (const el of inserted) {
      if (el.type === "arrow") {
        // Ensure bindings preserved from template clone render immediately
        const a = el as ArrowElementManager;
        a.setEndpoints(a.x1, a.y1, a.x2, a.y2);
      }
    }
    this.root.toolManager.setActiveTool("select");
    this.root.selectionManager.selectElements(inserted.map((el) => el.id));
    this.root.historyManager.snapshot();
    this.root.toastManager.show(`Inserted "${item.name}"`, "info");
    return inserted.length;
  }

  exportExcalidrawLib(): string {
    const libraryItems = this.userItems.length > 0 ? this.userItems : this.allItems;
    return JSON.stringify(
      {
        type: "excalidrawlib",
        version: 2,
        source: "excileboard",
        libraryItems: libraryItems.map((item) => ({
          id: item.id,
          name: item.name,
          category: item.category,
          status: "unpublished",
          created: item.createdAt || Date.now(),
          elements: item.elements,
        })),
      },
      null,
      2,
    );
  }

  importExcalidrawLib(rawJson: string): number {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    const itemsRaw = Array.isArray(parsed.libraryItems)
      ? parsed.libraryItems
      : Array.isArray(parsed.library)
        ? parsed.library
        : null;
    if (!itemsRaw) {
      throw new Error("Invalid .excalidrawlib file");
    }

    const imported: ShapeLibraryItem[] = [];
    for (let i = 0; i < itemsRaw.length; i++) {
      const entry = itemsRaw[i];
      let elementsRaw: Record<string, unknown>[] = [];
      let name = `Imported Item ${i + 1}`;
      let category = "Imported";

      if (Array.isArray(entry)) {
        elementsRaw = entry.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"));
      } else if (entry && typeof entry === "object") {
        const obj = entry as Record<string, unknown>;
        if (typeof obj.name === "string" && obj.name.trim()) name = obj.name.trim();
        if (typeof obj.category === "string" && obj.category.trim()) category = obj.category.trim();
        if (Array.isArray(obj.elements)) {
          elementsRaw = obj.elements.filter((x): x is Record<string, unknown> =>
            Boolean(x && typeof x === "object"),
          );
        }
      }

      const converted = elementsRaw
        .map(convertExcalidrawItemElement)
        .filter((el): el is Record<string, unknown> => el !== null);
      if (converted.length === 0) continue;

      imported.push({
        id: nanoid(),
        name,
        category,
        builtIn: false,
        elements: converted,
        createdAt: Date.now(),
      });
    }

    if (imported.length > 0) {
      this.userItems = [...imported, ...this.userItems];
      this.persist();
      this.root.toastManager.show(`Imported ${imported.length} library item(s)`, "success");
    }
    return imported.length;
  }
}
