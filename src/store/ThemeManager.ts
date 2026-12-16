import { makeAutoObservable } from "mobx";
import type { RootStore } from "@/store/RootStore";

const THEME_STORAGE_KEY = "excileboard:theme";
const LIGHT_DEFAULT_BG = "#fcfaf7";
const DARK_DEFAULT_BG = "#16161c";
const LIGHT_DEFAULT_STROKE = "#1e1e1e";
const DARK_DEFAULT_STROKE = "#f1f5f9";

export class ThemeManager {
  theme: "light" | "dark" = "light";
  zenMode: boolean = false;
  readonly root: RootStore;

  constructor(root: RootStore) {
    this.root = root;
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") {
      this.theme = saved;
    } else if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ) {
      this.theme = "dark";
    }
    this.applyDomTheme();
    makeAutoObservable(this, { root: false });
    if (this.theme === "dark") {
      this.root.canvasManager.setCanvasBackground(DARK_DEFAULT_BG);
      this.root.styleManager.updateStyle("strokeColor", DARK_DEFAULT_STROKE);
    }
  }

  get isDark(): boolean {
    return this.theme === "dark";
  }

  private applyDomTheme() {
    if (typeof document === "undefined") return;
    document.documentElement.classList.toggle("dark", this.theme === "dark");
  }

  setTheme(next: "light" | "dark") {
    this.theme = next;
    localStorage.setItem(THEME_STORAGE_KEY, next);
    this.applyDomTheme();

    // Adapt default canvas background & stroke nicely if untouched
    if (next === "dark") {
      if (this.root.canvasManager.canvasBackground === LIGHT_DEFAULT_BG) {
        this.root.canvasManager.setCanvasBackground(DARK_DEFAULT_BG);
      }
      if (this.root.styleManager.strokeColor === LIGHT_DEFAULT_STROKE) {
        this.root.styleManager.updateStyle("strokeColor", DARK_DEFAULT_STROKE);
      }
    } else {
      if (this.root.canvasManager.canvasBackground === DARK_DEFAULT_BG) {
        this.root.canvasManager.setCanvasBackground(LIGHT_DEFAULT_BG);
      }
      if (this.root.styleManager.strokeColor === DARK_DEFAULT_STROKE) {
        this.root.styleManager.updateStyle("strokeColor", LIGHT_DEFAULT_STROKE);
      }
    }
  }

  toggleTheme() {
    this.setTheme(this.isDark ? "light" : "dark");
  }

  toggleZenMode() {
    this.zenMode = !this.zenMode;
  }

  setZenMode(val: boolean) {
    this.zenMode = val;
  }
}
