import { observer } from "mobx-react-lite";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useRootStore } from "@/store/RootStore";
import type { StickyElementManager } from "../../elements/managers/StickyElementManager";
import type { TableElementManager } from "../../elements/managers/TableElementManager";
import type { TextElementManager } from "../../elements/managers/TextElementManager";
import { SlidersHorizontal } from "lucide-react";

const PreferencesStatsDialog = observer(function PreferencesStatsDialog() {
  const { rootStore } = useRootStore();
  const { themeManager, canvasManager, elementManager } = rootStore;
  const { gridManager } = canvasManager;

  const elements = elementManager.all;
  const bounds = elementManager.getContentBounds();

  const counts = {
    shapes: 0,
    connectors: 0,
    textAndStickies: 0,
    framesAndTables: 0,
    drawings: 0,
    images: 0,
    words: 0,
  };

  for (const el of elements) {
    if (el.type === "rectangle" || el.type === "circle" || el.type === "diamond") {
      counts.shapes++;
    } else if (el.type === "arrow" || el.type === "line") {
      counts.connectors++;
    } else if (el.type === "text" || el.type === "sticky") {
      counts.textAndStickies++;
    } else if (el.type === "frame" || el.type === "table") {
      counts.framesAndTables++;
    } else if (el.type === "draw") {
      counts.drawings++;
    } else if (el.type === "image") {
      counts.images++;
    }

    const parts: string[] = [];
    if (el.label) parts.push(el.label);
    if (el.type === "text") parts.push((el as TextElementManager).text || "");
    if (el.type === "sticky") parts.push((el as StickyElementManager).text || "");
    if (el.type === "table") {
      const tbl = el as TableElementManager;
      for (const row of tbl.cells) parts.push(...row);
    }
    const text = parts.join(" ").trim();
    if (text) {
      counts.words += text.split(/\s+/).filter(Boolean).length;
    }
  }

  return (
    <Dialog
      open={themeManager.preferencesDialogOpen}
      onOpenChange={(open) => themeManager.setPreferencesDialogOpen(open)}
    >
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-primary" />
            Canvas Preferences & Board Stats
          </DialogTitle>
          <DialogDescription>
            Customize canvas behavior and inspect current board metrics.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Canvas Settings
            </p>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span>Grid Spacing</span>
              <div className="flex items-center gap-1">
                {[10, 20, 40].map((size) => (
                  <Button
                    key={size}
                    size="sm"
                    variant={gridManager.gridSize === size ? "default" : "outline"}
                    className="h-7 px-2.5 text-xs font-mono"
                    onClick={() => gridManager.setGridSize(size)}
                  >
                    {size}px
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span>Grid Appearance</span>
              <div className="flex items-center gap-1">
                {(["dots", "lines", "none"] as const).map((mode) => (
                  <Button
                    key={mode}
                    size="sm"
                    variant={gridManager.gridMode === mode ? "default" : "outline"}
                    className="h-7 px-2.5 text-xs capitalize"
                    onClick={() => gridManager.setGridMode(mode)}
                  >
                    {mode === "none" ? "Off" : mode}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span>Mouse Wheel Behavior</span>
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant={themeManager.wheelBehavior === "pan" ? "default" : "outline"}
                  className="h-7 px-2.5 text-xs"
                  onClick={() => themeManager.setWheelBehavior("pan")}
                >
                  Pan Canvas
                </Button>
                <Button
                  size="sm"
                  variant={themeManager.wheelBehavior === "zoom" ? "default" : "outline"}
                  className="h-7 px-2.5 text-xs"
                  onClick={() => themeManager.setWheelBehavior("zoom")}
                >
                  Zoom Canvas
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <Button
                size="sm"
                variant={gridManager.snapToGrid ? "default" : "outline"}
                className="h-8 text-xs"
                onClick={() => gridManager.toggleSnapToGrid()}
              >
                Snap to Grid
              </Button>
              <Button
                size="sm"
                variant={gridManager.smartGuidesEnabled ? "default" : "outline"}
                className="h-8 text-xs"
                onClick={() => gridManager.toggleSmartGuides()}
              >
                Smart Guides
              </Button>
              <Button
                size="sm"
                variant={themeManager.showRulers ? "default" : "outline"}
                className="h-8 text-xs"
                onClick={() => themeManager.toggleRulers()}
              >
                Rulers (⇧R)
              </Button>
            </div>
          </div>

          <Separator />

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Board Statistics
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "Total Elements", value: elements.length },
                { label: "Total Words", value: counts.words },
                { label: "Shapes", value: counts.shapes },
                { label: "Connectors", value: counts.connectors },
                { label: "Notes & Text", value: counts.textAndStickies },
                { label: "Frames & Tables", value: counts.framesAndTables },
                { label: "Freehand Strokes", value: counts.drawings },
                { label: "Images", value: counts.images },
                {
                  label: "Canvas Span",
                  value: bounds
                    ? `${Math.round(bounds.width)}×${Math.round(bounds.height)}`
                    : "Empty",
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-lg border bg-muted/35 px-2.5 py-2"
                >
                  <p className="text-[10px] text-muted-foreground truncate">
                    {stat.label}
                  </p>
                  <p className="text-sm font-semibold font-mono mt-0.5 truncate">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
});

export default PreferencesStatsDialog;
