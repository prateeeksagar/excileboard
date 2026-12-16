import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useRootStore } from "@/store/RootStore";
import { observer } from "mobx-react-lite";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Copy,
  LayoutGrid,
  Lock,
  Trash2,
  Unlock,
} from "lucide-react";

const SelectionActionsPanel = observer(function SelectionActionsPanel() {
  const { rootStore } = useRootStore();
  const { selectionManager } = rootStore;

  if (!selectionManager.hasSelection) return null;

  return (
    <div className="flex flex-col gap-2 p-1">
      <Separator className="my-1" />
      <span className="text-xs font-medium text-muted-foreground">Layers</span>
      <div className="grid grid-cols-4 gap-1">
        <Button
          size="icon-sm"
          variant="outline"
          title="Send to Back (Ctrl+[)"
          onClick={() => selectionManager.sendToBack()}
        >
          <ArrowDownToLine className="h-3.5 w-3.5" />
        </Button>
        <Button
          size="icon-sm"
          variant="outline"
          title="Send Backward ([)"
          onClick={() => selectionManager.sendBackward()}
        >
          <ArrowDown className="h-3.5 w-3.5" />
        </Button>
        <Button
          size="icon-sm"
          variant="outline"
          title="Bring Forward (])"
          onClick={() => selectionManager.bringForward()}
        >
          <ArrowUp className="h-3.5 w-3.5" />
        </Button>
        <Button
          size="icon-sm"
          variant="outline"
          title="Bring to Front (Ctrl+])"
          onClick={() => selectionManager.bringToFront()}
        >
          <ArrowUpToLine className="h-3.5 w-3.5" />
        </Button>
      </div>

      {selectionManager.hasMultipleSelection && (
        <>
          <span className="text-xs font-medium text-muted-foreground mt-1">
            Align
          </span>
          <div className="grid grid-cols-3 gap-1">
            <Button
              size="icon-sm"
              variant="outline"
              title="Align Left"
              onClick={() => selectionManager.align("left")}
            >
              <AlignStartVertical className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon-sm"
              variant="outline"
              title="Align Center Horizontally"
              onClick={() => selectionManager.align("center")}
            >
              <AlignCenterVertical className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon-sm"
              variant="outline"
              title="Align Right"
              onClick={() => selectionManager.align("right")}
            >
              <AlignEndVertical className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon-sm"
              variant="outline"
              title="Align Top"
              onClick={() => selectionManager.align("top")}
            >
              <AlignStartHorizontal className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon-sm"
              variant="outline"
              title="Align Middle Vertically"
              onClick={() => selectionManager.align("middle")}
            >
              <AlignCenterHorizontal className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon-sm"
              variant="outline"
              title="Align Bottom"
              onClick={() => selectionManager.align("bottom")}
            >
              <AlignEndHorizontal className="h-3.5 w-3.5" />
            </Button>
          </div>
        </>
      )}

      {selectionManager.hasMultipleSelection && (
        <Button
          size="sm"
          variant="outline"
          title="Auto-arrange selected items into clean grid"
          onClick={() => selectionManager.tidyGrid()}
          className="h-7 text-xs gap-1.5 w-full mt-0.5"
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          Tidy Up Grid
        </Button>
      )}

      {selectionManager.hasThreeOrMoreSelection && (
        <>
          <span className="text-xs font-medium text-muted-foreground mt-1">
            Distribute
          </span>
          <div className="grid grid-cols-2 gap-1">
            <Button
              size="sm"
              variant="outline"
              title="Distribute Horizontally"
              onClick={() => selectionManager.distribute("horizontal")}
              className="h-7 text-xs gap-1"
            >
              <AlignHorizontalSpaceAround className="h-3.5 w-3.5" />
              Horiz
            </Button>
            <Button
              size="sm"
              variant="outline"
              title="Distribute Vertically"
              onClick={() => selectionManager.distribute("vertical")}
              className="h-7 text-xs gap-1"
            >
              <AlignVerticalSpaceAround className="h-3.5 w-3.5" />
              Vert
            </Button>
          </div>
        </>
      )}

      <span className="text-xs font-medium text-muted-foreground mt-1">
        Actions
      </span>
      <div className="grid grid-cols-3 gap-1">
        <Button
          size="icon-sm"
          variant="outline"
          title="Duplicate (Ctrl+D)"
          onClick={() => selectionManager.duplicateSelected()}
        >
          <Copy className="h-3.5 w-3.5" />
        </Button>
        <Button
          size="icon-sm"
          variant={selectionManager.allLocked ? "default" : "outline"}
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
          variant="outline"
          title="Delete (Del)"
          className="text-destructive hover:text-destructive"
          onClick={() => selectionManager.deleteSelected()}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
});

export default SelectionActionsPanel;
