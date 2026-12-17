import { makeAutoObservable } from "mobx";
import { CanvasManager } from "../modules/excileboard/canvas/managers/CanvasManager";
import { ToolManager } from "@/modules/excileboard/tools/managers/ToolManager";
import { StyleManager } from "@/modules/excileboard/tools/managers/StyleManager";
import { ElementManager } from "@/modules/excileboard/elements/managers/ElementManager";
import { EraserManager } from "@/modules/excileboard/tools/managers/EraserManager";
import { SelectionManager } from "@/modules/excileboard/selection/SelectionManager";
import { HistoryManager } from "@/modules/excileboard/history/managers/HistoryManager";
import { BoardManager } from "@/modules/excileboard/board/managers/BoardManager";
import { BoardListManager } from "@/modules/excileboard/board/managers/BoardListManager";
import { BoardStorageManager } from "@/modules/excileboard/board/managers/BoardStorageManager";
import { ShortcutManager } from "@/modules/shortcuts/managers/ShortcutManager";
import { ShapeLibraryManager } from "@/modules/excileboard/library/ShapeLibraryManager";
import { ThemeManager } from "./ThemeManager";
import { ToastManager } from "./ToastManager";

export class RootStore {
  canvasManager: CanvasManager;
  toolManager: ToolManager;
  styleManager: StyleManager;
  elementManager: ElementManager;
  eraserManager: EraserManager;
  selectionManager: SelectionManager
  historyManager: HistoryManager;
  BoardManager: BoardManager;
  BoardListManager: BoardListManager;
  BoardStorageManager: BoardStorageManager
  shortcutManager: ShortcutManager;
  shapeLibraryManager: ShapeLibraryManager;
  themeManager: ThemeManager;
  toastManager: ToastManager;

  constructor() {
    this.canvasManager = new CanvasManager(this);
    this.toolManager = new ToolManager(this);
    this.elementManager = new ElementManager(this);
    this.styleManager = new StyleManager(this)
    this.eraserManager = new EraserManager(this);
    this.selectionManager = new SelectionManager(this);
    this.historyManager = new HistoryManager(this);
    this.BoardManager = new BoardManager(this);
    this.BoardStorageManager = new BoardStorageManager(this);
    this.BoardListManager = new BoardListManager(this);
    this.shortcutManager = new ShortcutManager(this);
    this.shapeLibraryManager = new ShapeLibraryManager(this);
    this.themeManager = new ThemeManager(this);
    this.toastManager = new ToastManager();
    makeAutoObservable(this);
  }
}

const rootStore = new RootStore();

export function useRootStore() {
  return { rootStore };
}
