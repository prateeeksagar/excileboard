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
import { Eye, Moon, Sun } from "lucide-react";
import ShapeLabelOverlay from "./canvas/components/ShapeLabelOverlay";
import SelectionFloatingBar from "./ui/SelectionFloatingBar";
import CanvasContextMenu, {
  type ContextMenuState,
} from "./ui/CanvasContextMenu";
import FindOnBoard from "./board/components/FindOnBoard";
import Toaster from "@/components/ui/Toaster";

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
        <ShapeLabelOverlay />
        <SelectionFloatingBar />
        <CanvasContextMenu
          menu={contextMenu}
          onClose={() => setContextMenu(INITIAL_CONTEXT_MENU)}
        />
        <Toaster />

        {zenMode ? (
          <div className="absolute top-4 right-4 z-30">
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
        ) : (
          <>
            <div className="absolute top-4 left-6 z-20">
              <MainMenuBar
                exportOpen={exportOpen}
                onExportOpenChange={setExportOpen}
              />
            </div>

            <div className="flex flex-row gap-2 absolute bottom-4 left-6 z-10">
              <ViewPortControls />
            </div>

            <div className="flex flex-col gap-2 absolute top-16 left-6 z-10">
              <ToolControls />
            </div>

            <div className="flex flex-row gap-2 absolute top-4 left-1/2 -translate-x-1/2 z-20 max-w-[92vw] overflow-x-auto">
              <ToolbarMenu />
            </div>

            <div className="flex flex-col items-end gap-2 absolute top-4 right-6 z-20">
              <div className="flex flex-row gap-2 items-center">
                <BoardSearch
                  inBoard
                  onOpenExport={() => setExportOpen(true)}
                  onOpenFind={() => setFindOpen(true)}
                />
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

            <div className="absolute bottom-4 right-6 z-10">
              <Minimap />
            </div>
          </>
        )}
      </div>
    </BoardProvider>
  );
});

export default ExcileBoard;
