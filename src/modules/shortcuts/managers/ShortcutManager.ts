import type { RootStore } from "@/store/RootStore";
import type { ShortcutHandler } from "../types";

export class ShortcutManager {
    root: RootStore;
    private registry = new Map<string, ShortcutHandler>();
    private activeListener: ((e: KeyboardEvent) => void) | null = null;

    constructor(root: RootStore) {
        this.root = root;
        this.init();
    }

    init() {
        this.register("ctrl+z", () => this.root.historyManager.undo());
        this.register("ctrl+shift+z", () => this.root.historyManager.redo());
        this.register("ctrl+=", () => this.root.canvasManager.zoomManager.zoomIn());
        this.register("ctrl++", () => this.root.canvasManager.zoomManager.zoomIn());
        this.register("ctrl+-", () => this.root.canvasManager.zoomManager.zoomOut());
        this.register("1", () => this.root.toolManager.setActiveTool("select"));
        this.register("h", () => this.root.toolManager.setActiveTool("hand"));
        this.register("2", () => this.root.toolManager.setActiveTool("rectangle"));
        this.register("3", () => this.root.toolManager.setActiveTool("diamond"));
        this.register("4", () => this.root.toolManager.setActiveTool("circle"));
        this.register("5", () => this.root.toolManager.setActiveTool("arrow"));
        this.register("6", () => this.root.toolManager.setActiveTool("pencil"));
        this.register("7", () => this.root.toolManager.setActiveTool("text"));
        this.register("8", () => this.root.toolManager.setActiveTool("line"));
        this.register("9", () => this.root.toolManager.setActiveTool("eraser"));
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
        if (!document.activeElement) return false;
        const tag = document.activeElement.tagName.toLocaleLowerCase();
        return tag === "input" || tag === "textarea" || (document.activeElement as HTMLElement).isContentEditable;
    }

    listen() {
        if (this.activeListener) return; // avoid duplicate listeners

        this.activeListener = (e: KeyboardEvent) => {
            if (this.isInputFocused()) return;
            const key = this.parseKey(e);
            const handler = this.registry.get(key);
            if (handler) {
                e.preventDefault();
                e.stopPropagation();
                handler();
            }
        };

        window.addEventListener("keydown", this.activeListener);
    }

    destroy() {
        if (this.activeListener) {
            window.removeEventListener("keydown", this.activeListener);
            this.activeListener = null;
        }
    }

    getShortcutsList() {
        return [
            { keys: ["Ctrl", "Z"], description: "Undo last action", category: "History" },
            { keys: ["Ctrl", "Shift", "Z"], description: "Redo last undone action", category: "History" },
            { keys: ["Ctrl", "+"], description: "Zoom In", category: "Canvas View" },
            { keys: ["Ctrl", "-"], description: "Zoom Out", category: "Canvas View" },
            { keys: ["1"], description: "Select Selection Pointer Tool", category: "Tools" },
            { keys: ["H"], description: "Select Hand / Canvas Grab Tool", category: "Tools" },
            { keys: ["2"], description: "Select Rectangle Tool", category: "Tools" },
            { keys: ["3"], description: "Select Diamond Tool", category: "Tools" },
            { keys: ["4"], description: "Select Circle Tool", category: "Tools" },
            { keys: ["5"], description: "Select Arrow Tool", category: "Tools" },
            { keys: ["6"], description: "Select Pencil Tool", category: "Tools" },
            { keys: ["7"], description: "Select Text Tool", category: "Tools" },
            { keys: ["8"], description: "Select Line Tool", category: "Tools" },
            { keys: ["9"], description: "Select Eraser Tool", category: "Tools" },
        ];
    }
}