import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useRootStore } from "@/store/RootStore";
import { observer } from "mobx-react-lite";

const STICKY_COLORS = [
  { color: "#fff3bf", label: "Canary" },
  { color: "#d8f5a2", label: "Mint" },
  { color: "#a5d8ff", label: "Sky" },
  { color: "#ffc9c9", label: "Coral" },
  { color: "#eebefa", label: "Lavender" },
  { color: "#ffe8cc", label: "Peach" },
];

const StickyColorSelector = observer(function StickyColorSelector() {
  const { rootStore } = useRootStore();
  const { styleManager } = rootStore;

  return (
    <div className="flex flex-col gap-2 items-start justify-start p-1">
      <span className="text-xs text-start w-full">Note Color</span>
      <div className="flex flex-row flex-wrap gap-1.5">
        {STICKY_COLORS.map(({ color, label }) => (
          <Button
            key={color}
            size="icon-sm"
            title={label}
            style={{ backgroundColor: color }}
            className={cn(
              "border border-border/80",
              color === styleManager.fillColor &&
                "ring-2 ring-primary ring-offset-1 ring-offset-background",
            )}
            onClick={() => styleManager.setFillColor(color)}
          />
        ))}
      </div>
    </div>
  );
});

export default StickyColorSelector;
