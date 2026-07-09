import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useRootStore } from "@/store/RootStore"
import { observer } from "mobx-react-lite"

const CANVAS_BACKGROUND_COLORS: string[] = [
    "#fcfaf7",  // warm white
    "#fafafa",  // soft white
    "#fff9f0",  // warm cream
    "#f0f4ff",  // soft blue tint
    "#f0fff4",  // soft mint
    "#fff0f6",  // soft rose
    "#fffbe6",  // soft yellow
    "#f3f0ff",  // soft lavender
    "#e8f4fd",  // sky blue
];
function CanvasBackgroundControls() {
    const { rootStore } = useRootStore()
    const canvasManager = rootStore.canvasManager;

    const handleBackgroundColor = (color: string) => {
        if(color) canvasManager.setCanvasBackground(color);
    }

    return (
        <div className="flex gap-1">
            {CANVAS_BACKGROUND_COLORS.map((color) => (
            <Button
              key={color}
              variant={"outline"}
              size={"icon-sm"}
              style={{backgroundColor: color}}
            className={cn(
                color == canvasManager.canvasBackground &&
                "ring ring-primary ring-offset-1",
            )}
              onClick={() => handleBackgroundColor(color)}
            ></Button>
          ))}

        </div>
    )
}

export default observer(CanvasBackgroundControls)