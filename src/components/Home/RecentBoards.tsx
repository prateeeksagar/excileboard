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
  RotateCcw,
  Search,
  Star,
  Tag,
  Trash2,
  X,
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
type ViewTab = "all" | "starred" | "trash";

const RecentBoards = observer(function RecentBoards() {
  const { rootStore } = useRootStore();
  const navigate = useNavigate();

  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [renameBoardId, setRenameBoardId] = useState<string | null>(null);
  const [newBoardName, setNewBoardName] = useState("");
  const [tagTargetId, setTagTargetId] = useState<string | null>(null);
  const [newTagInput, setNewTagInput] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [filterQuery, setFilterQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [viewTab, setViewTab] = useState<ViewTab>("all");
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
    if (viewTab === "trash") {
      await rootStore.BoardListManager.permanentlyDeleteBoard(deleteTarget.id);
      rootStore.toastManager.show(`Permanently deleted "${deleteTarget.name}"`, "info");
    } else {
      await rootStore.BoardListManager.softDeleteBoard(deleteTarget.id);
      rootStore.toastManager.show(`Moved "${deleteTarget.name}" to Trash`, "info");
    }
    setDeleteTarget(null);
  };

  const activeBoards = rootStore.BoardListManager.sortedBoards;
  const starredBoards = rootStore.BoardListManager.starredBoards;
  const trashedBoards = rootStore.BoardListManager.trashedBoards;
  const allTags = rootStore.BoardListManager.allTags;

  const baseBoards =
    viewTab === "trash"
      ? trashedBoards
      : viewTab === "starred"
        ? starredBoards
        : activeBoards;

  const visibleBoards = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    const filtered = baseBoards.filter((b) => {
      const matchQuery =
        !q ||
        b.name.toLowerCase().includes(q) ||
        (b.tags ?? []).some((t) => t.toLowerCase().includes(q));
      const matchTag =
        viewTab === "trash" ||
        !selectedTag ||
        (b.tags ?? []).includes(selectedTag);
      return matchQuery && matchTag;
    });

    const list = [...filtered];
    if (sortBy === "name") {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === "items") {
      list.sort((a, b) => (b.elementCount ?? 0) - (a.elementCount ?? 0));
    } else if (viewTab === "trash") {
      list.sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
    } else {
      list.sort((a, b) => {
        const starDiff = (b.starred ? 1 : 0) - (a.starred ? 1 : 0);
        if (starDiff !== 0) return starDiff;
        return b.updatedAt - a.updatedAt;
      });
    }
    return list;
  }, [baseBoards, filterQuery, selectedTag, sortBy, viewTab]);

  const sortLabels: Record<SortBy, string> = {
    updated: "Last Updated",
    name: "Name (A–Z)",
    items: "Most Items",
  };

  const tagTargetBoard = tagTargetId
    ? rootStore.BoardListManager.boards.find((b) => b.id === tagTargetId)
    : undefined;

  return (
    <div className="flex flex-col h-full w-full border rounded-xl p-4 min-h-0 gap-3 bg-card/40 text-card-foreground">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-2xl font-light text-primary font-serif mr-1">
            Workspace
          </h3>

          <div className="flex items-center gap-1 rounded-lg border bg-background/70 p-0.5 text-xs">
            {(
              [
                { id: "all", label: `All (${activeBoards.length})` },
                { id: "starred", label: `Favorites (${starredBoards.length})` },
                { id: "trash", label: `Trash (${trashedBoards.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewTab(tab.id)}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  viewTab === tab.id
                    ? "bg-primary text-primary-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {viewTab === "trash" && trashedBoards.length > 0 && (
            <Button
              variant="destructive"
              size="sm"
              className="h-8 text-xs"
              onClick={() => {
                void rootStore.BoardListManager.emptyTrash();
                rootStore.toastManager.show("Emptied Trash", "info");
              }}
            >
              Empty Trash
            </Button>
          )}

          {(activeBoards.length > 0 || trashedBoards.length > 0) && (
            <>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  placeholder="Filter boards or tags..."
                  className="h-8 w-40 sm:w-48 pl-8 text-xs"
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
            </>
          )}
        </div>
      </div>

      {viewTab !== "trash" && allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground flex items-center gap-1">
            <Tag className="h-3 w-3" /> Tags:
          </span>
          <button
            type="button"
            onClick={() => setSelectedTag(null)}
            className={`px-2 py-0.5 rounded-full text-[11px] cursor-pointer ${
              selectedTag === null
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            All
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
              className={`px-2 py-0.5 rounded-full text-[11px] cursor-pointer ${
                selectedTag === tag
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      <ScrollArea className="w-full flex-1 min-h-0">
        {visibleBoards.length === 0 ? (
          <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
            {viewTab === "trash"
              ? "Trash is empty."
              : viewTab === "starred"
                ? "No favorite boards yet. Click the star on any board to pin it."
                : filterQuery.trim() || selectedTag
                  ? "No boards match the active filter."
                  : "Start Fresh! Create a new board above."}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 p-1">
            {visibleBoards.map((board) => (
              <Card
                key={board.id}
                onClick={() => {
                  if (viewTab !== "trash") handleOpen(board.id);
                }}
                className={`group transition-all overflow-hidden ${
                  viewTab === "trash"
                    ? "opacity-80"
                    : "cursor-pointer hover:shadow-md hover:border-primary"
                }`}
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
                    {viewTab !== "trash" && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          rootStore.BoardListManager.toggleStar(board.id);
                        }}
                        title={board.starred ? "Unstar board" : "Pin to Favorites"}
                        className={`absolute top-1.5 left-1.5 p-1.5 rounded-full bg-background/85 backdrop-blur-sm border transition-opacity cursor-pointer ${
                          board.starred
                            ? "opacity-100 text-amber-500"
                            : "opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-amber-500"
                        }`}
                      >
                        <Star
                          className="h-3.5 w-3.5"
                          fill={board.starred ? "currentColor" : "none"}
                        />
                      </button>
                    )}
                    {typeof board.elementCount === "number" && (
                      <span className="absolute bottom-1.5 right-1.5 rounded-full bg-background/90 backdrop-blur-sm border px-2 py-0.5 text-[10px] font-mono text-foreground">
                        {board.elementCount}{" "}
                        {board.elementCount === 1 ? "item" : "items"}
                      </span>
                    )}
                  </div>

                  <h3 className="truncate font-semibold">{board.name}</h3>

                  {(board.tags?.length ?? 0) > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {board.tags!.map((tag) => (
                        <span
                          key={tag}
                          className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-medium text-muted-foreground"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <p className="text-xs text-muted-foreground mt-1">
                    {viewTab === "trash" ? "Deleted " : "Updated "}
                    {new Date(
                      viewTab === "trash" && board.deletedAt
                        ? board.deletedAt
                        : board.updatedAt,
                    ).toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </CardContent>

                <CardFooter className="flex justify-end gap-1.5 pt-0 pb-3">
                  {viewTab === "trash" ? (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs gap-1"
                        onClick={(e) => {
                          e.stopPropagation();
                          void rootStore.BoardListManager.restoreBoard(board.id);
                          rootStore.toastManager.show(
                            `Restored "${board.name}"`,
                            "success",
                          );
                        }}
                      >
                        <RotateCcw className="h-3 w-3" />
                        Restore
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        className="h-7 text-xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget({ id: board.id, name: board.name });
                        }}
                      >
                        Delete
                      </Button>
                    </>
                  ) : (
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
                            rootStore.BoardListManager.toggleStar(board.id);
                          }}
                        >
                          <Star className="mr-2 h-4 w-4" />
                          {board.starred ? "Remove from Favorites" : "Pin to Favorites"}
                        </DropdownMenuItem>

                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation();
                            setTagTargetId(board.id);
                            setNewTagInput("");
                          }}
                        >
                          <Tag className="mr-2 h-4 w-4" />
                          Manage Tags
                        </DropdownMenuItem>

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
                          Move to Trash
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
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
        open={Boolean(tagTargetId)}
        onOpenChange={(open) => {
          if (!open) setTagTargetId(null);
        }}
      >
        <DialogContent className="sm:max-w-[380px]">
          <DialogHeader>
            <DialogTitle>Manage Tags</DialogTitle>
            <DialogDescription>
              Organize &ldquo;{tagTargetBoard?.name}&rdquo; with custom labels.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="flex gap-2">
              <Input
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && tagTargetId && newTagInput.trim()) {
                    rootStore.BoardListManager.addTag(tagTargetId, newTagInput);
                    setNewTagInput("");
                  }
                }}
                placeholder="e.g. Architecture, Sprint"
                className="h-8 text-xs"
                autoFocus
              />
              <Button
                size="sm"
                className="h-8 text-xs"
                disabled={!newTagInput.trim()}
                onClick={() => {
                  if (tagTargetId && newTagInput.trim()) {
                    rootStore.BoardListManager.addTag(tagTargetId, newTagInput);
                    setNewTagInput("");
                  }
                }}
              >
                Add
              </Button>
            </div>
            {(tagTargetBoard?.tags?.length ?? 0) > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tagTargetBoard!.tags!.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-muted text-xs"
                  >
                    #{tag}
                    <button
                      type="button"
                      onClick={() =>
                        tagTargetId &&
                        rootStore.BoardListManager.removeTag(tagTargetId, tag)
                      }
                      className="text-muted-foreground hover:text-destructive cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button size="sm" onClick={() => setTagTargetId(null)}>
              Done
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
            <DialogTitle>
              {viewTab === "trash" ? "Delete Forever?" : "Move to Trash?"}
            </DialogTitle>
            <DialogDescription>
              {viewTab === "trash"
                ? `Permanently delete "${deleteTarget?.name}"? This cannot be undone.`
                : `Move "${deleteTarget?.name}" to Trash? You can restore it anytime from the Trash tab.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleConfirmDelete}>
              {viewTab === "trash" ? "Delete Forever" : "Move to Trash"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
});

export default RecentBoards;
