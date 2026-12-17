import { makeObservable, observable } from "mobx";
import { BaseElementManager, type ElementStyle } from "./BaseElementManager";

export class TableElementManager extends BaseElementManager {
  readonly type = "table" as const;
  rows: number = 3;
  cols: number = 3;
  cells: string[][] = [];
  headerRow: boolean = true;

  constructor(
    x: number,
    y: number,
    width: number = 360,
    height: number = 160,
    style: ElementStyle = {},
    id?: string,
  ) {
    super(
      x,
      y,
      width || 360,
      height || 160,
      {
        ...style,
        roughness: style.roughness ?? 0,
      },
      id,
    );
    this.cells = this.buildDefaultCells(this.rows, this.cols);
    makeObservable(this, {
      rows: observable,
      cols: observable,
      cells: observable,
      headerRow: observable,
    });
  }

  private buildDefaultCells(rows: number, cols: number): string[][] {
    return Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) =>
        r === 0 ? `Header ${c + 1}` : "",
      ),
    );
  }

  setCell(row: number, col: number, value: string) {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return;
    const next = this.cells.map((r) => [...r]);
    while (next.length < this.rows) next.push(Array(this.cols).fill(""));
    next[row][col] = value;
    this.cells = next;
  }

  addRow() {
    this.rows += 1;
    this.cells = [...this.cells, Array(this.cols).fill("")];
    this.height += Math.max(36, Math.round(this.height / Math.max(1, this.rows - 1)));
  }

  removeRow() {
    if (this.rows <= 1) return;
    const rowH = this.height / this.rows;
    this.rows -= 1;
    this.cells = this.cells.slice(0, this.rows);
    this.height = Math.max(48, Math.round(this.height - rowH));
  }

  addCol() {
    this.cols += 1;
    this.cells = this.cells.map((row, r) => [
      ...row,
      r === 0 && this.headerRow ? `Header ${this.cols}` : "",
    ]);
    this.width += Math.max(80, Math.round(this.width / Math.max(1, this.cols - 1)));
  }

  removeCol() {
    if (this.cols <= 1) return;
    const colW = this.width / this.cols;
    this.cols -= 1;
    this.cells = this.cells.map((row) => row.slice(0, this.cols));
    this.width = Math.max(80, Math.round(this.width - colW));
  }

  toggleHeaderRow() {
    this.headerRow = !this.headerRow;
  }

  toJSON() {
    return {
      ...super.toJSON(),
      rows: this.rows,
      cols: this.cols,
      cells: this.cells.map((r) => [...r]),
      headerRow: this.headerRow,
    };
  }
}
