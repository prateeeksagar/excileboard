import { RootStore } from "@/store/RootStore";
import { makeAutoObservable } from "mobx";
import type { AlignMode, DistributeAxis } from "../elements/managers/ElementManager";
import type { BaseElementManager } from "../elements/managers/BaseElementManager";

const CLIPBOARD_STORAGE_KEY = "excileboard:clipboard";

export class SelectionManager {
    root: RootStore;
    selectedIds: Set<string> = new Set();
    private clipboard: Record<string, unknown>[] = [];
    private pasteCount = 0;
    private nudgeSnapshotTimer: ReturnType<typeof setTimeout> | null = null;

    constructor(root: RootStore) {
        this.root = root;
        makeAutoObservable(this, { root: false });
    }

    setSelectedIds(ids: string[]) {
        this.selectedIds = new Set(ids);

        const firstId = ids[0];
        if (firstId) {
            const el = this.root.elementManager.get(firstId);
            if (el) this.root.styleManager.applyFromElement(el);
        }
    }

    selectElements(ids: string[]) {
        const validIds = ids.filter((id) => Boolean(this.root.elementManager.get(id)));
        this.setSelectedIds(validIds);
        this.root.canvasManager.fabricSyncManager.selectFabricObjects(validIds);
    }

    selectAll() {
        const ids = this.root.elementManager.all
            .filter((el) => !el.locked)
            .map((el) => el.id);
        if (ids.length === 0) return;
        this.root.toolManager.setActiveTool("select");
        this.selectElements(ids);
    }

    get selectedElements(): BaseElementManager[] {
        return Array.from(this.selectedIds)
            .map((id) => this.root.elementManager.get(id))
            .filter((el): el is BaseElementManager => Boolean(el));
    }

    get hasSelection(): boolean {
        return this.selectedIds.size > 0;
    }

    get hasMultipleSelection(): boolean {
        return this.selectedElements.length >= 2;
    }

    get hasThreeOrMoreSelection(): boolean {
        return this.selectedElements.length >= 3;
    }

    get isAnyLocked(): boolean {
        return this.selectedElements.some((el) => el.locked);
    }

    get allLocked(): boolean {
        return (
            this.selectedElements.length > 0 &&
            this.selectedElements.every((el) => el.locked)
        );
    }

    clearSelection() {
        this.selectedIds.clear();
    }

    discardSelection() {
        this.clearSelection();
        this.root.canvasManager.fabricSyncManager.clearFabricSelection();
    }

    deleteSelected() {
        const deletableIds = this.selectedElements
            .filter((el) => !el.locked)
            .map((el) => el.id);
        if (deletableIds.length === 0) return;
        this.discardSelection();
        this.root.elementManager.removeElements(deletableIds);
        this.root.historyManager.snapshot();
    }

    duplicateSelected() {
        const ids = this.selectedElements.map((el) => el.id);
        if (ids.length === 0) return;
        const cloned = this.root.elementManager.duplicateElements(ids, 24);
        if (cloned.length === 0) return;
        this.root.toolManager.setActiveTool("select");
        const nextIds = cloned.map((el) => el.id);
        setTimeout(() => this.selectElements(nextIds), 0);
        this.root.historyManager.snapshot();
    }

    copySelected() {
        const elements = this.selectedElements;
        if (elements.length === 0) return;
        const serialized = elements.map((el) => el.toJSON());
        this.clipboard = serialized;
        this.pasteCount = 0;
        try {
            localStorage.setItem(CLIPBOARD_STORAGE_KEY, JSON.stringify(serialized));
        } catch {
            // ignore storage quota errors on clipboard cache
        }
    }

    cutSelected() {
        this.copySelected();
        this.deleteSelected();
    }

    paste(): boolean {
        let source = this.clipboard;
        if (source.length === 0) {
            try {
                const raw = localStorage.getItem(CLIPBOARD_STORAGE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (Array.isArray(parsed)) source = parsed;
                }
            } catch {
                // ignore invalid JSON
            }
        }
        if (source.length === 0) return false;

        this.pasteCount++;
        const offset = 24 * this.pasteCount;
        const cloned = this.root.elementManager.cloneSerializedElements(
            source,
            offset,
            offset,
        );
        if (cloned.length === 0) return false;

        this.root.toolManager.setActiveTool("select");
        const nextIds = cloned.map((el) => el.id);
        setTimeout(() => this.selectElements(nextIds), 0);
        this.root.historyManager.snapshot();
        return true;
    }

    nudgeSelected(dx: number, dy: number) {
        const targets = this.selectedElements.filter((el) => !el.locked);
        if (targets.length === 0) return;
        for (const el of targets) {
            el.move(dx, dy);
        }
        this.root.canvasManager.fabricSyncManager.refreshActiveSelectionCoords();
        if (this.nudgeSnapshotTimer) clearTimeout(this.nudgeSnapshotTimer);
        this.nudgeSnapshotTimer = setTimeout(() => {
            this.root.historyManager.snapshot();
        }, 300);
    }

    toggleLockSelected() {
        const targets = this.selectedElements;
        if (targets.length === 0) return;
        const nextLocked = !this.allLocked;
        for (const el of targets) {
            el.update({ locked: nextLocked } as Partial<BaseElementManager>);
        }
        if (nextLocked) {
            this.root.canvasManager.fabricSyncManager.clearFabricSelection();
        }
        this.root.historyManager.snapshot();
    }

    bringToFront() {
        const ids = Array.from(this.selectedIds);
        if (ids.length === 0) return;
        this.root.elementManager.bringToFront(ids);
        this.root.historyManager.snapshot();
    }

    sendToBack() {
        const ids = Array.from(this.selectedIds);
        if (ids.length === 0) return;
        this.root.elementManager.sendToBack(ids);
        this.root.historyManager.snapshot();
    }

    bringForward() {
        const ids = Array.from(this.selectedIds);
        if (ids.length === 0) return;
        this.root.elementManager.bringForward(ids);
        this.root.historyManager.snapshot();
    }

    sendBackward() {
        const ids = Array.from(this.selectedIds);
        if (ids.length === 0) return;
        this.root.elementManager.sendBackward(ids);
        this.root.historyManager.snapshot();
    }

    align(mode: AlignMode) {
        const ids = Array.from(this.selectedIds);
        if (ids.length < 2) return;
        this.root.elementManager.alignElements(ids, mode);
        this.root.canvasManager.fabricSyncManager.refreshActiveSelectionCoords();
        this.root.historyManager.snapshot();
    }

    distribute(axis: DistributeAxis) {
        const ids = Array.from(this.selectedIds);
        if (ids.length < 3) return;
        this.root.elementManager.distributeElements(ids, axis);
        this.root.canvasManager.fabricSyncManager.refreshActiveSelectionCoords();
        this.root.historyManager.snapshot();
    }

    tidyGrid() {
        const ids = Array.from(this.selectedIds);
        if (ids.length < 2) return;
        this.root.elementManager.tidyGrid(ids, 24);
        this.root.canvasManager.fabricSyncManager.refreshActiveSelectionCoords();
        this.root.historyManager.snapshot();
        this.root.toastManager.show("Tidied selection into grid", "success");
    }
}