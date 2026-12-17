import { observer } from "mobx-react-lite";
import { useRootStore } from "@/store/RootStore";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import type { TableElementManager } from "../../elements/managers/TableElementManager";
import { Minus, Plus, Table2 } from "lucide-react";

const TableControls = observer(function TableControls() {
  const { rootStore } = useRootStore();
  const { selectionManager, historyManager } = rootStore;
  const tableEl = selectionManager.selectedElements.find(
    (el): el is TableElementManager => el.type === "table",
  );
  if (!tableEl) return null;

  const mutate = (fn: () => void) => {
    fn();
    historyManager.snapshot();
  };

  return (
    <div className="mb-2">
      <div className="flex items-center justify-between mb-1">
        <p className="text-xs font-medium text-foreground">Table Grid</p>
        <span className="text-[10px] text-muted-foreground font-mono">
          {tableEl.rows}x{tableEl.cols}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5 mb-1.5">
        <div className="flex items-center justify-between border rounded-md px-1.5 py-0.5 text-xs">
          <span className="text-muted-foreground">Rows</span>
          <div className="flex items-center gap-0.5">
            <Button
              size="icon-sm"
              variant="ghost"
              className="h-6 w-6"
              disabled={tableEl.rows <= 1}
              onClick={() => mutate(() => tableEl.removeRow())}
              title="Remove Row"
            >
              <Minus className="h-3 w-3" />
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              className="h-6 w-6"
              disabled={tableEl.rows >= 12}
              onClick={() => mutate(() => tableEl.addRow())}
              title="Add Row"
            >
              <Plus className="h-3 w-3" />
            </Button>
          </div>
        </div>

        <div className="flex items-center justify-between border rounded-md px-1.5 py-0.5 text-xs">
          <span className="text-muted-foreground">Cols</span>
          <div className="flex items-center gap-0.5">
            <Button
              size="icon-sm"
              variant="ghost"
              className="h-6 w-6"
              disabled={tableEl.cols <= 1}
              onClick={() => mutate(() => tableEl.removeCol())}
              title="Remove Column"
            >
              <Minus className="h-3 w-3" />
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              className="h-6 w-6"
              disabled={tableEl.cols >= 10}
              onClick={() => mutate(() => tableEl.addCol())}
              title="Add Column"
            >
              <Plus className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>

      <Button
        size="sm"
        variant={tableEl.headerRow ? "default" : "outline"}
        className="w-full h-7 text-xs justify-start gap-1.5"
        onClick={() => mutate(() => tableEl.toggleHeaderRow())}
      >
        <Table2 className="h-3.5 w-3.5" />
        Header Row {tableEl.headerRow ? "On" : "Off"}
      </Button>

      <Separator className="my-2" />
    </div>
  );
});

export default TableControls;
