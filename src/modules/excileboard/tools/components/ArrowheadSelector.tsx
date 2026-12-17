import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { useRootStore } from "@/store/RootStore";
import { observer } from "mobx-react-lite";
import type { ArrowHeadType, ArrowRouting } from "../../types/element";
import {
  ArrowLeftRight,
  ArrowRight,
  CircleDot,
  CornerDownRight,
  Minus,
  Move,
  MoveVertical,
  RotateCcw,
  SeparatorVertical,
  Spline,
} from "lucide-react";
import type { ConnectorDragLineMode } from "../../canvas/connectors/smartConnectorEngine";
import type { ArrowElementManager } from "../../elements/managers/ArrowElementManager";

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

const DRAG_LINE_OPTIONS: { value: ConnectorDragLineMode; label: string; icon: React.ReactNode }[] = [
  { value: "move", label: "Free Move / Slide", icon: <Move className="h-3.5 w-3.5" /> },
  { value: "vertical", label: "Move Up & Down (↕)", icon: <MoveVertical className="h-3.5 w-3.5" /> },
  { value: "bend", label: "Bend / Offset Segment", icon: <Spline className="h-3.5 w-3.5" /> },
];

const ArrowheadSelector = observer(function ArrowheadSelector() {
  const { rootStore } = useRootStore();
  const { styleManager, selectionManager, historyManager } = rootStore;
  const selectedArrow = selectionManager.selectedElements.find(
    (el): el is ArrowElementManager => el.type === "arrow",
  );

  const reverseSelectedArrow = () => {
    if (!selectedArrow) return;
    selectedArrow.reverseDirection();
    styleManager.applyFromElement(selectedArrow);
    historyManager.snapshot();
  };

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

      <span className="text-xs text-start w-full mt-1">Hold Line Action</span>
      <ButtonGroup>
        {DRAG_LINE_OPTIONS.map((opt) => (
          <Button
            key={`drag-${opt.value}`}
            size="icon-sm"
            title={opt.label}
            variant={styleManager.connectorDragMode === opt.value ? "default" : "outline"}
            onClick={() => styleManager.setConnectorDragMode(opt.value)}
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

      {selectedArrow && (
        <div className="flex items-center gap-1.5 pt-1 w-full">
          <Button
            size="sm"
            variant="outline"
            className="h-7 flex-1 text-xs gap-1"
            onClick={reverseSelectedArrow}
            title="Reverse Arrow Direction"
          >
            <ArrowLeftRight className="h-3 w-3" />
            Reverse
          </Button>
          {(selectedArrow.waypoints.length > 0 ||
            selectedArrow.curveOffset !== null ||
            selectedArrow.elbowOffset !== 0) && (
            <Button
              size="icon-sm"
              variant="outline"
              className="h-7 w-7"
              title="Reset Arrow Shape"
              onClick={() => {
                selectedArrow.resetShape();
                historyManager.snapshot();
              }}
            >
              <RotateCcw className="h-3 w-3" />
            </Button>
          )}
        </div>
      )}
    </div>
  );
});

export default ArrowheadSelector;
