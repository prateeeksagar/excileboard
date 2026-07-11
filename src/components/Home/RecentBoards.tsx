import { useState } from "react";
import { observer } from "mobx-react-lite";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { ImageIcon, MoreVertical, Pencil, Trash2 } from "lucide-react";
import { useRootStore } from "@/store/RootStore";
import { useNavigate } from "react-router";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

function RecentBoards() {
  const { rootStore } = useRootStore();
  const navigate = useNavigate();

  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [renameBoardId, setRenameBoardId] = useState<string | null>(null);
  const [newBoardName, setNewBoardName] = useState("");

  const handleOpen = (id: string) => {
    navigate(`/board/${id}`);
  };

  const handleRenameSave = async () => {
    if (!renameBoardId || !newBoardName.trim()) return;
    try {
      await rootStore.BoardListManager.renameBoard(renameBoardId, newBoardName.trim());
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

  return (
    <div className="flex flex-col h-full w-full border rounded-lg p-4 min-h-0">
      <h3 className="text-2xl font-light text-secondary font-serif">
        {rootStore.BoardListManager.sortedBoards.length
          ? "Recents"
          : "Start Fresh! Nothing in Saved"}
      </h3>
      <ScrollArea className="w-full flex-1 min-h-0">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 p-1">
          {rootStore.BoardListManager.sortedBoards.map((board) => (
            <Card
              key={board.id}
              onClick={() => handleOpen(board.id)}
              className="group cursor-pointer transition-all hover:shadow-md hover:border-primary"
            >
              <CardContent className="">
                {/* Thumbnail Placeholder */}
                <div className="mb-3 flex h-36 items-center justify-center rounded-md border bg-muted">
                  <ImageIcon className="h-10 w-10 text-muted-foreground opacity-40" />
                </div>

                <h3 className="truncate font-semibold">{board.name}</h3>

                <p className="text-xs text-muted-foreground mt-1">
                  Last updated {new Date(board.updatedAt).toLocaleDateString()}
                </p>
              </CardContent>

              <CardFooter className="flex justify-end">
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
                      className="text-destructive"
                      onClick={(e) => {
                        e.stopPropagation();
                        rootStore.BoardListManager.deleteBoard(board.id);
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
    </div>
  );
}

export default observer(RecentBoards);
