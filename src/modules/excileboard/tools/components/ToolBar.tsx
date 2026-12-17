import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Kbd } from "@/components/ui/kbd";
import { observer } from "mobx-react-lite";
import type { TOOL_OPTION } from "../../types/tools";
import {
  Circle as CircleIcon,
  Diamond,
  EraserIcon,
  Frame,
  Hand,
  Highlighter,
  ImagePlus,
  Lasso,
  Lock,
  Minus,
  MousePointer2,
  MoveRight,
  Pencil,
  Pipette,
  Sparkles,
  Square,
  StickyNote,
  Table2,
  Type,
  Unlock,
} from "lucide-react";
import { useRootStore } from "@/store/RootStore";
import { cn } from "@/lib/utils";

const tools: TOOL_OPTION[] = [
  { name: "Hand (Pan)", value: "hand", icon: <Hand className="h-4 w-4" />, shortcut: "H" },
  { name: "Select", value: "select", icon: <MousePointer2 className="h-4 w-4" />, shortcut: 1 },
  { name: "Lasso Select", value: "lasso", icon: <Lasso className="h-4 w-4" />, shortcut: "A" },
  { name: "Rectangle", value: "rectangle", icon: <Square className="h-4 w-4" />, shortcut: 2 },
  { name: "Diamond", value: "diamond", icon: <Diamond className="h-4 w-4" />, shortcut: 3 },
  { name: "Circle", value: "circle", icon: <CircleIcon className="h-4 w-4" />, shortcut: 4 },
  { name: "Arrow", value: "arrow", icon: <MoveRight className="h-4 w-4" />, shortcut: 5 },
  { name: "Pencil", value: "pencil", icon: <Pencil className="h-4 w-4" />, shortcut: 6 },
  { name: "Highlighter", value: "highlighter", icon: <Highlighter className="h-4 w-4" />, shortcut: "M" },
  { name: "Text", value: "text", icon: <Type className="h-4 w-4" />, shortcut: 7 },
  { name: "Line", value: "line", icon: <Minus className="h-4 w-4" />, shortcut: 8 },
  { name: "Sticky Note", value: "sticky", icon: <StickyNote className="h-4 w-4" />, shortcut: "S" },
  { name: "Table Grid", value: "table", icon: <Table2 className="h-4 w-4" />, shortcut: "T" },
  { name: "Frame", value: "frame", icon: <Frame className="h-4 w-4" />, shortcut: "F" },
  { name: "Insert Image", value: "image", icon: <ImagePlus className="h-4 w-4" />, shortcut: "I" },
  { name: "Eyedropper", value: "eyedropper", icon: <Pipette className="h-4 w-4" />, shortcut: "E" },
  { name: "Laser Pointer", value: "laser", icon: <Sparkles className="h-4 w-4" />, shortcut: "L" },
  { name: "Eraser", value: "eraser", icon: <EraserIcon className="h-4 w-4" />, shortcut: 9 },
];

const ToolBar = observer(function ToolBar() {
  const { rootStore } = useRootStore();
  const { toolManager } = rootStore;

  return (
    <div className="bg-background/95 text-foreground backdrop-blur-md p-1.5 flex flex-row items-center gap-1 rounded-xl shadow-lg border relative">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            size="icon-lg"
            variant={toolManager.toolLocked ? "default" : "ghost"}
            onClick={() => toolManager.toggleToolLock()}
            className="h-9 w-9"
          >
            {toolManager.toolLocked ? (
              <Lock className="h-3.5 w-3.5" />
            ) : (
              <Unlock className="h-3.5 w-3.5 text-muted-foreground" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          Keep Selected Tool Active <Kbd className="ml-1.5">Q</Kbd>
        </TooltipContent>
      </Tooltip>

      <Separator orientation="vertical" className="h-6 mx-0.5" />

      {tools.map(({ name, value, icon, shortcut }) => {
        const isActive = toolManager.activeTool === value;
        return (
          <Tooltip key={value}>
            <TooltipTrigger asChild>
              <div className="relative">
                <Button
                  size="icon-lg"
                  variant={isActive ? "default" : "ghost"}
                  className={cn("h-9 w-9 hover:ring-1 font-thin", isActive && "shadow-xs")}
                  onClick={() => toolManager.setActiveTool(value)}
                >
                  {icon}
                </Button>
                <span
                  className={cn(
                    "pointer-events-none absolute bottom-0.5 right-1 text-[8px] font-medium leading-none",
                    isActive ? "text-primary-foreground/90" : "text-muted-foreground",
                  )}
                >
                  {shortcut}
                </span>
              </div>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              {name} <Kbd className="ml-1.5">{shortcut}</Kbd>
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
});

export default ToolBar;
