import { observer } from "mobx-react-lite";
import { useRootStore } from "@/store/RootStore";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  ChevronDown,
  ChevronUp,
  Circle,
  Diamond,
  Eye,
  EyeOff,
  Frame,
  Image as ImageIcon,
  Layers2,
  Lock,
  Minus,
  MoveRight,
  Pencil,
  Square,
  StickyNote,
  Table2,
  Trash2,
  Type,
  Unlock,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { BaseElementManager } from "../elements/managers/BaseElementManager";
import type { StickyElementManager } from "../elements/managers/StickyElementManager";
import type { TextElementManager } from "../elements/managers/TextElementManager";

function LayerIcon({ type }: { type: string }) {
  const cls = "h-3.5 w-3.5 shrink-0 text-muted-foreground";
  switch (type) {
    case "frame":
      return <Frame className={cls} />;
    case "rectangle":
      return <Square className={cls} />;
    case "circle":
      return <Circle className={cls} />;
    case "diamond":
      return <Diamond className={cls} />;
    case "arrow":
      return <MoveRight className={cls} />;
    case "line":
      return <Minus className={cls} />;
    case "draw":
      return <Pencil className={cls} />;
    case "text":
      return <Type className={cls} />;
    case "sticky":
      return <StickyNote className={cls} />;
    case "image":
      return <ImageIcon className={cls} />;
    case "table":
      return <Table2 className={cls} />;
    default:
      return <Square className={cls} />;
  }
}

function getElementTitle(el: BaseElementManager): string {
  if (el.label?.trim()) return el.label.trim();
  if (el.type === "text") {
    const txt = (el as TextElementManager).text?.trim();
    return txt ? txt.slice(0, 28) : "Text";
  }
  if (el.type === "sticky") {
    const txt = (el as StickyElementManager).text?.trim();
    return txt ? txt.slice(0, 28) : "Sticky Note";
  }
  return el.type.charAt(0).toUpperCase() + el.type.slice(1);
}

const LayersPanel = observer(function LayersPanel() {
  const { rootStore } = useRootStore();
  const {
    themeManager,
    elementManager,
    selectionManager,
    canvasManager,
    historyManager,
  } = rootStore;

  if (!themeManager.layersPanelOpen || themeManager.zenMode) return null;

  const all = elementManager.all;
  // Render top-most layer first so index matches visual front-to-back order
  const reversed = [...all].reverse();
  const frames = all.filter((el) => el.type === "frame");

  return (
    <aside
      onMouseDown={(e) => e.stopPropagation()}
      className="
        absolute top-16 right-6 z-25 w-72 max-h-[76vh]
        rounded-xl border bg-background/95 text-foreground backdrop-blur-md shadow-xl
        flex flex-col overflow-hidden
      "
    >
      <div className="flex items-center justify-between px-3 py-2.5 border-b">
        <div className="flex items-center gap-2">
          <Layers2 className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold">
            Layers ({all.length})
          </span>
        </div>
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={() => themeManager.setLayersPanelOpen(false)}
          title="Close Layers"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {frames.length > 0 && (
        <div className="px-3 py-2 border-b bg-muted/25 space-y-1">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Frames ({frames.length})
          </p>
          <div className="flex flex-wrap gap-1">
            {frames.map((frame, i) => (
              <button
                key={frame.id}
                type="button"
                onClick={() => {
                  selectionManager.selectElements([frame.id]);
                  canvasManager.focusElement(frame.id);
                }}
                className="px-2 py-0.5 rounded-md border bg-background hover:bg-accent text-[11px] font-medium truncate max-w-[120px] cursor-pointer"
                title="Jump to Frame"
              >
                {frame.label?.trim() || `Frame ${i + 1}`}
              </button>
            ))}
          </div>
        </div>
      )}

      <ScrollArea className="flex-1 min-h-[160px] p-1.5">
        {reversed.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-8">
            Canvas is empty.
          </p>
        ) : (
          <div className="space-y-0.5">
            {reversed.map((el) => {
              const isSelected = selectionManager.selectedIds.has(el.id);
              return (
                <div
                  key={el.id}
                  onClick={() => selectionManager.selectElements([el.id])}
                  onDoubleClick={() => {
                    selectionManager.selectElements([el.id]);
                    canvasManager.focusElement(el.id);
                  }}
                  className={cn(
                    "group flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs cursor-pointer transition-colors",
                    isSelected
                      ? "bg-primary/15 text-foreground font-medium"
                      : "hover:bg-accent/70 text-foreground",
                    el.hidden && "opacity-50",
                  )}
                >
                  <LayerIcon type={el.type} />
                  <span className="truncate flex-1 min-w-0">
                    {getElementTitle(el)}
                  </span>

                  <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 shrink-0">
                    <button
                      type="button"
                      title="Bring Forward"
                      onClick={(e) => {
                        e.stopPropagation();
                        elementManager.bringForward([el.id]);
                        historyManager.snapshot();
                      }}
                      className="p-0.5 rounded hover:bg-background cursor-pointer"
                    >
                      <ChevronUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title="Send Backward"
                      onClick={(e) => {
                        e.stopPropagation();
                        elementManager.sendBackward([el.id]);
                        historyManager.snapshot();
                      }}
                      className="p-0.5 rounded hover:bg-background cursor-pointer"
                    >
                      <ChevronDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title={el.hidden ? "Show Layer" : "Hide Layer"}
                      onClick={(e) => {
                        e.stopPropagation();
                        el.update({ hidden: !el.hidden } as Partial<BaseElementManager>);
                        historyManager.snapshot();
                      }}
                      className="p-0.5 rounded hover:bg-background cursor-pointer"
                    >
                      {el.hidden ? (
                        <EyeOff className="h-3 w-3 text-amber-500" />
                      ) : (
                        <Eye className="h-3 w-3" />
                      )}
                    </button>
                    <button
                      type="button"
                      title={el.locked ? "Unlock" : "Lock"}
                      onClick={(e) => {
                        e.stopPropagation();
                        el.update({ locked: !el.locked } as Partial<BaseElementManager>);
                        historyManager.snapshot();
                      }}
                      className="p-0.5 rounded hover:bg-background cursor-pointer"
                    >
                      {el.locked ? (
                        <Lock className="h-3 w-3 text-amber-500" />
                      ) : (
                        <Unlock className="h-3 w-3" />
                      )}
                    </button>
                    <button
                      type="button"
                      title="Delete Layer"
                      onClick={(e) => {
                        e.stopPropagation();
                        elementManager.removeById(el.id);
                        historyManager.snapshot();
                      }}
                      className="p-0.5 rounded hover:bg-destructive/15 hover:text-destructive cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ScrollArea>

      <div className="px-3 py-1.5 border-t text-[10px] text-muted-foreground bg-muted/20">
        Tip: Double-click any row to zoom to element
      </div>
    </aside>
  );
});

export default LayersPanel;
