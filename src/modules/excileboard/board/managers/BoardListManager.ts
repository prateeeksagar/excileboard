import type { RootStore } from "@/store/RootStore";
import { makeAutoObservable } from "mobx";
import type { BoardMeta } from "../types";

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
            this.boards[index] = meta;
        } else {
            this.boards.unshift(meta);    // new board goes to top
        }
        this.persist();
    }

    async deleteBoard(id: string) {
        this.boards = this.boards.filter(b => b.id !== id);
        this.persist();
        await this.root.BoardStorageManager.delete(id);
    }

    async renameBoard(id: string, newName: string) {
        const now = Date.now();
        
        // 1. Update the actual board data in storage
        const boardData = await this.root.BoardStorageManager.load(id);
        if (boardData) {
            boardData.name = newName;
            boardData.updatedAt = now;
            await this.root.BoardStorageManager.save(boardData);
        }

        // 2. Update the metadata list in memory & storage
        const index = this.boards.findIndex(b => b.id === id);
        if (index >= 0) {
            this.boards[index].name = newName;
            this.boards[index].updatedAt = now;
            this.persist();
        }

        // 3. Update the active BoardManager name if it's currently open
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