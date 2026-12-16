import { observer } from "mobx-react-lite";
import { Button } from "@/components/ui/button";
import {
  ButtonGroup,
  ButtonGroupSeparator,
} from "@/components/ui/button-group";
import { useRootStore } from "@/store/RootStore";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Maximize2 } from "lucide-react";

const ZoomControls = observer(function ZoomControls() {
  const { rootStore } = useRootStore();
  const zoom = rootStore.canvasManager.zoomManager;

  return (
    <ButtonGroup>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="icon-lg"
            onClick={() => zoom.zoomOut()}
          >
            -
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">
          Zoom Out
          <KbdGroup className="ml-1.5">
            <Kbd>Ctrl</Kbd>
            <Kbd>-</Kbd>
          </KbdGroup>
        </TooltipContent>
      </Tooltip>

      <ButtonGroupSeparator />

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            className="px-2.5 h-9 text-xs font-mono min-w-[54px]"
            onClick={() => rootStore.canvasManager.resetZoom()}
          >
            {Math.trunc(zoom.getZoomPercent())}%
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">
          Reset Zoom (100%)
          <KbdGroup className="ml-1.5">
            <Kbd>Ctrl</Kbd>
            <Kbd>0</Kbd>
          </KbdGroup>
        </TooltipContent>
      </Tooltip>

      <ButtonGroupSeparator />

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="icon-lg"
            onClick={() => zoom.zoomIn()}
          >
            +
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">
          Zoom In
          <KbdGroup className="ml-1.5">
            <Kbd>Ctrl</Kbd>
            <Kbd>+</Kbd>
          </KbdGroup>
        </TooltipContent>
      </Tooltip>

      <ButtonGroupSeparator />

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="icon-lg"
            onClick={() => rootStore.canvasManager.fitToContent()}
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">
          Fit to Content
          <KbdGroup className="ml-1.5">
            <Kbd>Shift</Kbd>
            <Kbd>1</Kbd>
          </KbdGroup>
        </TooltipContent>
      </Tooltip>
    </ButtonGroup>
  );
});

export default ZoomControls;
