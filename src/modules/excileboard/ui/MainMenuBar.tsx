import { useState, useEffect } from "react";
import { observer } from "mobx-react-lite";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button";
import { IoReorderThreeOutline } from "react-icons/io5";
import { Pencil } from "lucide-react";
import CanvasBackgroundControls from "../canvas/components/CanvasBackgroundControls";
import { useRootStore } from "@/store/RootStore";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

function MainMenuBar() {
  const { rootStore } = useRootStore();
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [tempName, setTempName] = useState("");

  useEffect(() => {
    if (isRenameOpen) {
      setTempName(rootStore.BoardManager.name);
    }
  }, [isRenameOpen, rootStore.BoardManager.name]);

  const handleRenameSave = () => {
    if (!tempName.trim()) return;
    rootStore.BoardManager.setName(tempName.trim());
    setIsRenameOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && tempName.trim()) {
      handleRenameSave();
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size={"icon-lg"}><IoReorderThreeOutline /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-full" align="start">
          <DropdownMenuGroup>
            <DropdownMenuItem
              className="flex items-center justify-between group/item cursor-pointer focus:bg-muted p-2"
              onClick={() => setIsRenameOpen(true)}
            >
              <span className="font-medium text-sm text-foreground truncate block min-w-0 flex-1">
                {rootStore.BoardManager.name}
              </span>
              <Pencil className="h-3.5 w-3.5 opacity-0 group-hover/item:opacity-100 transition-opacity ml-2 shrink-0 text-muted-foreground" />
            </DropdownMenuItem>
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          <DropdownMenuGroup>
            <DropdownMenuLabel>canvas background</DropdownMenuLabel>
            <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
              <CanvasBackgroundControls />
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={isRenameOpen} onOpenChange={setIsRenameOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Rename Drawing Board</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Input
              value={tempName}
              onChange={(e) => setTempName(e.target.value)}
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
            <Button onClick={handleRenameSave} disabled={!tempName.trim()}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

export default observer(MainMenuBar);

