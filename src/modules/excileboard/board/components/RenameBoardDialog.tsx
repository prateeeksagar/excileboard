import { useState, useEffect } from "react";
import { observer } from "mobx-react-lite";
import { useRootStore } from "@/store/RootStore";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface RenameBoardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function RenameBoardDialog({ open, onOpenChange }: RenameBoardDialogProps) {
  const { rootStore } = useRootStore();
  const [tempName, setTempName] = useState("");

  useEffect(() => {
    if (open) {
      setTempName(rootStore.BoardManager.name);
    }
  }, [open, rootStore.BoardManager.name]);

  const handleRenameSave = () => {
    if (!tempName.trim()) return;
    rootStore.BoardManager.setName(tempName.trim());
    onOpenChange(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && tempName.trim()) {
      handleRenameSave();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleRenameSave} disabled={!tempName.trim()}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default observer(RenameBoardDialog);
