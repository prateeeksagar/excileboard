import type { RootStore } from "@/store/RootStore";
import { makeAutoObservable } from "mobx";
import type { BoardData, BoardMeta } from "../types";
import { IndexedDBStorage } from "./IndexedDBStorage";

const BOARD_KEY = (id: string) => `board:${id}`;
const MIGRATED_KEY = "excileboard:idb_migrated";

export class BoardStorageManager {
  readonly root: RootStore;
  readonly idb = new IndexedDBStorage();
  private migrationStarted = false;

  constructor(root: RootStore) {
    this.root = root;
    makeAutoObservable(this, { root: false, idb: false });
    void this.migrateFromLocalStorage();
  }

  async migrateFromLocalStorage(): Promise<void> {
    if (this.migrationStarted || typeof localStorage === "undefined") return;
    this.migrationStarted = true;
    if (localStorage.getItem(MIGRATED_KEY) === "1") return;

    let copiedAny = false;
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("board:") && k !== "board:list") {
        keys.push(k);
      }
    }

    for (const k of keys) {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as BoardData;
        if (parsed && typeof parsed.id === "string") {
          const ok = await this.idb.putBoard(parsed);
          if (ok) copiedAny = true;
        }
      } catch {
        // skip corrupted record
      }
    }

    const listRaw = localStorage.getItem("board:list");
    if (listRaw) {
      try {
        const list = JSON.parse(listRaw) as BoardMeta[];
        if (Array.isArray(list)) {
          await this.idb.putBoardList(list);
          copiedAny = true;
        }
      } catch {
        // ignore
      }
    }

    if (copiedAny || keys.length === 0) {
      localStorage.setItem(MIGRATED_KEY, "1");
    }
  }

  async save(data: BoardData): Promise<void> {
    await this.idb.putBoard(data);
    if (typeof localStorage !== "undefined") {
      try {
        localStorage.setItem(BOARD_KEY(data.id), JSON.stringify(data));
      } catch {
        // IndexedDB already persisted huge boards even if localStorage quota fills
      }
    }
  }

  async load(id: string): Promise<BoardData | null> {
    const fromIdb = await this.idb.getBoard(id);
    if (fromIdb) return fromIdb;
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(BOARD_KEY(id));
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as BoardData;
      if (parsed) void this.idb.putBoard(parsed);
      return parsed;
    } catch {
      return null;
    }
  }

  async delete(id: string): Promise<void> {
    await this.idb.deleteBoard(id);
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(BOARD_KEY(id));
    }
  }
}
