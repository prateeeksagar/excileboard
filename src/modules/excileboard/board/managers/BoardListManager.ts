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

    persist() {
        localStorage.setItem(BOARD_LIST_KEY, JSON.stringify(this.boards));
    }

    get sortedBoards(): BoardMeta[] {
        return [...this.boards].sort((a, b) => b.updatedAt - a.updatedAt);
    }

}