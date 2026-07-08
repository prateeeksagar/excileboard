import type { RootStore } from "@/store/RootStore";
import { makeAutoObservable } from "mobx";

type Snapshot = string; // string of json object

const MAX_LIMIT = 50;

export class HistoryManager {
    private past: Snapshot[] = [];
    private future: Snapshot[] = [];
    private isApplyingHistory: boolean = false;
    root: RootStore;

    constructor(root: RootStore) {
        this.root = root;
        makeAutoObservable(this);
    }

    snapshot() {
        if(this.isApplyingHistory) return; // dont record undo/redo as history
        const current = this.serialize();

        // avoid duplicate consecutive snapshot
        
        if (this.past[this.past.length - 1] === current) return;

        this.past.push(current);
        if(this.past.length > MAX_LIMIT) this.past.shift()

        this.future = []; // clear redo stack on new action

    }



    undo() {
        if(this.past.length <= 1) return;
        const current = this.past.pop()!;
        this.future.unshift(current);

        const previous = this.past[this.past.length - 1];
        this.restore(previous)
        
    }

    redo() {
        if(!this.future.length) return;
        const next = this.future.shift()!;
        this.past.push(next);
        this.restore(next)
    }

    private restore(snapshot:Snapshot) {
        this.isApplyingHistory = true;

        try {
            const data = JSON.parse(snapshot);
            this.root.elementManager.loadFromJSON(data);

            // Clear selection — selected elements may not exist anymore
            this.root.selectionManager.clearSelection();
        } finally {
            this.isApplyingHistory = false;
        }
    }

    private serialize(): string {
        const elements = Array.from(this.root.elementManager.elements.values());
        return JSON.stringify(elements.map(el => el.toJSON()));
    }

    get canUndo():boolean {
       return this.past.length >= 1;
    }

    get canRedo(): boolean {
        return this.future.length >= 1;
    }
    
    initialize() {
        this.past = [this.serialize()];
        this.future = [];
    }

}   