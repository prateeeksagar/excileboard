import { useEffect, useState } from "react";
import { observer } from "mobx-react-lite";
import WhiteBoard from "./canvas/components/WhiteBoard";
import ViewPortControls from "./ui/ViewPortControls";
import ToolbarMenu from "./ui/ToolbarMenu";
import ToolControls from "./ui/ToolControls";
import { FaGithub } from "react-icons/fa";
import { Button } from "@/components/ui/button";
import MainMenuBar from "./ui/MainMenuBar";
import BoardProvider from "./board/providers/BoardProvider";
import { useParams } from "react-router";
import BoardSearch from "@/modules/excileboard/board/components/BoardSearch";
import Minimap from "./canvas/components/Minimap";
import { useRootStore } from "@/store/RootStore";
import { Eye, Layers, Layers2, Moon, Play, Sun } from "lucide-react";
import ShapeLabelOverlay from "./canvas/components/ShapeLabelOverlay";
import TableCellOverlay from "./canvas/components/TableCellOverlay";
import RulersOverlay from "./canvas/components/RulersOverlay";
import SelectionFloatingBar from "./ui/SelectionFloatingBar";
import QuickAddHandles from "./ui/QuickAddHandles";
import PresentationBar from "./ui/PresentationBar";
import LayersPanel from "./ui/LayersPanel";
import ShapeLibraryDrawer from "./library/ShapeLibraryDrawer";
import MermaidImportDialog from "./board/components/MermaidImportDialog";
import PreferencesStatsDialog from "./board/components/PreferencesStatsDialog";
import CanvasContextMenu, {
  type ContextMenuState,
} from "./ui/CanvasContextMenu";
import FindOnBoard from "./board/components/FindOnBoard";
import Toaster from "@/components/ui/Toaster";
import LinkDialog from "./board/components/LinkDialog";
import ImageCropDialog from "./board/components/ImageCropDialog";

const INITIAL_CONTEXT_MENU: ContextMenuState = {
  open: false,
  clientX: 0,
  clientY: 0,
  sceneX: 0,
  sceneY: 0,
};

const ExcileBoard = observer(function ExcileBoard() {
  const { id } = useParams();
  const { rootStore } = useRootStore();
  const [exportOpen, setExportOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [linkTargetId, setLinkTargetId] = useState<string | null>(null);
  const [cropTargetId, setCropTargetId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState>(
    INITIAL_CONTEXT_MENU,
  );
  const { zenMode, isDark } = rootStore.themeManager;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setFindOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <BoardProvider boardId={id!}>
      <div className="relative w-screen h-screen overflow-hidden select-none text-foreground">
        <WhiteBoard onCanvasContextMenu={setContextMenu} />
        <RulersOverlay />
        <ShapeLabelOverlay />
        <TableCellOverlay />
        <QuickAddHandles />
        <LayersPanel />
        <ShapeLibraryDrawer />
        <MermaidImportDialog />
        <PreferencesStatsDialog />
        <PresentationBar />
        <SelectionFloatingBar
          onOpenLink={(elId) => setLinkTargetId(elId)}
          onOpenCrop={(elId) => setCropTargetId(elId)}
        />
        <CanvasContextMenu
          menu={contextMenu}
          onClose={() => setContextMenu(INITIAL_CONTEXT_MENU)}
          onOpenLink={(elId) => setLinkTargetId(elId)}
          onOpenCrop={(elId) => setCropTargetId(elId)}
        />
        <LinkDialog
          open={Boolean(linkTargetId)}
          onOpenChange={(open) => {
            if (!open) setLinkTargetId(null);
          }}
          elementId={linkTargetId}
        />
        <ImageCropDialog
          open={Boolean(cropTargetId)}
          onOpenChange={(open) => {
            if (!open) setCropTargetId(null);
          }}
          elementId={cropTargetId}
        />
        <Toaster />

        {zenMode ? (
          rootStore.themeManager.isPresenting ? null : (
            <div className="print:hidden absolute top-4 right-4 z-30">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 shadow-md"
                onClick={() => rootStore.themeManager.setZenMode(false)}
              >
                <Eye className="h-3.5 w-3.5" />
                Exit Zen Mode (Esc)
              </Button>
            </div>
          )
        ) : (
          <>
            <div className="print:hidden absolute top-4 left-3 sm:left-6 z-20">
              <MainMenuBar
                exportOpen={exportOpen}
                onExportOpenChange={setExportOpen}
              />
            </div>

            <div className="print:hidden flex flex-row gap-2 absolute bottom-3 sm:bottom-4 left-3 sm:left-6 z-10">
              <ViewPortControls />
            </div>

            <div className="print:hidden flex flex-col gap-2 absolute top-16 left-3 sm:left-6 z-10">
              <ToolControls />
            </div>

            <div className="print:hidden flex flex-row gap-2 absolute top-4 left-1/2 -translate-x-1/2 z-20 max-w-[70vw] sm:max-w-[92vw] overflow-x-auto">
              <ToolbarMenu />
            </div>

            <div className="print:hidden flex flex-col items-end gap-2 absolute top-4 right-3 sm:right-6 z-20">
              <div className="flex flex-row gap-2 items-center">
                <BoardSearch
                  inBoard
                  onOpenExport={() => setExportOpen(true)}
                  onOpenFind={() => setFindOpen(true)}
                />
                {rootStore.themeManager.slideFrames.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="shadow-sm gap-1.5 h-9 px-2.5 hidden md:inline-flex"
                    title="Present Frame Slides (Shift+P)"
                    onClick={() => rootStore.themeManager.startPresentation()}
                  >
                    <Play className="h-3.5 w-3.5 text-primary" />
                    <span className="text-xs">Present</span>
                  </Button>
                )}
                <Button
                  variant={rootStore.themeManager.libraryPanelOpen ? "default" : "outline"}
                  size="icon-lg"
                  className="shadow-sm"
                  title="Shape Library"
                  onClick={() => rootStore.themeManager.toggleLibraryPanel()}
                >
                  <Layers className="h-4 w-4" />
                </Button>
                <Button
                  variant={rootStore.themeManager.layersPanelOpen ? "default" : "outline"}
                  size="icon-lg"
                  className="shadow-sm"
                  title="Layers & Frames Panel (Shift+L)"
                  onClick={() => rootStore.themeManager.toggleLayersPanel()}
                >
                  <Layers2 className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon-lg"
                  className="shadow-sm"
                  title={isDark ? "Switch to Light Theme" : "Switch to Dark Theme"}
                  onClick={() => rootStore.themeManager.toggleTheme()}
                >
                  {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </Button>
                <a
                  href="https://github.com/prateeeksagar/excileboard"
                  target="_blank"
                  rel="noreferrer"
                  className="cursor-pointer hidden sm:block"
                >
                  <Button variant="outline" size="icon-lg" className="shadow-sm">
                    <FaGithub />
                  </Button>
                </a>
              </div>
              <FindOnBoard open={findOpen} onOpenChange={setFindOpen} />
            </div>

            <div className="print:hidden hidden sm:block absolute bottom-4 right-6 z-10">
              <Minimap />
            </div>
          </>
        )}
      </div>
    </BoardProvider>
  );
});

export default ExcileBoard;
