import type { RootStore } from "@/store/RootStore";
import { makeAutoObservable } from "mobx";
import { nanoid } from "nanoid";
import type { BoardData, BoardMeta } from "../types";

const BOARD_LIST_KEY = "board:list";

export class BoardListManager {
    readonly root: RootStore
    boards: BoardMeta[] = [];

    constructor(root: RootStore) {
        this.root = root;
        makeAutoObservable(this, { root: false })
        this.loadList()
    }

    loadList() {
        const raw = localStorage.getItem(BOARD_LIST_KEY);
        this.boards = raw ? JSON.parse(raw) : [];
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
        this.boards = this.boards.filter(b => b.id !== id);
        this.persist();
        await this.root.BoardStorageManager.delete(id);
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
        localStorage.setItem(BOARD_LIST_KEY, JSON.stringify(this.boards));
    }

    get sortedBoards(): BoardMeta[] {
        return [...this.boards].sort((a, b) => b.updatedAt - a.updatedAt);
    }

}