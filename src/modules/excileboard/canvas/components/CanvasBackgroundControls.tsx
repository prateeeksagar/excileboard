import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useRootStore } from "@/store/RootStore";
import { observer } from "mobx-react-lite";

const CANVAS_BACKGROUND_COLORS: string[] = [
  "#fcfaf7", // warm white
  "#fafafa", // soft white
  "#fff9f0", // warm cream
  "#f0f4ff", // soft blue tint
  "#f0fff4", // soft mint
  "#fff0f6", // soft rose
  "#f3f0ff", // soft lavender
  "#16161c", // dark slate
  "#0f172a", // midnight navy
];

const CanvasBackgroundControls = observer(function CanvasBackgroundControls() {
  const { rootStore } = useRootStore();
  const canvasManager = rootStore.canvasManager;

  return (
    <div className="flex flex-wrap gap-1.5 max-w-[210px]">
      {CANVAS_BACKGROUND_COLORS.map((color) => (
        <Button
          key={color}
          variant="outline"
          size="icon-sm"
          style={{ backgroundColor: color }}
          className={cn(
            "h-6 w-6 border border-border/80",
            color === canvasManager.canvasBackground &&
              "ring-2 ring-primary ring-offset-1 ring-offset-background",
          )}
          onClick={() => canvasManager.setCanvasBackground(color)}
        />
      ))}
    </div>
  );
});

export default CanvasBackgroundControls;
