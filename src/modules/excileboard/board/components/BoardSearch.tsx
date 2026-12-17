import * as React from "react";
import { observer } from "mobx-react-lite";
import { useNavigate } from "react-router";
import { useRootStore } from "@/store/RootStore";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Copy,
  Download,
  EyeOff,
  FileCode2,
  FileText,
  Grid,
  Home,
  Layers,
  Layers2,
  Lock,
  Magnet,
  Maximize2,
  Moon,
  Plus,
  Ruler,
  Search,
  SlidersHorizontal,
  Sun,
  Workflow,
} from "lucide-react";

interface BoardSearchProps {
  inBoard?: boolean;
  onOpenExport?: () => void;
  onOpenFind?: () => void;
}

const BoardSearch = observer(function BoardSearch({
  inBoard = false,
  onOpenExport,
  onOpenFind,
}: BoardSearchProps) {
  const [open, setOpen] = React.useState(false);
  const { rootStore } = useRootStore();
  const navigate = useNavigate();

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const handleSelectBoard = (boardId: string) => {
    setOpen(false);
    navigate(`/board/${boardId}`);
  };

  const handleCreateBoard = async () => {
    setOpen(false);
    const id = await rootStore.BoardManager.createBoard();
    navigate(`/board/${id}`);
  };

  const boards = rootStore.BoardListManager.sortedBoards;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 px-3 py-1.5 text-xs text-muted-foreground border rounded-full bg-background/90 backdrop-blur-md hover:bg-accent hover:text-foreground transition-all duration-200 cursor-pointer select-none w-10 md:w-52 h-9 justify-center md:justify-between focus:outline-none focus:ring-1 focus:ring-ring shadow-sm"
        title="Search boards & commands (⌘K)"
      >
        <span className="flex items-center gap-1.5">
          <Search className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden md:inline">
            {inBoard ? "Search or command..." : "Search boards..."}
          </span>
        </span>
        <kbd className="hidden md:inline-flex pointer-events-none h-4.5 select-none items-center gap-0.5 rounded border bg-muted px-1.5 font-mono text-[9px] font-medium text-muted-foreground opacity-100">
          <span className="text-[10px]">⌘</span>K
        </kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Search boards or run a command..." />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>

          <CommandGroup heading="Actions">
            <CommandItem onSelect={handleCreateBoard} className="cursor-pointer">
              <Plus className="mr-2 h-3.5 w-3.5 text-primary" />
              <span>Create New Drawing Board</span>
            </CommandItem>
            <CommandItem
              onSelect={() => {
                setOpen(false);
                rootStore.themeManager.toggleTheme();
              }}
              className="cursor-pointer"
            >
              {rootStore.themeManager.isDark ? (
                <Sun className="mr-2 h-3.5 w-3.5" />
              ) : (
                <Moon className="mr-2 h-3.5 w-3.5" />
              )}
              <span>
                Switch to {rootStore.themeManager.isDark ? "Light" : "Dark"} Theme
              </span>
            </CommandItem>
          </CommandGroup>

          {inBoard && (
            <>
              <CommandSeparator />
              <CommandGroup heading="Canvas Commands">
                <CommandItem
                  onSelect={() => {
                    setOpen(false);
                    onOpenFind?.();
                  }}
                  className="cursor-pointer"
                >
                  <Search className="mr-2 h-3.5 w-3.5" />
                  <span>Find Text on Board (Ctrl+F)</span>
                </CommandItem>
                <CommandItem
                  onSelect={() => {
                    setOpen(false);
                    onOpenExport?.();
                  }}
                  className="cursor-pointer"
                >
                  <Download className="mr-2 h-3.5 w-3.5" />
                  <span>Export PNG / SVG / JSON...</span>
                </CommandItem>
                <CommandItem
                  onSelect={() => {
                    setOpen(false);
                    void rootStore.BoardManager.copyPNGToClipboard({ scale: 2 });
                  }}
                  className="cursor-pointer"
                >
                  <Copy className="mr-2 h-3.5 w-3.5" />
                  <span>Copy Board as PNG</span>
                </CommandItem>
                <CommandItem
                  onSelect={() => {
                    setOpen(false);
                    rootStore.BoardManager.downloadSVG();
                  }}
                  className="cursor-pointer"
                >
                  <FileCode2 className="mr-2 h-3.5 w-3.5" />
                  <span>Download SVG</span>
                </CommandItem>
                <CommandItem
                  onSelect={() => {
                    setOpen(false);
                    rootStore.themeManager.setMermaidDialogOpen(true);
                  }}
                  className="cursor-pointer"
                >
                  <Workflow className="mr-2 h-3.5 w-3.5" />
                  <span>Mermaid / Text to Diagram...</span>
                </CommandItem>
                <CommandItem
                  onSelect={() => {
                    setOpen(false);
                    rootStore.themeManager.toggleLibraryPanel();
                  }}
                  className="cursor-pointer"
                >
                  <Layers className="mr-2 h-3.5 w-3.5" />
                  <span>Toggle Shape Library</span>
                </CommandItem>
                <CommandItem
                  onSelect={() => {
                    setOpen(false);
                    rootStore.themeManager.toggleLayersPanel();
                  }}
                  className="cursor-pointer"
                >
                  <Layers2 className="mr-2 h-3.5 w-3.5" />
                  <span>Toggle Layers & Frames Panel (Shift+L)</span>
                </CommandItem>
                <CommandItem
                  onSelect={() => {
                    setOpen(false);
                    rootStore.themeManager.toggleRulers();
                  }}
                  className="cursor-pointer"
                >
                  <Ruler className="mr-2 h-3.5 w-3.5" />
                  <span>Toggle Edge Rulers (Shift+R)</span>
                </CommandItem>
                <CommandItem
                  onSelect={() => {
                    setOpen(false);
                    rootStore.themeManager.setPreferencesDialogOpen(true);
                  }}
                  className="cursor-pointer"
                >
                  <SlidersHorizontal className="mr-2 h-3.5 w-3.5" />
                  <span>Canvas Preferences & Board Stats...</span>
                </CommandItem>
                <CommandItem
                  onSelect={() => {
                    setOpen(false);
                    rootStore.canvasManager.fitToContent();
                  }}
                  className="cursor-pointer"
                >
                  <Maximize2 className="mr-2 h-3.5 w-3.5" />
                  <span>Fit Content to Screen (Shift+1)</span>
                </CommandItem>
                <CommandItem
                  onSelect={() => {
                    setOpen(false);
                    rootStore.canvasManager.gridManager.cycleGridMode();
                  }}
                  className="cursor-pointer"
                >
                  <Grid className="mr-2 h-3.5 w-3.5" />
                  <span>
                    Cycle Grid Mode (Current: {rootStore.canvasManager.gridManager.gridMode})
                  </span>
                </CommandItem>
                <CommandItem
                  onSelect={() => {
                    setOpen(false);
                    rootStore.canvasManager.gridManager.toggleSnapToGrid();
                  }}
                  className="cursor-pointer"
                >
                  <Magnet className="mr-2 h-3.5 w-3.5" />
                  <span>
                    {rootStore.canvasManager.gridManager.snapToGrid
                      ? "Disable Snap to Grid"
                      : "Enable Snap to Grid"}
                  </span>
                </CommandItem>
                <CommandItem
                  onSelect={() => {
                    setOpen(false);
                    rootStore.toolManager.toggleToolLock();
                  }}
                  className="cursor-pointer"
                >
                  <Lock className="mr-2 h-3.5 w-3.5" />
                  <span>
                    {rootStore.toolManager.toolLocked
                      ? "Unlock Active Tool"
                      : "Keep Active Tool Locked (Q)"}
                  </span>
                </CommandItem>
                <CommandItem
                  onSelect={() => {
                    setOpen(false);
                    rootStore.themeManager.toggleZenMode();
                  }}
                  className="cursor-pointer"
                >
                  <EyeOff className="mr-2 h-3.5 w-3.5" />
                  <span>Toggle Zen Mode (Alt+Z)</span>
                </CommandItem>
                <CommandItem
                  onSelect={() => {
                    setOpen(false);
                    void rootStore.BoardManager.saveNow().then(() => navigate("/"));
                  }}
                  className="cursor-pointer"
                >
                  <Home className="mr-2 h-3.5 w-3.5" />
                  <span>Back to Home</span>
                </CommandItem>
              </CommandGroup>
            </>
          )}

          {boards.length > 0 && (
            <>
              <CommandSeparator />
              <CommandGroup heading="Recent Boards">
                {boards.map((board) => (
                  <CommandItem
                    key={board.id}
                    value={`${board.name.toLowerCase()} ${board.id}`}
                    onSelect={() => handleSelectBoard(board.id)}
                    className="cursor-pointer flex items-center justify-between"
                  >
                    <div className="flex items-center">
                      <FileText className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                      <span className="font-medium">{board.name}</span>
                    </div>
                    <span className="text-[10px] text-muted-foreground font-mono">
                      {new Date(board.updatedAt).toLocaleDateString()}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
});

export default BoardSearch;
