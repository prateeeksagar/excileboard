export interface BoardMeta {
    id:        string;
    name:      string;
    createdAt: number;
    updatedAt: number;
    thumbnail?: string;   // base64 preview (optional)
}

export interface BoardData extends BoardMeta {
    elements:         any[];   // serialized elements
    backgroundColor:  string;
    zoomPercentage:             number;
    scrollX:          number;
    scrollY:          number;
}