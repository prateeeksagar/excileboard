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
import { Search, Plus, FileText } from "lucide-react";

function BoardSearch() {
  const [open, setOpen] = React.useState(false);
  const { rootStore } = useRootStore();
  const navigate = useNavigate();

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((open) => !open);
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
        className="flex items-center gap-2 px-3 py-1.5 text-xs text-muted-foreground border rounded-full bg-input/20 hover:bg-input/30 hover:text-foreground transition-all duration-200 cursor-pointer select-none w-10 md:w-48 h-8 justify-center md:justify-between focus:outline-none focus:ring-1 focus:ring-ring"
        title="Search boards (⌘K)"
      >
        <span className="flex items-center gap-1.5">
          <Search className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden md:inline">Search boards...</span>
        </span>
        <kbd className="hidden md:inline-flex pointer-events-none h-4.5 select-none items-center gap-0.5 rounded border bg-muted px-1.5 font-mono text-[9px] font-medium text-muted-foreground opacity-100">
          <span className="text-[10px]">⌘</span>K
        </kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Type a board name or command..." />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          
          <CommandGroup heading="Actions">
            <CommandItem onSelect={handleCreateBoard} className="cursor-pointer">
              <Plus className="mr-2 h-3.5 w-3.5 text-primary" />
              <span>Create New Drawing Board</span>
            </CommandItem>
          </CommandGroup>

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
}

export default observer(BoardSearch);
