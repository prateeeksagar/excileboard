import type { RootStore } from "@/store/RootStore";
import type { ShortcutHandler } from "../types";

export interface ShortcutItem {
    keys: string[];
    description: string;
    category: string;
}

export class ShortcutManager {
    root: RootStore;
    private registry = new Map<string, ShortcutHandler>();
    private activeListener: ((e: KeyboardEvent) => void) | null = null;
    private activeKeyUpListener: ((e: KeyboardEvent) => void) | null = null;
    private activeBlurListener: (() => void) | null = null;
    private activePasteListener: ((e: ClipboardEvent) => void) | null = null;

    constructor(root: RootStore) {
        this.root = root;
        this.init();
    }

    init() {
        // History
        this.register("ctrl+z", () => this.root.historyManager.undo());
        this.register("ctrl+shift+z", () => this.root.historyManager.redo());
        this.register("ctrl+y", () => this.root.historyManager.redo());

        // View & Navigation
        this.register("ctrl+=", () => this.root.canvasManager.zoomManager.zoomIn());
        this.register("ctrl++", () => this.root.canvasManager.zoomManager.zoomIn());
        this.register("ctrl+-", () => this.root.canvasManager.zoomManager.zoomOut());
        this.register("ctrl+0", () => this.root.canvasManager.resetZoom());
        this.register("shift+!", () => this.root.canvasManager.fitToContent());
        this.register("shift+1", () => this.root.canvasManager.fitToContent());
        this.register("g", () => this.root.canvasManager.gridManager.cycleGridMode());
        this.register("shift+g", () => this.root.canvasManager.gridManager.toggleSnapToGrid());
        this.register("shift+r", () => this.root.themeManager.toggleRulers());
        this.register("shift+l", () => this.root.themeManager.toggleLayersPanel());
        this.register("shift+p", () => this.root.themeManager.startPresentation());
        this.register("alt+z", () => this.root.themeManager.toggleZenMode());

        // Selection & Editing
        this.register("delete", () => this.root.selectionManager.deleteSelected());
        this.register("backspace", () => this.root.selectionManager.deleteSelected());
        this.register("ctrl+a", () => this.root.selectionManager.selectAll());
        this.register("ctrl+c", () => this.handleCopy());
        this.register("ctrl+x", () => this.handleCut());
        this.register("ctrl+d", () => this.root.selectionManager.duplicateSelected());
        this.register("ctrl+g", () => this.root.selectionManager.groupSelected());
        this.register("ctrl+shift+g", () => this.root.selectionManager.ungroupSelected());
        this.register("shift+h", () => this.root.selectionManager.flipSelected("horizontal"));
        this.register("shift+v", () => this.root.selectionManager.flipSelected("vertical"));
        this.register("ctrl+alt+c", () => this.root.styleManager.copyStyleFromSelected());
        this.register("ctrl+alt+v", () => this.root.styleManager.pasteStyleToSelected());
        this.register("ctrl+shift+l", () => this.root.selectionManager.toggleLockSelected());
        this.register("]", () => this.root.selectionManager.bringForward());
        this.register("[", () => this.root.selectionManager.sendBackward());
        this.register("ctrl+]", () => this.root.selectionManager.bringToFront());
        this.register("ctrl+[", () => this.root.selectionManager.sendToBack());
        this.register("arrowup", () => this.root.selectionManager.nudgeSelected(0, -1));
        this.register("arrowdown", () => this.root.selectionManager.nudgeSelected(0, 1));
        this.register("arrowleft", () => {
            if (this.root.themeManager.isPresenting) {
                this.root.themeManager.prevSlide();
                return;
            }
            this.root.selectionManager.nudgeSelected(-1, 0);
        });
        this.register("arrowright", () => {
            if (this.root.themeManager.isPresenting) {
                this.root.themeManager.nextSlide();
                return;
            }
            this.root.selectionManager.nudgeSelected(1, 0);
        });
        this.register("shift+arrowup", () => this.root.selectionManager.nudgeSelected(0, -10));
        this.register("shift+arrowdown", () => this.root.selectionManager.nudgeSelected(0, 10));
        this.register("shift+arrowleft", () => this.root.selectionManager.nudgeSelected(-10, 0));
        this.register("shift+arrowright", () => this.root.selectionManager.nudgeSelected(10, 0));
        this.register("escape", () => {
            if (this.root.themeManager.isPresenting) {
                this.root.themeManager.stopPresentation();
                return;
            }
            if (this.root.themeManager.zenMode) {
                this.root.themeManager.setZenMode(false);
                return;
            }
            this.root.selectionManager.discardSelection();
            this.root.toolManager.setActiveTool("select");
        });

        // Tools
        this.register("q", () => this.root.toolManager.toggleToolLock());
        this.register("1", () => this.root.toolManager.setActiveTool("select"));
        this.register("a", () => this.root.toolManager.setActiveTool("lasso"));
        this.register("e", () => this.root.toolManager.setActiveTool("eyedropper"));
        this.register("h", () => this.root.toolManager.setActiveTool("hand"));
        this.register("2", () => this.root.toolManager.setActiveTool("rectangle"));
        this.register("3", () => this.root.toolManager.setActiveTool("diamond"));
        this.register("4", () => this.root.toolManager.setActiveTool("circle"));
        this.register("5", () => this.root.toolManager.setActiveTool("arrow"));
        this.register("6", () => this.root.toolManager.setActiveTool("pencil"));
        this.register("m", () => this.root.toolManager.setActiveTool("highlighter"));
        this.register("7", () => this.root.toolManager.setActiveTool("text"));
        this.register("8", () => this.root.toolManager.setActiveTool("line"));
        this.register("9", () => this.root.toolManager.setActiveTool("eraser"));
        this.register("s", () => this.root.toolManager.setActiveTool("sticky"));
        this.register("t", () => this.root.toolManager.setActiveTool("table"));
        this.register("f", () => this.root.toolManager.setActiveTool("frame"));
        this.register("i", () => this.root.toolManager.setActiveTool("image"));
        this.register("l", () => this.root.toolManager.setActiveTool("laser"));
    }

    private handleCopy() {
        this.root.selectionManager.copySelected();
        const serialized = this.root.selectionManager.selectedElements.map((el) => el.toJSON());
        if (serialized.length > 0) {
            this.root.toastManager.show(`Copied ${serialized.length} item${serialized.length > 1 ? "s" : ""}`, "info");
        }
        if (serialized.length > 0 && navigator.clipboard?.writeText) {
            void navigator.clipboard.writeText(`excileboard:${JSON.stringify(serialized)}`).catch(() => {});
        }
    }

    private handleCut() {
        const serialized = this.root.selectionManager.selectedElements.map((el) => el.toJSON());
        this.root.selectionManager.cutSelected();
        if (serialized.length > 0 && navigator.clipboard?.writeText) {
            void navigator.clipboard.writeText(`excileboard:${JSON.stringify(serialized)}`).catch(() => {});
        }
    }

    register(key: string, handler: ShortcutHandler) {
        this.registry.set(key.toLocaleLowerCase(), handler);
    }

    unregister(key: string) {
        this.registry.delete(key.toLocaleLowerCase());
    }

    private parseKey(e: KeyboardEvent): string {
        const parts: string[] = [];
        if (e.ctrlKey || e.metaKey) parts.push("ctrl");
        if (e.altKey) parts.push("alt");
        if (e.shiftKey) parts.push("shift");
        parts.push(e.key.toLocaleLowerCase());
        return parts.join("+");
    }

    private isInputFocused(): boolean {
        const activeCanvasObj = this.root.canvasManager.canvas?.getActiveObject() as
            | { isEditing?: boolean }
            | undefined;
        if (activeCanvasObj?.isEditing) return true;
        if (!document.activeElement) return false;
        const tag = document.activeElement.tagName.toLocaleLowerCase();
        return (
            tag === "input" ||
            tag === "textarea" ||
            (document.activeElement as HTMLElement).isContentEditable
        );
    }

    listen() {
        if (this.activeListener) return;

        this.activeListener = (e: KeyboardEvent) => {
            if (this.isInputFocused()) return;

            // Spacebar temporary hand pan
            if (e.code === "Space" && !e.ctrlKey && !e.metaKey && !e.altKey) {
                e.preventDefault();
                if (!e.repeat) {
                    this.root.canvasManager.setSpacePanning(true);
                }
                return;
            }

            // Let native paste event fire on Ctrl+V so OS clipboard images also work
            if ((e.ctrlKey || e.metaKey) && e.key.toLocaleLowerCase() === "v") {
                return;
            }

            const key = this.parseKey(e);
            const handler = this.registry.get(key);
            if (handler) {
                e.preventDefault();
                e.stopPropagation();
                handler();
            }
        };

        this.activeKeyUpListener = (e: KeyboardEvent) => {
            if (e.code === "Space") {
                this.root.canvasManager.setSpacePanning(false);
            }
        };

        this.activeBlurListener = () => {
            this.root.canvasManager.setSpacePanning(false);
        };

        this.activePasteListener = (e: ClipboardEvent) => {
            if (this.isInputFocused()) return;

            const items = e.clipboardData?.items;
            if (items) {
                for (const item of Array.from(items)) {
                    if (item.type.startsWith("image/")) {
                        const file = item.getAsFile();
                        if (file) {
                            e.preventDefault();
                            void this.root.canvasManager.insertImageFile(file);
                            return;
                        }
                    }
                }
            }

            const text = e.clipboardData?.getData("text/plain") ?? "";
            if (text.startsWith("excileboard:")) {
                try {
                    const parsed = JSON.parse(text.slice("excileboard:".length));
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        e.preventDefault();
                        const cloned = this.root.elementManager.cloneSerializedElements(parsed, 24, 24);
                        if (cloned.length > 0) {
                            this.root.toolManager.setActiveTool("select");
                            setTimeout(() => {
                                this.root.selectionManager.selectElements(cloned.map((c) => c.id));
                            }, 0);
                            this.root.historyManager.snapshot();
                        }
                        return;
                    }
                } catch {
                    // fallback to internal buffer
                }
            }

            if (this.root.selectionManager.paste()) {
                e.preventDefault();
            }
        };

        window.addEventListener("keydown", this.activeListener);
        window.addEventListener("keyup", this.activeKeyUpListener);
        window.addEventListener("blur", this.activeBlurListener);
        window.addEventListener("paste", this.activePasteListener);
    }

    destroy() {
        if (this.activeListener) {
            window.removeEventListener("keydown", this.activeListener);
            this.activeListener = null;
        }
        if (this.activeKeyUpListener) {
            window.removeEventListener("keyup", this.activeKeyUpListener);
            this.activeKeyUpListener = null;
        }
        if (this.activeBlurListener) {
            window.removeEventListener("blur", this.activeBlurListener);
            this.activeBlurListener = null;
        }
        if (this.activePasteListener) {
            window.removeEventListener("paste", this.activePasteListener);
            this.activePasteListener = null;
        }
    }

    getShortcutsList(): ShortcutItem[] {
        return [
            { keys: ["Ctrl", "Z"], description: "Undo last action", category: "History" },
            { keys: ["Ctrl", "Shift", "Z"], description: "Redo last undone action", category: "History" },

            { keys: ["1"], description: "Selection Pointer", category: "Tools" },
            { keys: ["A"], description: "Freeform Lasso Selection", category: "Tools" },
            { keys: ["E"], description: "Color Eyedropper (Shift for Fill)", category: "Tools" },
            { keys: ["H"], description: "Hand / Pan Tool", category: "Tools" },
            { keys: ["Space"], description: "Hold to temporarily pan canvas", category: "Tools" },
            { keys: ["2"], description: "Rectangle", category: "Tools" },
            { keys: ["3"], description: "Diamond", category: "Tools" },
            { keys: ["4"], description: "Circle / Ellipse", category: "Tools" },
            { keys: ["5"], description: "Arrow (auto-binds to shapes)", category: "Tools" },
            { keys: ["6"], description: "Freehand Pencil", category: "Tools" },
            { keys: ["M"], description: "Highlighter Marker", category: "Tools" },
            { keys: ["7"], description: "Text (or double-click canvas)", category: "Tools" },
            { keys: ["8"], description: "Line", category: "Tools" },
            { keys: ["S"], description: "Sticky Note", category: "Tools" },
            { keys: ["T"], description: "Editable Table Grid", category: "Tools" },
            { keys: ["F"], description: "Frame / Section Container", category: "Tools" },
            { keys: ["I"], description: "Insert Image", category: "Tools" },
            { keys: ["L"], description: "Laser Pointer", category: "Tools" },
            { keys: ["9"], description: "Eraser", category: "Tools" },
            { keys: ["Q"], description: "Toggle Keep Tool Active (Lock)", category: "Tools" },

            { keys: ["Double-Click"], description: "Add/Edit Shape, Frame, or Arrow Label", category: "Editing" },
            { keys: ["Ctrl", "F"], description: "Find Text on Board", category: "Canvas & View" },

            { keys: ["Ctrl", "D"], description: "Duplicate selected", category: "Editing" },
            { keys: ["Ctrl", "G"], description: "Group / Ungroup (Ctrl+Shift+G)", category: "Editing" },
            { keys: ["Shift", "H"], description: "Flip Horizontal (Shift+V Vertical)", category: "Editing" },
            { keys: ["Ctrl", "Alt", "C"], description: "Copy / Paste Style (Ctrl+Alt+V)", category: "Editing" },
            { keys: ["Ctrl", "C"], description: "Copy selected", category: "Editing" },
            { keys: ["Ctrl", "X"], description: "Cut selected", category: "Editing" },
            { keys: ["Ctrl", "V"], description: "Paste elements or image", category: "Editing" },
            { keys: ["Ctrl", "A"], description: "Select all unlocked elements", category: "Editing" },
            { keys: ["Del"], description: "Delete selected elements", category: "Editing" },
            { keys: ["Arrows"], description: "Nudge 1px (Shift for 10px)", category: "Editing" },
            { keys: ["Ctrl", "Shift", "L"], description: "Lock / Unlock selection", category: "Editing" },
            { keys: ["]"], description: "Bring Forward (Ctrl+] to Front)", category: "Editing" },
            { keys: ["["], description: "Send Backward (Ctrl+[ to Back)", category: "Editing" },

            { keys: ["Ctrl", "+"], description: "Zoom In", category: "Canvas & View" },
            { keys: ["Ctrl", "-"], description: "Zoom Out", category: "Canvas & View" },
            { keys: ["Ctrl", "0"], description: "Reset Zoom to 100%", category: "Canvas & View" },
            { keys: ["Shift", "1"], description: "Fit All Content to Screen", category: "Canvas & View" },
            { keys: ["G"], description: "Cycle Grid (Dots / Lines / Off)", category: "Canvas & View" },
            { keys: ["Shift", "G"], description: "Toggle Snap to Grid", category: "Canvas & View" },
            { keys: ["Shift", "R"], description: "Toggle Edge Rulers", category: "Canvas & View" },
            { keys: ["Shift", "L"], description: "Toggle Layers & Frames Panel", category: "Canvas & View" },
            { keys: ["Shift", "P"], description: "Present Frame Slides (Arrows to step)", category: "Canvas & View" },
            { keys: ["Alt", "Z"], description: "Toggle Zen Presentation Mode", category: "Canvas & View" },
            { keys: ["Ctrl", "K"], description: "Open Board Search & Command Palette", category: "Canvas & View" },
        ];
    }
}
