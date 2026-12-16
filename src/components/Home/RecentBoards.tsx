import { useMemo, useState } from "react";
import { observer } from "mobx-react-lite";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { Card, CardContent, CardFooter } from "@/components/ui/card";
import {
  ArrowUpDown,
  CopyPlus,
  Download,
  ImageIcon,
  MoreVertical,
  Pencil,
  Search,
  Trash2,
} from "lucide-react";
import { useRootStore } from "@/store/RootStore";
import { useNavigate } from "react-router";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type SortBy = "updated" | "name" | "items";

const RecentBoards = observer(function RecentBoards() {
  const { rootStore } = useRootStore();
  const navigate = useNavigate();

  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [renameBoardId, setRenameBoardId] = useState<string | null>(null);
  const [newBoardName, setNewBoardName] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [filterQuery, setFilterQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortBy>("updated");

  const handleOpen = (id: string) => {
    navigate(`/board/${id}`);
  };

  const handleRenameSave = async () => {
    if (!renameBoardId || !newBoardName.trim()) return;
    try {
      await rootStore.BoardListManager.renameBoard(
        renameBoardId,
        newBoardName.trim(),
      );
      rootStore.toastManager.show("Renamed board", "success");
      setIsRenameOpen(false);
      setRenameBoardId(null);
      setNewBoardName("");
    } catch (err) {
      console.error("Failed to rename board", err);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && newBoardName.trim()) {
      handleRenameSave();
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await rootStore.BoardListManager.deleteBoard(deleteTarget.id);
    rootStore.toastManager.show(`Deleted "${deleteTarget.name}"`, "info");
    setDeleteTarget(null);
  };

  const allBoards = rootStore.BoardListManager.sortedBoards;

  const visibleBoards = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    const filtered = q
      ? allBoards.filter((b) => b.name.toLowerCase().includes(q))
      : allBoards;

    const list = [...filtered];
    if (sortBy === "name") {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === "items") {
      list.sort((a, b) => (b.elementCount ?? 0) - (a.elementCount ?? 0));
    } else {
      list.sort((a, b) => b.updatedAt - a.updatedAt);
    }
    return list;
  }, [allBoards, filterQuery, sortBy]);

  const sortLabels: Record<SortBy, string> = {
    updated: "Last Updated",
    name: "Name (A–Z)",
    items: "Most Items",
  };

  return (
    <div className="flex flex-col h-full w-full border rounded-xl p-4 min-h-0 gap-3 bg-card/40 text-card-foreground">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2.5">
          <h3 className="text-2xl font-light text-primary font-serif">
            {allBoards.length ? "Recents" : "Start Fresh! Nothing in Saved"}
          </h3>
          {allBoards.length > 0 && (
            <span className="text-xs text-muted-foreground font-mono">
              {visibleBoards.length}
              {filterQuery.trim() ? ` / ${allBoards.length}` : ""}{" "}
              {allBoards.length === 1 ? "board" : "boards"}
            </span>
          )}
        </div>

        {allBoards.length > 0 && (
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Filter boards..."
                className="h-8 w-44 pl-8 text-xs"
              />
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
                  <ArrowUpDown className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{sortLabels[sortBy]}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {(Object.keys(sortLabels) as SortBy[]).map((key) => (
                  <DropdownMenuItem
                    key={key}
                    onClick={() => setSortBy(key)}
                    className="cursor-pointer justify-between"
                  >
                    <span>{sortLabels[key]}</span>
                    {sortBy === key && (
                      <span className="h-1.5 w-1.5 rounded-full bg-primary ml-2" />
                    )}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      <ScrollArea className="w-full flex-1 min-h-0">
        {allBoards.length > 0 && visibleBoards.length === 0 ? (
          <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
            No boards matching &ldquo;{filterQuery}&rdquo;
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 p-1">
            {visibleBoards.map((board) => (
              <Card
                key={board.id}
                onClick={() => handleOpen(board.id)}
                className="group cursor-pointer transition-all hover:shadow-md hover:border-primary overflow-hidden"
              >
                <CardContent className="pt-4">
                  <div className="mb-3 flex h-36 items-center justify-center rounded-md border bg-muted overflow-hidden relative">
                    {board.thumbnail ? (
                      <img
                        src={board.thumbnail}
                        alt={board.name}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <ImageIcon className="h-10 w-10 text-muted-foreground opacity-40" />
                    )}
                    {typeof board.elementCount === "number" && (
                      <span className="absolute bottom-1.5 right-1.5 rounded-full bg-background/90 backdrop-blur-sm border px-2 py-0.5 text-[10px] font-mono text-foreground">
                        {board.elementCount}{" "}
                        {board.elementCount === 1 ? "item" : "items"}
                      </span>
                    )}
                  </div>

                  <h3 className="truncate font-semibold">{board.name}</h3>

                  <p className="text-xs text-muted-foreground mt-1">
                    Updated{" "}
                    {new Date(board.updatedAt).toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </CardContent>

                <CardFooter className="flex justify-end pt-0 pb-3">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>

                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          setRenameBoardId(board.id);
                          setNewBoardName(board.name);
                          setIsRenameOpen(true);
                        }}
                      >
                        <Pencil className="mr-2 h-4 w-4" />
                        Rename
                      </DropdownMenuItem>

                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          void rootStore.BoardListManager.duplicateBoard(board.id).then(
                            (copyId) => {
                              if (copyId) {
                                rootStore.toastManager.show("Duplicated board", "success");
                              }
                            },
                          );
                        }}
                      >
                        <CopyPlus className="mr-2 h-4 w-4" />
                        Duplicate
                      </DropdownMenuItem>

                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          void rootStore.BoardListManager.exportBoardJSON(board.id);
                          rootStore.toastManager.show("Exported JSON", "success");
                        }}
                      >
                        <Download className="mr-2 h-4 w-4" />
                        Export .json
                      </DropdownMenuItem>

                      <DropdownMenuItem
                        className="text-destructive"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget({ id: board.id, name: board.name });
                        }}
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </ScrollArea>

      <Dialog open={isRenameOpen} onOpenChange={setIsRenameOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Rename Board</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Input
              value={newBoardName}
              onChange={(e) => setNewBoardName(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Enter board name..."
              className="w-full h-9 bg-input/10 px-3 py-2 text-sm rounded-md"
              autoFocus
            />
          </div>
          <DialogFooter className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setIsRenameOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleRenameSave} disabled={!newBoardName.trim()}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-[380px]">
          <DialogHeader>
            <DialogTitle>Delete Board?</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &ldquo;{deleteTarget?.name}&rdquo;? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleConfirmDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
});

export default RecentBoards;
