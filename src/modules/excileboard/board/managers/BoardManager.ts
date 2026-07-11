import type { RootStore } from "@/store/RootStore";
import { makeAutoObservable, reaction } from "mobx";
import { nanoid } from "nanoid";
import type { BoardData } from "../types";

const AUTOSAVE_DELAY = 1000; // ms debounce

export class BoardManager {
  readonly root: RootStore;
  id: string = "";
  name: string = "Untitled Board";
  isSaving: boolean = false;
  lastSaved: number | null = null;

  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private disposeAutoSave: (() => void) | null = null;

  constructor(root: RootStore) {
    this.root = root;
    makeAutoObservable(this, { root: false });
  }

  async open(id: string) {
    await this.loadBoard(id);
    this.startAutoSave();

  }

  private async loadBoard(id: string) {
    const data = await this.root.BoardStorageManager.load(id);
    console.log(data);
    if (!data) {
      this.createEmptyBoard(id);
    } else {
      // restore board state
      this.restoreBoard(data);
    }
  }

  private createEmptyBoard(id: string) {
    this.id = id;
    this.root.elementManager.clear();
    this.root.historyManager.initialize();
  }

  private async restoreBoard(data: BoardData) {
    this.id = data.id;
    this.name = data.name;
    this.root.elementManager.loadFromJSON(data.elements);
    this.root.canvasManager.setCanvasBackground(data.backgroundColor);
    this.root.canvasManager.zoomManager.setZoomPercent(data.zoomPercentage);
    this.root.canvasManager.panningManager.setScroll(
      data.scrollX ?? 0,
      data.scrollY ?? 0,
    );
    this.root.historyManager.initialize();
  }

  async createBoard() {
    const id = nanoid();
    await this.loadBoard(id);
    return id;
  }

  setName(name: string) {
    this.name = name;
  }

  startAutoSave() {
    this.disposeAutoSave?.();

    //watch everything that needs savings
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
      }),
      () => this.scheduleSave(),
      { delay: 500 }, // mobx built in reaction debounce
    );
  }

  stopAutoSave() {
    this.disposeAutoSave?.();
    this.disposeAutoSave = null;
    if (this.saveTimer) clearTimeout(this.saveTimer);
  }

  private scheduleSave() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.save(), AUTOSAVE_DELAY);
  }

  private async save() {
    if (!this.id) return;
    this.isSaving = true;

    try {
      await this.root.BoardStorageManager.save(this.BoardData);
      this.lastSaved = Date.now();

      // update board list meta data
      await this.root.BoardListManager.updateMeta({
        id: this.id,
        name: this.name,
        updatedAt: this.lastSaved,
        createdAt: this.lastSaved,
      });
    } finally {
      this.isSaving = false;
    }
  }

  private get BoardData(): BoardData {
    return {
      id: this.id,
      name: this.name,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      elements: Array.from(this.root.elementManager.elements.values()).map(
        (el) => el.toJSON(),
      ),
      backgroundColor: this.root.canvasManager.canvasBackground,
      zoomPercentage: this.root.canvasManager.zoomManager.zoomPercentage,
      scrollX: this.root.canvasManager.panningManager.scrollX ?? 0,
      scrollY: this.root.canvasManager.panningManager.scrollY ?? 0,
    };
  }

  dispose() {
    this.stopAutoSave()
  }
}
