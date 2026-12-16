import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { useRootStore } from "@/store/RootStore";
import { observer } from "mobx-react-lite";
import type { ArrowHeadType, ArrowRouting } from "../../types/element";
import {
  ArrowRight,
  CircleDot,
  CornerDownRight,
  Minus,
  SeparatorVertical,
  Spline,
} from "lucide-react";

const ROUTING_OPTIONS: { value: ArrowRouting; label: string; icon: React.ReactNode }[] = [
  { value: "straight", label: "Straight", icon: <Minus className="h-3.5 w-3.5" /> },
  { value: "curved", label: "Curved", icon: <Spline className="h-3.5 w-3.5" /> },
  { value: "elbow", label: "Elbow", icon: <CornerDownRight className="h-3.5 w-3.5" /> },
];

const HEAD_OPTIONS: { value: ArrowHeadType; label: string; icon: React.ReactNode }[] = [
  { value: "none", label: "None", icon: <Minus className="h-3.5 w-3.5" /> },
  { value: "arrow", label: "Arrow", icon: <ArrowRight className="h-3.5 w-3.5" /> },
  { value: "dot", label: "Dot", icon: <CircleDot className="h-3.5 w-3.5" /> },
  { value: "bar", label: "Bar", icon: <SeparatorVertical className="h-3.5 w-3.5" /> },
];

const ArrowheadSelector = observer(function ArrowheadSelector() {
  const { rootStore } = useRootStore();
  const { styleManager } = rootStore;

  return (
    <div className="flex flex-col gap-2 items-start justify-start p-1">
      <span className="text-xs text-start w-full">Connector Style</span>
      <ButtonGroup>
        {ROUTING_OPTIONS.map((opt) => (
          <Button
            key={`route-${opt.value}`}
            size="icon-sm"
            title={opt.label}
            variant={styleManager.arrowRouting === opt.value ? "default" : "outline"}
            onClick={() => styleManager.setArrowRouting(opt.value)}
          >
            {opt.icon}
          </Button>
        ))}
      </ButtonGroup>

      <span className="text-xs text-start w-full mt-1">Start Head</span>
      <ButtonGroup>
        {HEAD_OPTIONS.map((opt) => (
          <Button
            key={`start-${opt.value}`}
            size="icon-sm"
            title={`Start: ${opt.label}`}
            variant={styleManager.startArrowhead === opt.value ? "default" : "outline"}
            onClick={() => styleManager.setStartArrowhead(opt.value)}
          >
            {opt.icon}
          </Button>
        ))}
      </ButtonGroup>

      <span className="text-xs text-start w-full mt-1">End Head</span>
      <ButtonGroup>
        {HEAD_OPTIONS.map((opt) => (
          <Button
            key={`end-${opt.value}`}
            size="icon-sm"
            title={`End: ${opt.label}`}
            variant={styleManager.endArrowhead === opt.value ? "default" : "outline"}
            onClick={() => styleManager.setEndArrowhead(opt.value)}
          >
            {opt.icon}
          </Button>
        ))}
      </ButtonGroup>
    </div>
  );
});

export default ArrowheadSelector;
