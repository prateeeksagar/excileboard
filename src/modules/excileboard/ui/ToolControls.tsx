import { ScrollArea } from "@/components/ui/scroll-area";
import { observer } from "mobx-react-lite";
import StrokeSelector from "../tools/components/StrokeSelector";
import BackgroundFillSelector from "../tools/components/BackgroundFillSelector";
import StrokWidthSelector from "../tools/components/StrokWidthSelector";
import StrokeStyleSelector from "../tools/components/StrokeStyleSelector";
import CornorRadiusSelector from "../tools/components/CornorRadiusSelector";
import OpacitySelector from "../tools/components/OpacitySelector";
import { useRootStore } from "@/store/RootStore";
import FontSizeSelector from "../tools/components/FontSizeSelector";
import FontFamilySelector from "../tools/components/FontFamilySelector";
import TextAlignSelector from "../tools/components/TextAlignSelector";
import StickyColorSelector from "../tools/components/StickyColorSelector";
import ArrowheadSelector from "../tools/components/ArrowheadSelector";
import SelectionActionsPanel from "../tools/components/SelectionActionsPanel";

const ToolControls = observer(function ToolControls() {
  const { rootStore } = useRootStore();
  const sidebarAccess = rootStore.toolManager.sidebarToolControlAccess();

  if (sidebarAccess.isHandActive && !sidebarAccess.hasSelection) {
    return null;
  }

  return (
    <ScrollArea className="w-52 max-h-[78vh] rounded-xl border bg-background/95 text-foreground backdrop-blur-md shadow-lg p-2">
      {sidebarAccess.showStroke && <StrokeSelector />}
      {sidebarAccess.showBackground && <BackgroundFillSelector />}
      {sidebarAccess.showStickyColors && <StickyColorSelector />}
      {sidebarAccess.showStrokeWidth && <StrokWidthSelector />}
      {sidebarAccess.showStrokeStyle && <StrokeStyleSelector />}
      {sidebarAccess.showArrowheads && <ArrowheadSelector />}
      {sidebarAccess.showEdges && <CornorRadiusSelector />}
      {sidebarAccess.showFontSize && <FontSizeSelector />}
      {sidebarAccess.showFontFamily && <FontFamilySelector />}
      {sidebarAccess.showTextAlign && <TextAlignSelector />}
      {sidebarAccess.showOpacity && <OpacitySelector />}
      {sidebarAccess.hasSelection && <SelectionActionsPanel />}
    </ScrollArea>
  );
});

export default ToolControls;
