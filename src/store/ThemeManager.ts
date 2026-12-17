import { makeAutoObservable } from "mobx";
import type { RootStore } from "@/store/RootStore";

const THEME_STORAGE_KEY = "excileboard:theme";
const RULERS_STORAGE_KEY = "excileboard:rulers";
const WHEEL_STORAGE_KEY = "excileboard:wheelBehavior";
const LIGHT_DEFAULT_BG = "#fcfaf7";
const DARK_DEFAULT_BG = "#16161c";
const LIGHT_DEFAULT_STROKE = "#1e1e1e";
const DARK_DEFAULT_STROKE = "#f1f5f9";

export class ThemeManager {
  theme: "light" | "dark" = "light";
  zenMode: boolean = false;
  showRulers: boolean = false;
  wheelBehavior: "pan" | "zoom" = "pan";
  layersPanelOpen: boolean = false;
  libraryPanelOpen: boolean = false;
  mermaidDialogOpen: boolean = false;
  preferencesDialogOpen: boolean = false;
  isPresenting: boolean = false;
  currentSlideIndex: number = 0;
  readonly root: RootStore;

  constructor(root: RootStore) {
    this.root = root;
    const saved =
      typeof localStorage !== "undefined"
        ? localStorage.getItem(THEME_STORAGE_KEY)
        : null;
    if (saved === "dark" || saved === "light") {
      this.theme = saved;
    } else if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ) {
      this.theme = "dark";
    }
    if (typeof localStorage !== "undefined") {
      this.showRulers = localStorage.getItem(RULERS_STORAGE_KEY) === "true";
      const wb = localStorage.getItem(WHEEL_STORAGE_KEY);
      if (wb === "zoom" || wb === "pan") this.wheelBehavior = wb;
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
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    }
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

  toggleRulers() {
    this.setShowRulers(!this.showRulers);
  }

  setShowRulers(val: boolean) {
    this.showRulers = val;
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(RULERS_STORAGE_KEY, String(val));
    }
  }

  setWheelBehavior(val: "pan" | "zoom") {
    this.wheelBehavior = val;
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(WHEEL_STORAGE_KEY, val);
    }
  }

  setLayersPanelOpen(val: boolean) {
    this.layersPanelOpen = val;
    if (val) this.libraryPanelOpen = false;
  }

  toggleLayersPanel() {
    this.setLayersPanelOpen(!this.layersPanelOpen);
  }

  setLibraryPanelOpen(val: boolean) {
    this.libraryPanelOpen = val;
    if (val) this.layersPanelOpen = false;
  }

  toggleLibraryPanel() {
    this.setLibraryPanelOpen(!this.libraryPanelOpen);
  }

  setMermaidDialogOpen(val: boolean) {
    this.mermaidDialogOpen = val;
  }

  setPreferencesDialogOpen(val: boolean) {
    this.preferencesDialogOpen = val;
  }

  get slideFrames() {
    const frames = this.root.elementManager.all.filter(
      (el) => el.type === "frame" && !el.hidden,
    );
    return [...frames].sort((a, b) => {
      const bandA = Math.round(a.y / 260);
      const bandB = Math.round(b.y / 260);
      if (bandA !== bandB) return bandA - bandB;
      return a.x - b.x;
    });
  }

  startPresentation(startFrameId?: string) {
    const slides = this.slideFrames;
    if (slides.length === 0) {
      this.root.toastManager.show(
        "Add at least one Frame (F) to present slides",
        "info",
      );
      return;
    }
    this.layersPanelOpen = false;
    this.libraryPanelOpen = false;
    this.zenMode = true;
    this.isPresenting = true;
    const idx = startFrameId
      ? Math.max(0, slides.findIndex((s) => s.id === startFrameId))
      : 0;
    this.goToSlide(idx);
  }

  stopPresentation() {
    this.isPresenting = false;
    this.zenMode = false;
  }

  goToSlide(index: number) {
    const slides = this.slideFrames;
    if (slides.length === 0) {
      this.stopPresentation();
      return;
    }
    const clamped = ((index % slides.length) + slides.length) % slides.length;
    this.currentSlideIndex = clamped;
    const target = slides[clamped];
    this.root.selectionManager.discardSelection();
    this.root.canvasManager.focusBounds(target.getBounds(), 48);
  }

  nextSlide() {
    this.goToSlide(this.currentSlideIndex + 1);
  }

  prevSlide() {
    this.goToSlide(this.currentSlideIndex - 1);
  }
}
