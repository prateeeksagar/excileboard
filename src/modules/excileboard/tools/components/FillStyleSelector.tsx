import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { useRootStore } from "@/store/RootStore";
import { observer } from "mobx-react-lite";
import type { FillStyle } from "../../types/element";
import { Grid2x2, Grip, Square, Slash, Waves } from "lucide-react";

const FILL_OPTIONS: {
  value: FillStyle;
  label: string;
  icon: React.ReactNode;
}[] = [
  { value: "solid", label: "Solid", icon: <Square className="h-3.5 w-3.5 fill-current" /> },
  { value: "hachure", label: "Hachure", icon: <Slash className="h-3.5 w-3.5" /> },
  { value: "cross-hatch", label: "Cross-Hatch", icon: <Grid2x2 className="h-3.5 w-3.5" /> },
  { value: "dots", label: "Dots", icon: <Grip className="h-3.5 w-3.5" /> },
  { value: "zigzag", label: "Zigzag", icon: <Waves className="h-3.5 w-3.5" /> },
];

const FillStyleSelector = observer(function FillStyleSelector() {
  const { rootStore } = useRootStore();
  const { styleManager } = rootStore;

  return (
    <div className="flex flex-col gap-2 items-start justify-start p-1">
      <span className="text-xs text-start w-full">Fill pattern</span>
      <ButtonGroup>
        {FILL_OPTIONS.map((opt) => (
          <Button
            key={opt.value}
            size="icon-sm"
            title={opt.label}
            variant={styleManager.fillStyle === opt.value ? "default" : "outline"}
            onClick={() => styleManager.setFillStyle(opt.value)}
          >
            {opt.icon}
          </Button>
        ))}
      </ButtonGroup>
    </div>
  );
});

export default FillStyleSelector;
