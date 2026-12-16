import type { RootStore } from "@/store/RootStore";
import type { FabricObject } from "fabric";
import { makeAutoObservable, reaction } from "mobx";
import { nanoid } from "nanoid";
import type { BoardData } from "../types";
import { generateBoardThumbnail } from "../thumbnailGenerator";
import { BOARD_TEMPLATES } from "../templates";
import { ElementFactoryManager } from "../../elements/managers/ElementFactoryManager";

const AUTOSAVE_DELAY = 800; // ms debounce

export interface ExportImageOptions {
  scale?: number;
  includeBackground?: boolean;
  selectionOnly?: boolean;
}

export class BoardManager {
  readonly root: RootStore;
  id: string = "";
  name: string = "Untitled Board";
  createdAt: number = Date.now();
  isSaving: boolean = false;
  lastSaved: number | null = null;

  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private disposeAutoSave: (() => void) | null = null;

  constructor(root: RootStore) {
    this.root = root;
    makeAutoObservable(this, { root: false });
  }

  async open(id: string) {
    this.stopAutoSave();
    this.root.selectionManager.clearSelection();
    await this.loadBoard(id);
    this.startAutoSave();
  }

  private async loadBoard(id: string) {
    const data = await this.root.BoardStorageManager.load(id);
    if (!data) {
      this.createEmptyBoard(id);
    } else {
      await this.restoreBoard(data);
    }
  }

  private createEmptyBoard(id: string) {
    this.id = id;
    this.name = "Untitled Board";
    this.createdAt = Date.now();
    this.lastSaved = null;
    this.root.elementManager.clear();
    const defaultBg = this.root.themeManager.isDark ? "#16161c" : "#fcfaf7";
    this.root.canvasManager.setCanvasBackground(defaultBg);
    this.root.canvasManager.zoomManager.setZoomPercent(100);
    this.root.canvasManager.panningManager.setScroll(0, 0);
    this.root.canvasManager.gridManager.setGridMode("dots");
    this.root.canvasManager.gridManager.setSnapToGrid(false);
    this.root.historyManager.initialize();
  }

  private async restoreBoard(data: BoardData) {
    this.id = data.id;
    this.name = data.name || "Untitled Board";
    this.createdAt = data.createdAt || Date.now();
    this.lastSaved = data.updatedAt || null;
    this.root.elementManager.loadFromJSON(data.elements ?? []);
    this.root.canvasManager.setCanvasBackground(data.backgroundColor || "#fcfaf7");
    this.root.canvasManager.zoomManager.setZoomPercent(data.zoomPercentage || 100);
    this.root.canvasManager.panningManager.setScroll(
      data.scrollX ?? 0,
      data.scrollY ?? 0,
    );
    this.root.canvasManager.gridManager.setGridMode(data.gridMode ?? "dots");
    this.root.canvasManager.gridManager.setSnapToGrid(Boolean(data.snapToGrid));
    this.root.historyManager.initialize();
  }

  async createBoard() {
    const id = nanoid();
    this.createEmptyBoard(id);
    return id;
  }

  async createBoardFromTemplate(templateId: string): Promise<string> {
    const template = BOARD_TEMPLATES.find((t) => t.id === templateId);
    const id = nanoid();
    if (!template) {
      this.createEmptyBoard(id);
      return id;
    }

    const now = Date.now();
    const rawElements = template.buildElements();
    const models = rawElements.map((item) => ElementFactoryManager.fromJSON(item));
    const thumbnail = generateBoardThumbnail(models, template.backgroundColor);

    const data: BoardData = {
      id,
      name: template.name,
      createdAt: now,
      updatedAt: now,
      elements: rawElements,
      backgroundColor: template.backgroundColor,
      zoomPercentage: 100,
      scrollX: 0,
      scrollY: 0,
      gridMode: "dots",
      snapToGrid: false,
      thumbnail,
      elementCount: rawElements.length,
    };

    await this.root.BoardStorageManager.save(data);
    await this.root.BoardListManager.updateMeta({
      id: data.id,
      name: data.name,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      thumbnail: data.thumbnail,
      elementCount: data.elementCount,
    });

    return id;
  }

  async importFromJSON(rawJson: string): Promise<string> {
    const parsed = JSON.parse(rawJson);
    if (!parsed || !Array.isArray(parsed.elements)) {
      throw new Error("Invalid ExcileBoard JSON format");
    }

    const now = Date.now();
    const id = nanoid();
    const name =
      typeof parsed.name === "string" && parsed.name.trim()
        ? parsed.name.trim()
        : "Imported Board";
    const bg =
      typeof parsed.backgroundColor === "string"
        ? parsed.backgroundColor
        : "#fcfaf7";

    const models = parsed.elements.map((item: unknown) =>
      ElementFactoryManager.fromJSON(item),
    );
    const serialized = models.map((m: { toJSON: () => Record<string, unknown> }) => m.toJSON());
    const thumbnail = generateBoardThumbnail(models, bg);

    const data: BoardData = {
      id,
      name,
      createdAt: now,
      updatedAt: now,
      elements: serialized,
      backgroundColor: bg,
      zoomPercentage: 100,
      scrollX: 0,
      scrollY: 0,
      gridMode: parsed.gridMode ?? "dots",
      snapToGrid: Boolean(parsed.snapToGrid),
      thumbnail,
      elementCount: serialized.length,
    };

    await this.root.BoardStorageManager.save(data);
    await this.root.BoardListManager.updateMeta({
      id: data.id,
      name: data.name,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      thumbnail: data.thumbnail,
      elementCount: data.elementCount,
    });

    return id;
  }

  setName(name: string) {
    this.name = name;
  }

  clearCanvas() {
    this.root.selectionManager.discardSelection();
    this.root.elementManager.clear();
    this.root.historyManager.snapshot();
  }

  startAutoSave() {
    this.disposeAutoSave?.();

    this.disposeAutoSave = reaction(
      () => ({
        name: this.name,
        elements: Array.from(this.root.elementManager.elements.values()).map(
          (el) => el.toJSON(),
        ),
        backgroundColor: this.root.canvasManager.canvasBackground,
        zoomPercentage: this.root.canvasManager.zoomManager.zoomPercentage,
        scrollX: this.root.canvasManager.panningManager.scrollX,
        scrollY: this.root.canvasManager.panningManager.scrollY,
        gridMode: this.root.canvasManager.gridManager.gridMode,
        snapToGrid: this.root.canvasManager.gridManager.snapToGrid,
      }),
      () => this.scheduleSave(),
      { delay: 400 },
    );
  }

  stopAutoSave() {
    this.disposeAutoSave?.();
    this.disposeAutoSave = null;
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
  }

  private scheduleSave() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.save(), AUTOSAVE_DELAY);
  }

  async saveNow() {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    await this.save();
  }

  private async save() {
    if (!this.id) return;
    this.isSaving = true;

    try {
      const elements = this.root.elementManager.all;
      const thumbnail = generateBoardThumbnail(
        elements,
        this.root.canvasManager.canvasBackground,
      );
      const data: BoardData = {
        ...this.BoardData,
        thumbnail,
        elementCount: elements.length,
      };
      await this.root.BoardStorageManager.save(data);
      this.lastSaved = data.updatedAt;

      await this.root.BoardListManager.updateMeta({
        id: data.id,
        name: data.name,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
        thumbnail,
        elementCount: elements.length,
      });
    } finally {
      this.isSaving = false;
    }
  }

  private getExportBounds(selectionOnly: boolean) {
    const elements = selectionOnly
      ? this.root.selectionManager.selectedElements
      : this.root.elementManager.all;
    if (elements.length === 0) return null;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const el of elements) {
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
      width: Math.max(maxX - minX, 20),
      height: Math.max(maxY - minY, 20),
    };
  }

  private withExportViewport<T>(
    options: ExportImageOptions,
    runner: () => T,
  ): T | null {
    const canvas = this.root.canvasManager.canvas;
    if (!canvas) return null;

    const { includeBackground = true, selectionOnly = false } = options;
    const bounds = this.getExportBounds(selectionOnly);
    const pad = 32;

    const prevVpt = [...(canvas.viewportTransform ?? [1, 0, 0, 1, 0, 0])];
    const prevWidth = canvas.getWidth();
    const prevHeight = canvas.getHeight();
    const prevBg = canvas.backgroundColor;
    const prevGrid = this.root.canvasManager.gridManager.gridMode;
    const prevSelectedIds = Array.from(this.root.selectionManager.selectedIds);
    const selectedSet = new Set(prevSelectedIds);
    const hiddenObjects: FabricObject[] = [];

    try {
      this.root.canvasManager.fabricSyncManager.clearFabricSelection();
      this.root.canvasManager.gridManager.gridMode = "none";

      if (selectionOnly && selectedSet.size > 0) {
        for (const obj of canvas.getObjects()) {
          const id = (obj as FabricObject & { elementId?: string }).elementId;
          if (!id || !selectedSet.has(id)) {
            if (obj.visible) {
              obj.visible = false;
              hiddenObjects.push(obj);
            }
          }
        }
      }

      if (bounds) {
        const exportW = Math.ceil(bounds.width + pad * 2);
        const exportH = Math.ceil(bounds.height + pad * 2);
        canvas.setDimensions({ width: exportW, height: exportH });
        canvas.setViewportTransform([
          1,
          0,
          0,
          1,
          -bounds.x + pad,
          -bounds.y + pad,
        ]);
      }

      canvas.backgroundColor = includeBackground
        ? this.root.canvasManager.canvasBackground
        : "transparent";
      canvas.renderAll();

      return runner();
    } finally {
      for (const obj of hiddenObjects) {
        obj.visible = true;
      }
      this.root.canvasManager.gridManager.gridMode = prevGrid;
      canvas.backgroundColor = prevBg;
      canvas.setDimensions({ width: prevWidth, height: prevHeight });
      canvas.setViewportTransform(
        prevVpt as [number, number, number, number, number, number],
      );
      if (prevSelectedIds.length > 0) {
        this.root.canvasManager.fabricSyncManager.selectFabricObjects(
          prevSelectedIds,
        );
      }
      canvas.renderAll();
    }
  }

  exportToPNGDataURL(options: ExportImageOptions = {}): string | null {
    const canvas = this.root.canvasManager.canvas;
    if (!canvas) return null;
    const scale = options.scale ?? 2;
    return this.withExportViewport(options, () =>
      canvas.toDataURL({
        format: "png",
        multiplier: scale,
      }),
    );
  }

  exportToSVGString(options: ExportImageOptions = {}): string | null {
    const canvas = this.root.canvasManager.canvas;
    if (!canvas) return null;
    return this.withExportViewport(options, () => canvas.toSVG());
  }

  downloadPNG(options: ExportImageOptions = {}) {
    const dataUrl = this.exportToPNGDataURL(options);
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${this.safeFileBaseName()}.png`;
    a.click();
    this.root.toastManager.show("Exported PNG image", "success");
  }

  downloadSVG(options: ExportImageOptions = {}) {
    const svg = this.exportToSVGString(options);
    if (!svg) return;
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${this.safeFileBaseName()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    this.root.toastManager.show("Exported SVG file", "success");
  }

  async copyPNGToClipboard(options: ExportImageOptions = {}): Promise<boolean> {
    const dataUrl = this.exportToPNGDataURL(options);
    if (!dataUrl || !navigator.clipboard || typeof ClipboardItem === "undefined") {
      return false;
    }
    const base64 = dataUrl.split(",")[1];
    if (!base64) return false;
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: "image/png" });
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    this.root.toastManager.show("Copied board PNG to clipboard", "success");
    return true;
  }

  downloadJSON() {
    const payload = {
      app: "excileboard",
      version: 1,
      name: this.name,
      backgroundColor: this.root.canvasManager.canvasBackground,
      gridMode: this.root.canvasManager.gridManager.gridMode,
      snapToGrid: this.root.canvasManager.gridManager.snapToGrid,
      elements: this.root.elementManager.all.map((el) => el.toJSON()),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${this.safeFileBaseName()}.excileboard.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.root.toastManager.show("Saved JSON backup", "success");
  }

  private safeFileBaseName(): string {
    return (
      (this.name || "excileboard")
        .trim()
        .replace(/[^a-z0-9-_]+/gi, "-")
        .toLowerCase() || "excileboard"
    );
  }

  private get BoardData(): BoardData {
    const now = Date.now();
    return {
      id: this.id,
      name: this.name,
      createdAt: this.createdAt || now,
      updatedAt: now,
      elements: Array.from(this.root.elementManager.elements.values()).map(
        (el) => el.toJSON(),
      ),
      backgroundColor: this.root.canvasManager.canvasBackground,
      zoomPercentage: this.root.canvasManager.zoomManager.zoomPercentage,
      scrollX: this.root.canvasManager.panningManager.scrollX ?? 0,
      scrollY: this.root.canvasManager.panningManager.scrollY ?? 0,
      gridMode: this.root.canvasManager.gridManager.gridMode,
      snapToGrid: this.root.canvasManager.gridManager.snapToGrid,
    };
  }

  dispose() {
    this.stopAutoSave();
  }
}
