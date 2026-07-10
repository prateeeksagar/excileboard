import type { RootStore } from "@/store/RootStore";
import { makeAutoObservable } from "mobx";
import type { BoardData } from "../types";

const BOARD_KEY = (id: string) => `board:${id}`

export class BoardStorageManager {
    readonly root: RootStore

    constructor(root: RootStore) {
        this.root = root;
        makeAutoObservable(this, { root: false })
    }

    async save(data:BoardData): Promise<void> {
        localStorage.setItem(BOARD_KEY(data.id), JSON.stringify(data))
    }

    async load(id: string) {
        const raw = localStorage.getItem(BOARD_KEY(id));
        if(!raw) return null;
        try {
            return JSON.parse(raw) as BoardData;
        } catch {
            return null;
        }
    }

    async delete(id: string): Promise<void> {
        localStorage.removeItem(BOARD_KEY(id));
    }

}