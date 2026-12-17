import type { RootStore } from "@/store/RootStore";
import { makeAutoObservable } from "mobx";
import { nanoid } from "nanoid";
import type { BoardData, BoardMeta } from "../types";
import { generateBoardThumbnail } from "../thumbnailGenerator";
import { ElementFactoryManager } from "../../elements/managers/ElementFactoryManager";

const BOARD_LIST_KEY = "board:list";
const ONBOARDED_KEY = "excileboard:onboarded_v1";

export class BoardListManager {
    readonly root: RootStore
    boards: BoardMeta[] = [];

    constructor(root: RootStore) {
        this.root = root;
        makeAutoObservable(this, { root: false })
        this.loadList()
        void this.syncFromIndexedDB()
    }

    loadList() {
        if (typeof localStorage === "undefined") {
            this.boards = [];
            return;
        }
        try {
            const raw = localStorage.getItem(BOARD_LIST_KEY);
            this.boards = raw ? JSON.parse(raw) : [];
        } catch {
            this.boards = [];
        }
    }

    async syncFromIndexedDB() {
        const storage = this.root.BoardStorageManager;
        if (!storage) return;
        const stored = await storage.idb.getBoardList();
        if (stored && stored.length > 0 && this.boards.length === 0) {
            this.boards = stored;
            if (typeof localStorage !== "undefined") {
                try {
                    localStorage.setItem(BOARD_LIST_KEY, JSON.stringify(this.boards));
                } catch {
                    // ignore
                }
            }
        }
    }

    async updateMeta(meta: BoardMeta) {
        const index = this.boards.findIndex(b => b.id === meta.id);
        if (index >= 0) {
            this.boards[index] = { ...this.boards[index], ...meta };
        } else {
            this.boards.unshift(meta);
        }
        this.persist();
    }

    async deleteBoard(id: string) {
        await this.softDeleteBoard(id);
    }

    async softDeleteBoard(id: string) {
        const index = this.boards.findIndex((b) => b.id === id);
        if (index >= 0) {
            this.boards[index] = {
                ...this.boards[index],
                deletedAt: Date.now(),
            };
            this.persist();
        }
    }

    async restoreBoard(id: string) {
        const index = this.boards.findIndex((b) => b.id === id);
        if (index >= 0) {
            this.boards[index] = {
                ...this.boards[index],
                deletedAt: null,
            };
            this.persist();
        }
    }

    async permanentlyDeleteBoard(id: string) {
        this.boards = this.boards.filter((b) => b.id !== id);
        this.persist();
        await this.root.BoardStorageManager.delete(id);
    }

    async emptyTrash() {
        const trashedIds = this.trashedBoards.map((b) => b.id);
        if (trashedIds.length === 0) return;
        this.boards = this.boards.filter((b) => !b.deletedAt);
        this.persist();
        for (const id of trashedIds) {
            await this.root.BoardStorageManager.delete(id);
        }
    }

    toggleStar(id: string) {
        const index = this.boards.findIndex((b) => b.id === id);
        if (index >= 0) {
            this.boards[index] = {
                ...this.boards[index],
                starred: !this.boards[index].starred,
            };
            this.persist();
        }
    }

    addTag(id: string, rawTag: string) {
        const tag = rawTag.trim();
        if (!tag) return;
        const index = this.boards.findIndex((b) => b.id === id);
        if (index < 0) return;
        const existing = this.boards[index].tags ?? [];
        if (existing.includes(tag)) return;
        this.boards[index] = {
            ...this.boards[index],
            tags: [...existing, tag],
        };
        this.persist();
    }

    removeTag(id: string, tag: string) {
        const index = this.boards.findIndex((b) => b.id === id);
        if (index < 0) return;
        const existing = this.boards[index].tags ?? [];
        this.boards[index] = {
            ...this.boards[index],
            tags: existing.filter((t) => t !== tag),
        };
        this.persist();
    }

    async ensureStarterPlayground(): Promise<string | null> {
        if (typeof localStorage !== "undefined") {
            if (localStorage.getItem(ONBOARDED_KEY) === "1") return null;
            localStorage.setItem(ONBOARDED_KEY, "1");
        }
        if (this.boards.length > 0) return null;

        const now = Date.now();
        const id = nanoid();
        const rawElements: Record<string, unknown>[] = [
            {
                id: "pg-frame",
                type: "frame",
                x: 60,
                y: 60,
                width: 780,
                height: 460,
                strokeColor: "#64748b",
                fillColor: "transparent",
                strokeStyle: "dashed",
                strokeWidth: 2,
                label: "Welcome Playground (Press Shift+P to Present)",
            },
            {
                id: "pg-idea",
                type: "rectangle",
                x: 100,
                y: 150,
                width: 170,
                height: 78,
                strokeColor: "#1d4ed8",
                fillColor: "#dbeafe",
                fillStyle: "hachure",
                roughness: 1,
                cornorRadius: 12,
                label: "Double-click to edit",
                fontSize: 15,
            },
            {
                id: "pg-decide",
                type: "diamond",
                x: 345,
                y: 135,
                width: 150,
                height: 108,
                strokeColor: "#b45309",
                fillColor: "#fef3c7",
                fillStyle: "solid",
                roughness: 1,
                label: "Ready to explore?",
                fontSize: 14,
            },
            {
                id: "pg-arrow",
                type: "arrow",
                x: 270,
                y: 189,
                width: 75,
                height: 1,
                x1: 270,
                y1: 189,
                x2: 345,
                y2: 189,
                startBindingId: "pg-idea",
                endBindingId: "pg-decide",
                startArrowhead: "none",
                endArrowhead: "arrow",
                routing: "straight",
                strokeColor: "#334155",
                strokeWidth: 2,
            },
            {
                id: "pg-sticky",
                type: "sticky",
                x: 560,
                y: 135,
                width: 230,
                height: 150,
                strokeColor: "#14532d",
                fillColor: "#d3f9d8",
                text: "Quick Tips:\n• A = Lasso Select\n• E = Eyedropper\n• T = Table Grid\n• Shift+R = Rulers",
                fontSize: 14,
            },
            {
                id: "pg-table",
                type: "table",
                x: 110,
                y: 300,
                width: 390,
                height: 165,
                strokeColor: "#334155",
                fillColor: "#ffffff",
                rows: 3,
                cols: 3,
                headerRow: true,
                cells: [
                    ["Shortcut", "Feature", "Wave"],
                    ["Ctrl+G", "Group Selection", "Core"],
                    ["Shift+P", "Slide Deck", "Export"],
                ],
                fontSize: 13,
            },
        ];

        const models = rawElements.map((item) => ElementFactoryManager.fromJSON(item));
        const thumbnail = generateBoardThumbnail(models, "#fcfaf7");
        const data: BoardData = {
            id,
            name: "Welcome & Feature Playground",
            createdAt: now,
            updatedAt: now,
            elements: rawElements,
            backgroundColor: "#fcfaf7",
            zoomPercentage: 100,
            scrollX: 0,
            scrollY: 0,
            gridMode: "dots",
            snapToGrid: false,
            thumbnail,
            elementCount: rawElements.length,
            starred: true,
            tags: ["Guide"],
        };
        await this.root.BoardStorageManager.save(data);
        await this.updateMeta({
            id: data.id,
            name: data.name,
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
            thumbnail: data.thumbnail,
            elementCount: data.elementCount,
            starred: true,
            tags: ["Guide"],
        });
        return id;
    }

    async duplicateBoard(id: string): Promise<string | null> {
        const source = await this.root.BoardStorageManager.load(id);
        if (!source) return null;
        const now = Date.now();
        const newId = nanoid();
        const copy: BoardData = {
            ...source,
            id: newId,
            name: `${source.name} (Copy)`,
            createdAt: now,
            updatedAt: now,
        };
        await this.root.BoardStorageManager.save(copy);
        await this.updateMeta({
            id: copy.id,
            name: copy.name,
            createdAt: copy.createdAt,
            updatedAt: copy.updatedAt,
            thumbnail: copy.thumbnail,
            elementCount: copy.elements?.length ?? 0,
        });
        return newId;
    }

    async exportBoardJSON(id: string): Promise<void> {
        const data = await this.root.BoardStorageManager.load(id);
        if (!data) return;
        const payload = {
            app: "excileboard",
            version: 1,
            name: data.name,
            backgroundColor: data.backgroundColor,
            gridMode: data.gridMode ?? "dots",
            snapToGrid: data.snapToGrid ?? false,
            elements: data.elements,
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], {
            type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${(data.name || "board").replace(/[^a-z0-9-_]+/gi, "-").toLowerCase()}.excileboard.json`;
        a.click();
        URL.revokeObjectURL(url);
    }

    async renameBoard(id: string, newName: string) {
        const now = Date.now();

        const boardData = await this.root.BoardStorageManager.load(id);
        if (boardData) {
            boardData.name = newName;
            boardData.updatedAt = now;
            await this.root.BoardStorageManager.save(boardData);
        }

        const index = this.boards.findIndex(b => b.id === id);
        if (index >= 0) {
            this.boards[index].name = newName;
            this.boards[index].updatedAt = now;
            this.persist();
        }

        if (this.root.BoardManager.id === id) {
            this.root.BoardManager.setName(newName);
        }
    }

    persist() {
        if (typeof localStorage !== "undefined") {
            try {
                localStorage.setItem(BOARD_LIST_KEY, JSON.stringify(this.boards));
            } catch {
                // ignore quota overflow
            }
        }
        void this.root.BoardStorageManager.idb.putBoardList([...this.boards]);
    }

    get sortedBoards(): BoardMeta[] {
        return [...this.boards]
            .filter((b) => !b.deletedAt)
            .sort((a, b) => {
                const starDiff = (b.starred ? 1 : 0) - (a.starred ? 1 : 0);
                if (starDiff !== 0) return starDiff;
                return b.updatedAt - a.updatedAt;
            });
    }

    get trashedBoards(): BoardMeta[] {
        return [...this.boards]
            .filter((b) => Boolean(b.deletedAt))
            .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
    }

    get starredBoards(): BoardMeta[] {
        return this.sortedBoards.filter((b) => b.starred);
    }

    get allTags(): string[] {
        const set = new Set<string>();
        for (const b of this.boards) {
            if (b.deletedAt) continue;
            for (const t of b.tags ?? []) {
                if (t) set.add(t);
            }
        }
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }

}