import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { useRootStore } from "@/store/RootStore";
import { observer } from "mobx-react-lite";
import type { RoughnessLevel } from "../../types/element";

const ROUGHNESS_OPTIONS: {
  value: RoughnessLevel;
  label: string;
  short: string;
}[] = [
  { value: 0, label: "Architect (Crisp)", short: "Crisp" },
  { value: 1, label: "Artist (Sketchy)", short: "Sketch" },
  { value: 2, label: "Cartoonist (Bold)", short: "Bold" },
];

const RoughnessSelector = observer(function RoughnessSelector() {
  const { rootStore } = useRootStore();
  const { styleManager } = rootStore;

  return (
    <div className="flex flex-col gap-2 items-start justify-start p-1">
      <span className="text-xs text-start w-full">Sloppiness</span>
      <ButtonGroup>
        {ROUGHNESS_OPTIONS.map((opt) => (
          <Button
            key={opt.value}
            size="sm"
            className="h-7 px-2 text-[11px]"
            title={opt.label}
            variant={styleManager.roughness === opt.value ? "default" : "outline"}
            onClick={() => styleManager.setRoughness(opt.value)}
          >
            {opt.short}
          </Button>
        ))}
      </ButtonGroup>
    </div>
  );
});

export default RoughnessSelector;
