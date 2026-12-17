import { useEffect } from "react";
import { observer } from "mobx-react-lite";
import { useRootStore } from "@/store/RootStore";
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  BookmarkPlus,
  CheckSquare,
  ClipboardPaste,
  Copy,
  Crop,
  FlipHorizontal2,
  FlipVertical2,
  Grid,
  Group,
  Image,
  LayoutGrid,
  Link2,
  Lock,
  Maximize2,
  Paintbrush,
  PaintBucket,
  Scissors,
  Trash2,
  Type,
  Ungroup,
  Unlock,
} from "lucide-react";

export interface ContextMenuState {
  open: boolean;
  clientX: number;
  clientY: number;
  sceneX: number;
  sceneY: number;
}

interface CanvasContextMenuProps {
  menu: ContextMenuState;
  onClose: () => void;
  onOpenLink?: (elementId: string) => void;
  onOpenCrop?: (elementId: string) => void;
}

const CanvasContextMenu = observer(function CanvasContextMenu({
  menu,
  onClose,
  onOpenLink,
  onOpenCrop,
}: CanvasContextMenuProps) {
  const { rootStore } = useRootStore();
  const { selectionManager, canvasManager, BoardManager, elementManager, styleManager } =
    rootStore;

  useEffect(() => {
    if (!menu.open) return;
    const handleDismiss = () => onClose();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("mousedown", handleDismiss);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("mousedown", handleDismiss);
      window.removeEventListener("keydown", handleKey);
    };
  }, [menu.open, onClose]);

  if (!menu.open) return null;

  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const menuW = 220;
  const menuH = selectionManager.hasSelection ? 360 : 200;
  const left = Math.max(8, Math.min(vw - menuW - 8, menu.clientX));
  const top = Math.max(8, Math.min(vh - menuH - 8, menu.clientY));

  const selected = selectionManager.selectedElements;
  const single = selected.length === 1 ? selected[0] : null;
  const canEditLabel =
    single &&
    !single.locked &&
    (single.type === "rectangle" ||
      single.type === "circle" ||
      single.type === "diamond" ||
      single.type === "arrow" ||
      single.type === "frame");

  const run = (fn: () => void) => {
    fn();
    onClose();
  };

  return (
    <div
      style={{ left, top, width: menuW }}
      className="fixed z-50 rounded-xl border bg-popover p-1 text-popover-foreground shadow-xl ring-1 ring-foreground/10 animate-in fade-in zoom-in-95 duration-100"
      onMouseDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      {selectionManager.hasSelection && (
        <>
          {canEditLabel && (
            <button
              onClick={() => run(() => canvasManager.startLabelEditing(single.id))}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
            >
              <Type className="h-3.5 w-3.5" />
              <span>{single.label ? "Edit Label" : "Add Label"}</span>
            </button>
          )}
          {single && (
            <button
              onClick={() => run(() => onOpenLink?.(single.id))}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>{single.link ? "Edit Link" : "Attach Link"}</span>
            </button>
          )}
          {single?.type === "image" && (
            <button
              onClick={() => run(() => onOpenCrop?.(single.id))}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
            >
              <Crop className="h-3.5 w-3.5" />
              <span>Crop Image</span>
            </button>
          )}
          <button
            onClick={() =>
              run(() => {
                selectionManager.copySelected();
                rootStore.toastManager.show("Copied selection", "info");
              })
            }
            className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Copy className="h-3.5 w-3.5" />
              Copy
            </span>
            <span className="text-[10px] text-muted-foreground font-mono">⌘C</span>
          </button>
          <button
            onClick={() => run(() => selectionManager.cutSelected())}
            className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Scissors className="h-3.5 w-3.5" />
              Cut
            </span>
            <span className="text-[10px] text-muted-foreground font-mono">⌘X</span>
          </button>
          <button
            onClick={() => run(() => selectionManager.duplicateSelected())}
            className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Copy className="h-3.5 w-3.5" />
              Duplicate
            </span>
            <span className="text-[10px] text-muted-foreground font-mono">⌘D</span>
          </button>

          {selectionManager.hasMultipleSelection && (
            <button
              onClick={() => run(() => selectionManager.tidyGrid())}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Tidy Up Grid</span>
            </button>
          )}

          {selectionManager.canGroup && (
            <button
              onClick={() => run(() => selectionManager.groupSelected())}
              className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Group className="h-3.5 w-3.5" />
                Group
              </span>
              <span className="text-[10px] text-muted-foreground font-mono">⌘G</span>
            </button>
          )}

          {selectionManager.canUngroup && (
            <button
              onClick={() => run(() => selectionManager.ungroupSelected())}
              className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Ungroup className="h-3.5 w-3.5" />
                Ungroup
              </span>
              <span className="text-[10px] text-muted-foreground font-mono">⌘⇧G</span>
            </button>
          )}

          <button
            onClick={() => run(() => selectionManager.flipSelected("horizontal"))}
            className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <FlipHorizontal2 className="h-3.5 w-3.5" />
              Flip Horizontal
            </span>
            <span className="text-[10px] text-muted-foreground font-mono">⇧H</span>
          </button>
          <button
            onClick={() => run(() => selectionManager.flipSelected("vertical"))}
            className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <FlipVertical2 className="h-3.5 w-3.5" />
              Flip Vertical
            </span>
            <span className="text-[10px] text-muted-foreground font-mono">⇧V</span>
          </button>

          <button
            onClick={() => run(() => styleManager.copyStyleFromSelected())}
            className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Paintbrush className="h-3.5 w-3.5" />
              Copy Style
            </span>
            <span className="text-[10px] text-muted-foreground font-mono">⌘⌥C</span>
          </button>
          {styleManager.copiedStyle && (
            <button
              onClick={() => run(() => styleManager.pasteStyleToSelected())}
              className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <PaintBucket className="h-3.5 w-3.5" />
                Paste Style
              </span>
              <span className="text-[10px] text-muted-foreground font-mono">⌘⌥V</span>
            </button>
          )}

          <div className="my-1 h-px bg-border/60" />

          <button
            onClick={() => run(() => selectionManager.bringToFront())}
            className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <ArrowUpToLine className="h-3.5 w-3.5" />
              Bring to Front
            </span>
            <span className="text-[10px] text-muted-foreground font-mono">⌘]</span>
          </button>
          <button
            onClick={() => run(() => selectionManager.bringForward())}
            className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <ArrowUp className="h-3.5 w-3.5" />
              Bring Forward
            </span>
            <span className="text-[10px] text-muted-foreground font-mono">]</span>
          </button>
          <button
            onClick={() => run(() => selectionManager.sendBackward())}
            className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <ArrowDown className="h-3.5 w-3.5" />
              Send Backward
            </span>
            <span className="text-[10px] text-muted-foreground font-mono">[</span>
          </button>
          <button
            onClick={() => run(() => selectionManager.sendToBack())}
            className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <ArrowDownToLine className="h-3.5 w-3.5" />
              Send to Back
            </span>
            <span className="text-[10px] text-muted-foreground font-mono">⌘[</span>
          </button>

          <div className="my-1 h-px bg-border/60" />

          <button
            onClick={() => run(() => rootStore.shapeLibraryManager.saveSelectionAsItem())}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            <span>Save to Shape Library</span>
          </button>

          <button
            onClick={() => run(() => selectionManager.toggleLockSelected())}
            className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {selectionManager.allLocked ? (
                <Unlock className="h-3.5 w-3.5" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
              {selectionManager.allLocked ? "Unlock" : "Lock"}
            </span>
            <span className="text-[10px] text-muted-foreground font-mono">⌘⇧L</span>
          </button>

          <button
            onClick={() => run(() => selectionManager.deleteSelected())}
            className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs text-destructive hover:bg-destructive/15 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </span>
            <span className="text-[10px] font-mono">Del</span>
          </button>

          <div className="my-1 h-px bg-border/60" />
        </>
      )}

      <button
        onClick={() =>
          run(() => {
            if (!selectionManager.paste()) {
              rootStore.toastManager.show("Nothing to paste", "info");
            }
          })
        }
        className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <ClipboardPaste className="h-3.5 w-3.5" />
          Paste
        </span>
        <span className="text-[10px] text-muted-foreground font-mono">⌘V</span>
      </button>

      {elementManager.all.length > 0 && (
        <button
          onClick={() => run(() => selectionManager.selectAll())}
          className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <CheckSquare className="h-3.5 w-3.5" />
            Select All
          </span>
          <span className="text-[10px] text-muted-foreground font-mono">⌘A</span>
        </button>
      )}

      <button
        onClick={() => run(() => canvasManager.fitToContent())}
        className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <Maximize2 className="h-3.5 w-3.5" />
          Fit to Screen
        </span>
        <span className="text-[10px] text-muted-foreground font-mono">⇧1</span>
      </button>

      <button
        onClick={() => run(() => canvasManager.gridManager.cycleGridMode())}
        className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <Grid className="h-3.5 w-3.5" />
          Grid: {canvasManager.gridManager.gridMode}
        </span>
        <span className="text-[10px] text-muted-foreground font-mono">G</span>
      </button>

      {elementManager.all.length > 0 && (
        <button
          onClick={() =>
            run(() => {
              void BoardManager.copyPNGToClipboard({ scale: 2 });
            })
          }
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
        >
          <Image className="h-3.5 w-3.5" />
          <span>Copy Board as PNG</span>
        </button>
      )}
    </div>
  );
});

export default CanvasContextMenu;
