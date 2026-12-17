import { useRef, useState } from "react";
import { observer } from "mobx-react-lite";
import { useNavigate } from "react-router";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { IoReorderThreeOutline } from "react-icons/io5";
import {
  Check,
  CopyPlus,
  Download,
  EyeOff,
  FilePlus2,
  Grid,
  Home,
  Keyboard,
  Layers,
  Layers2,
  LayoutTemplate,
  Magnet,
  Moon,
  Pencil,
  Presentation,
  Printer,
  Ruler,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Unlock,
  Upload,
  Workflow,
} from "lucide-react";
import CanvasBackgroundControls from "../canvas/components/CanvasBackgroundControls";
import { useRootStore } from "@/store/RootStore";
import ShortcutDialog from "@/modules/shortcuts/components/ShortcutDialog";
import RenameBoardDialog from "../board/components/RenameBoardDialog";
import ExportDialog from "../board/components/ExportDialog";
import { BOARD_TEMPLATES } from "../board/templates";
import type { BaseElementManager } from "../elements/managers/BaseElementManager";

interface MainMenuBarProps {
  onOpenExport?: () => void;
  exportOpen?: boolean;
  onExportOpenChange?: (open: boolean) => void;
}

const MainMenuBar = observer(function MainMenuBar({
  exportOpen: controlledExportOpen,
  onExportOpenChange,
}: MainMenuBarProps) {
  const { rootStore } = useRootStore();
  const navigate = useNavigate();
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [internalExportOpen, setInternalExportOpen] = useState(false);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  const exportOpen = controlledExportOpen ?? internalExportOpen;
  const setExportOpen = onExportOpenChange ?? setInternalExportOpen;

  const { BoardManager, BoardListManager, canvasManager, themeManager, elementManager } =
    rootStore;
  const hasLockedElements = elementManager.all.some((el) => el.locked);

  const handleUnlockAll = () => {
    for (const el of elementManager.all) {
      if (el.locked) {
        el.update({ locked: false } as Partial<BaseElementManager>);
      }
    }
    rootStore.historyManager.snapshot();
  };

  const handleNewBlank = async () => {
    await BoardManager.saveNow();
    const id = await BoardManager.createBoard();
    navigate(`/board/${id}`);
  };

  const handleCreateTemplate = async (templateId: string) => {
    await BoardManager.saveNow();
    const id = await BoardManager.createBoardFromTemplate(templateId);
    navigate(`/board/${id}`);
  };

  const handleDuplicateBoard = async () => {
    await BoardManager.saveNow();
    const copyId = await BoardListManager.duplicateBoard(BoardManager.id);
    if (copyId) {
      navigate(`/board/${copyId}`);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const id = await BoardManager.importFromFile(file);
      navigate(`/board/${id}`);
    } catch (err) {
      console.error("Import failed", err);
      rootStore.toastManager.show("No editable scene found in file", "info");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon-lg"
              className="bg-background/95 backdrop-blur-md shadow-sm"
            >
              <IoReorderThreeOutline className="h-5 w-5" />
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent className="w-64" align="start">
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="flex items-center justify-between group/item cursor-pointer"
                onClick={() => setIsRenameOpen(true)}
              >
                <span className="font-medium truncate block min-w-0 flex-1">
                  {BoardManager.name}
                </span>
                <Pencil className="h-3.5 w-3.5 opacity-60 group-hover/item:opacity-100 ml-2 shrink-0 text-muted-foreground" />
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => {
                  void BoardManager.saveNow().then(() => navigate("/"));
                }}
              >
                <Home className="mr-2 h-4 w-4" />
                Back to Home
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuGroup>
              <DropdownMenuItem className="cursor-pointer" onClick={handleNewBlank}>
                <FilePlus2 className="mr-2 h-4 w-4" />
                New Blank Board
              </DropdownMenuItem>

              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="cursor-pointer">
                  <LayoutTemplate className="mr-2 h-4 w-4" />
                  New from Template
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-52">
                  {BOARD_TEMPLATES.map((tpl) => (
                    <DropdownMenuItem
                      key={tpl.id}
                      className="cursor-pointer"
                      onClick={() => handleCreateTemplate(tpl.id)}
                    >
                      <span
                        className="mr-2 h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: tpl.accent }}
                      />
                      <span className="truncate">{tpl.name}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>

              <DropdownMenuItem className="cursor-pointer" onClick={handleDuplicateBoard}>
                <CopyPlus className="mr-2 h-4 w-4" />
                Duplicate Board
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuGroup>
              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => themeManager.setMermaidDialogOpen(true)}
              >
                <Workflow className="mr-2 h-4 w-4" />
                Mermaid / Text to Diagram...
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => themeManager.toggleLibraryPanel()}
              >
                <Layers className="mr-2 h-4 w-4" />
                Shape Library
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => themeManager.toggleLayersPanel()}
              >
                <Layers2 className="mr-2 h-4 w-4" />
                Layers & Frames Panel
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuGroup>
              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => setExportOpen(true)}
              >
                <Download className="mr-2 h-4 w-4" />
                Export PNG / SVG / .excalidraw
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => importInputRef.current?.click()}
              >
                <Upload className="mr-2 h-4 w-4" />
                Import .json / .excalidraw / PNG
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => themeManager.startPresentation()}
              >
                <Presentation className="mr-2 h-4 w-4" />
                Present Frames (⇧P)
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => window.print()}
              >
                <Printer className="mr-2 h-4 w-4" />
                Print / Save PDF
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuGroup>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="cursor-pointer">
                  <Grid className="mr-2 h-4 w-4" />
                  Grid & Snapping
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-48">
                  <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Grid Style (G)
                  </DropdownMenuLabel>
                  {(["dots", "lines", "none"] as const).map((mode) => (
                    <DropdownMenuItem
                      key={mode}
                      className="cursor-pointer justify-between capitalize"
                      onClick={() => canvasManager.gridManager.setGridMode(mode)}
                    >
                      <span>{mode === "none" ? "Off" : mode}</span>
                      {canvasManager.gridManager.gridMode === mode && (
                        <Check className="h-3.5 w-3.5 text-primary" />
                      )}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="cursor-pointer justify-between"
                    onClick={() => canvasManager.gridManager.toggleSnapToGrid()}
                  >
                    <span className="flex items-center gap-2">
                      <Magnet className="h-3.5 w-3.5" />
                      Snap to Grid
                    </span>
                    {canvasManager.gridManager.snapToGrid && (
                      <Check className="h-3.5 w-3.5 text-primary" />
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer justify-between"
                    onClick={() => canvasManager.gridManager.toggleSmartGuides()}
                  >
                    <span className="flex items-center gap-2">
                      <Sparkles className="h-3.5 w-3.5" />
                      Smart Guides
                    </span>
                    {canvasManager.gridManager.smartGuidesEnabled && (
                      <Check className="h-3.5 w-3.5 text-primary" />
                    )}
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>

              {hasLockedElements && (
                <DropdownMenuItem className="cursor-pointer" onClick={handleUnlockAll}>
                  <Unlock className="mr-2 h-4 w-4" />
                  Unlock All Elements
                </DropdownMenuItem>
              )}

              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => themeManager.toggleTheme()}
              >
                {themeManager.isDark ? (
                  <Sun className="mr-2 h-4 w-4" />
                ) : (
                  <Moon className="mr-2 h-4 w-4" />
                )}
                Switch to {themeManager.isDark ? "Light" : "Dark"} Mode
              </DropdownMenuItem>

              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => themeManager.toggleZenMode()}
              >
                <EyeOff className="mr-2 h-4 w-4" />
                Zen Mode (Alt+Z)
              </DropdownMenuItem>

              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => themeManager.toggleRulers()}
              >
                <Ruler className="mr-2 h-4 w-4" />
                {themeManager.showRulers ? "Hide Rulers (⇧R)" : "Show Rulers (⇧R)"}
              </DropdownMenuItem>

              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => themeManager.setPreferencesDialogOpen(true)}
              >
                <SlidersHorizontal className="mr-2 h-4 w-4" />
                Preferences & Board Stats...
              </DropdownMenuItem>

              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => setIsShortcutsOpen(true)}
              >
                <Keyboard className="mr-2 h-4 w-4" />
                Keyboard Shortcuts
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-[11px] font-medium text-muted-foreground">
                Canvas Background
              </DropdownMenuLabel>
              <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                <CanvasBackgroundControls />
              </DropdownMenuItem>
            </DropdownMenuGroup>

            {elementManager.all.length > 0 && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="cursor-pointer text-destructive focus:text-destructive"
                  onClick={() => setIsClearConfirmOpen(true)}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Clear Canvas
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          onClick={() => setIsRenameOpen(true)}
          className="hidden sm:flex items-center gap-2 rounded-lg border bg-background/95 backdrop-blur-md px-3 h-9 text-xs font-medium shadow-sm hover:bg-accent transition-colors cursor-pointer max-w-[200px]"
          title="Click to rename board"
        >
          <span className="truncate">{BoardManager.name}</span>
          <span
            className={`h-1.5 w-1.5 rounded-full shrink-0 ${
              BoardManager.isSaving ? "bg-amber-500 animate-pulse" : "bg-emerald-500"
            }`}
            title={BoardManager.isSaving ? "Saving..." : "Saved locally"}
          />
        </button>
      </div>

      <input
        ref={importInputRef}
        type="file"
        accept=".json,.excalidraw,.png,.svg,application/json,image/png,image/svg+xml"
        className="hidden"
        onChange={handleImportFile}
      />

      <RenameBoardDialog open={isRenameOpen} onOpenChange={setIsRenameOpen} />
      <ShortcutDialog open={isShortcutsOpen} onOpenChange={setIsShortcutsOpen} />
      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} />

      <Dialog open={isClearConfirmOpen} onOpenChange={setIsClearConfirmOpen}>
        <DialogContent className="sm:max-w-[380px]">
          <DialogHeader>
            <DialogTitle>Clear Canvas?</DialogTitle>
            <DialogDescription>
              This removes all elements from this board. You can still undo with Ctrl+Z.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsClearConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                BoardManager.clearCanvas();
                setIsClearConfirmOpen(false);
              }}
            >
              Clear Canvas
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
});

export default MainMenuBar;
