export type ToolType =
  | "rectangle"
  | "diamond"
  | "circle"
  | "arrow"
  | "line"
  | "pencil"
  | "text"
  | "sticky"
  | "frame"
  | "image"
  | "laser"
  | "eraser"
  | "hand"
  | "select";

export type TOOL_OPTION = {
    name: string;
    value: ToolType
    icon: React.ReactNode
    shortcut: string | number;
}
