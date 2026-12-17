export type ToolType =
  | "rectangle"
  | "diamond"
  | "circle"
  | "arrow"
  | "line"
  | "pencil"
  | "highlighter"
  | "text"
  | "sticky"
  | "frame"
  | "table"
  | "image"
  | "laser"
  | "lasso"
  | "eyedropper"
  | "eraser"
  | "hand"
  | "select";

export type TOOL_OPTION = {
    name: string;
    value: ToolType
    icon: React.ReactNode
    shortcut: string | number;
}
