import { observer } from "mobx-react-lite";
import { useRootStore } from "@/store/RootStore";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  BookmarkPlus,
  Copy,
  CornerDownRight,
  Crop,
  Group,
  LayoutGrid,
  Link2,
  Lock,
  Minus,
  Move,
  MoveVertical,
  RotateCcw,
  Spline,
  Trash2,
  Type,
  Ungroup,
  Unlock,
} from "lucide-react";
import type { ArrowElementManager } from "../elements/managers/ArrowElementManager";
import type { LineElementManager } from "../elements/managers/LineElementManager";
import type { ArrowRouting } from "../types/element";

interface SelectionFloatingBarProps {
  onOpenLink?: (elementId: string) => void;
  onOpenCrop?: (elementId: string) => void;
}

const SelectionFloatingBar = observer(function SelectionFloatingBar({
  onOpenLink,
  onOpenCrop,
}: SelectionFloatingBarProps) {
  const { rootStore } = useRootStore();
  const { selectionManager, canvasManager, styleManager } = rootStore;

  if (
    !selectionManager.hasSelection ||
    canvasManager.isInteracting ||
    canvasManager.editingLabelId ||
    rootStore.themeManager.zenMode
  ) {
    return null;
  }

  const selected = selectionManager.selectedElements;
  if (selected.length === 0) return null;

  // Read zoom & scroll so bar tracks viewport smoothly
  void canvasManager.zoomManager.zoomPercentage;
  void canvasManager.panningManager.scrollX;
  void canvasManager.panningManager.scrollY;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of selected) {
    const b = el.getBounds();
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  if (!Number.isFinite(minX)) return null;

  const rect = canvasManager.sceneBoundsToViewportRect({
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  });

  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const centerX = rect.left + rect.width / 2;
  const clampedLeft = Math.max(240, Math.min(vw - 220, centerX));
  const preferredTop = rect.top - 48;
  const top = preferredTop >= 68 ? preferredTop : Math.min(rect.top + rect.height + 14, (typeof window !== "undefined" ? window.innerHeight : 800) - 96);

  const single = selected.length === 1 ? selected[0] : null;
  const canEditLabel =
    single &&
    !single.locked &&
    (single.type === "rectangle" ||
      single.type === "circle" ||
      single.type === "diamond" ||
      single.type === "arrow" ||
      single.type === "frame");

  const isSingleArrow = single?.type === "arrow";
  const arrowEl = isSingleArrow ? (single as ArrowElementManager) : null;
  const connectorEl =
    single && (single.type === "arrow" || single.type === "line")
      ? (single as ArrowElementManager | LineElementManager)
      : null;
  const connectorHasCustomShape = Boolean(
    connectorEl &&
      (connectorEl.waypoints.length > 0 ||
        (connectorEl.type === "arrow" &&
          ((connectorEl as ArrowElementManager).curveOffset !== null ||
            (connectorEl as ArrowElementManager).elbowOffset !== 0))),
  );

  const cycleRouting = () => {
    if (!arrowEl) return;
    const order: ArrowRouting[] = ["straight", "curved", "elbow"];
    const next = order[(order.indexOf(arrowEl.routing) + 1) % order.length];
    styleManager.setArrowRouting(next);
  };

  return (
    <div
      style={{ left: clampedLeft, top }}
      className="absolute -translate-x-1/2 z-20 flex items-center gap-0.5 rounded-xl border bg-background/95 text-foreground px-1.5 py-1 shadow-lg backdrop-blur-md"
      onMouseDown={(e) => e.stopPropagation()}
    >
      {canEditLabel && (
        <>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs gap-1"
            title="Edit Label (Double-click)"
            onClick={() => canvasManager.startLabelEditing(single.id)}
          >
            <Type className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {single.label ? "Edit Label" : "Add Label"}
            </span>
          </Button>
          <Separator orientation="vertical" className="h-4 mx-0.5" />
        </>
      )}

      {arrowEl && (
        <>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs gap-1 capitalize"
            title="Switch Connector Routing (Straight / Curved / Elbow)"
            onClick={cycleRouting}
          >
            {arrowEl.routing === "curved" ? (
              <Spline className="h-3.5 w-3.5" />
            ) : arrowEl.routing === "elbow" ? (
              <CornerDownRight className="h-3.5 w-3.5" />
            ) : (
              <Minus className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">{arrowEl.routing}</span>
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            title="Reverse Arrow Direction"
            onClick={() => {
              arrowEl.reverseDirection();
              styleManager.applyFromElement(arrowEl);
              rootStore.historyManager.snapshot();
            }}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </Button>
          <Separator orientation="vertical" className="h-4 mx-0.5" />
        </>
      )}

      {connectorEl && (
        <>
          <div className="flex items-center gap-0.5 rounded-md bg-muted/60 p-0.5">
            <Button
              size="icon-sm"
              variant={styleManager.connectorDragMode === "move" ? "default" : "ghost"}
              className="h-6 w-6"
              title="Hold arrow line: Move & slide along boxes"
              onClick={() => styleManager.setConnectorDragMode("move")}
            >
              <Move className="h-3 w-3" />
            </Button>
            <Button
              size="icon-sm"
              variant={styleManager.connectorDragMode === "vertical" ? "default" : "ghost"}
              className="h-6 w-6"
              title="Hold arrow line: Move strictly Up / Down (↕)"
              onClick={() => styleManager.setConnectorDragMode("vertical")}
            >
              <MoveVertical className="h-3 w-3" />
            </Button>
            <Button
              size="icon-sm"
              variant={styleManager.connectorDragMode === "bend" ? "default" : "ghost"}
              className="h-6 w-6"
              title="Hold arrow line: Bend arc / Shift elbow bridge (or hold Alt)"
              onClick={() => styleManager.setConnectorDragMode("bend")}
            >
              <Spline className="h-3 w-3" />
            </Button>
          </div>
          <Separator orientation="vertical" className="h-4 mx-0.5" />
        </>
      )}

      {connectorHasCustomShape && connectorEl && (
        <>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs gap-1"
            title="Reset connector bend / curve / elbow offset"
            onClick={() => {
              if (connectorEl.type === "arrow") {
                (connectorEl as ArrowElementManager).resetShape();
              } else {
                connectorEl.setWaypoints([]);
              }
              rootStore.historyManager.snapshot();
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset Bend</span>
          </Button>
          <Separator orientation="vertical" className="h-4 mx-0.5" />
        </>
      )}

      {single && (
        <Button
          size="icon-sm"
          variant={single.link ? "default" : "ghost"}
          title="Attach Hyperlink"
          onClick={() => onOpenLink?.(single.id)}
        >
          <Link2 className="h-3.5 w-3.5" />
        </Button>
      )}

      {single?.type === "image" && (
        <Button
          size="icon-sm"
          variant="ghost"
          title="Crop Image"
          onClick={() => onOpenCrop?.(single.id)}
        >
          <Crop className="h-3.5 w-3.5" />
        </Button>
      )}

      {selectionManager.canGroup && (
        <Button
          size="icon-sm"
          variant="ghost"
          title="Group (Ctrl+G)"
          onClick={() => selectionManager.groupSelected()}
        >
          <Group className="h-3.5 w-3.5" />
        </Button>
      )}

      {selectionManager.canUngroup && (
        <Button
          size="icon-sm"
          variant="ghost"
          title="Ungroup (Ctrl+Shift+G)"
          onClick={() => selectionManager.ungroupSelected()}
        >
          <Ungroup className="h-3.5 w-3.5" />
        </Button>
      )}

      {selectionManager.hasMultipleSelection && (
        <>
          <Button
            size="icon-sm"
            variant="ghost"
            title="Tidy Up Grid"
            onClick={() => selectionManager.tidyGrid()}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
          </Button>
          <Separator orientation="vertical" className="h-4 mx-0.5" />
        </>
      )}

      <Button
        size="icon-sm"
        variant="ghost"
        title="Save Selected to Shape Library"
        onClick={() => rootStore.shapeLibraryManager.saveSelectionAsItem()}
      >
        <BookmarkPlus className="h-3.5 w-3.5" />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        title="Bring Forward (])"
        onClick={() => selectionManager.bringForward()}
      >
        <ArrowUp className="h-3.5 w-3.5" />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        title="Send Backward ([)"
        onClick={() => selectionManager.sendBackward()}
      >
        <ArrowDown className="h-3.5 w-3.5" />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        title="Duplicate (Ctrl+D)"
        onClick={() => selectionManager.duplicateSelected()}
      >
        <Copy className="h-3.5 w-3.5" />
      </Button>
      <Button
        size="icon-sm"
        variant={selectionManager.allLocked ? "default" : "ghost"}
        title={
          selectionManager.allLocked
            ? "Unlock (Ctrl+Shift+L)"
            : "Lock (Ctrl+Shift+L)"
        }
        onClick={() => selectionManager.toggleLockSelected()}
      >
        {selectionManager.allLocked ? (
          <Unlock className="h-3.5 w-3.5" />
        ) : (
          <Lock className="h-3.5 w-3.5" />
        )}
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        className="text-destructive hover:text-destructive"
        title="Delete (Del)"
        onClick={() => selectionManager.deleteSelected()}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
});

export default SelectionFloatingBar;
