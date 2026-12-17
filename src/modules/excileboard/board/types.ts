export type GridMode = "none" | "dots" | "lines";

export interface BoardMeta {
    id:        string;
    name:      string;
    createdAt: number;
    updatedAt: number;
    thumbnail?: string;   // base64 preview (optional)
    elementCount?: number;
    starred?: boolean;
    tags?: string[];
    deletedAt?: number | null;
}

export interface BoardData extends BoardMeta {
    elements:         Record<string, unknown>[];   // serialized elements
    backgroundColor:  string;
    zoomPercentage:   number;
    scrollX:          number;
    scrollY:          number;
    gridMode?:        GridMode;
    snapToGrid?:      boolean;
}