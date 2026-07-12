import { useState } from "react";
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
import ShortcutDialog from "@/modules/shortcuts/components/ShortcutDialog";
import RenameBoardDialog from "../board/components/RenameBoardDialog";

function MainMenuBar() {
  const { rootStore } = useRootStore();
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size={"icon-lg"}><IoReorderThreeOutline /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-full" align="start">
          <DropdownMenuGroup>
            <DropdownMenuItem
              className="flex items-center justify-between group/item cursor-pointer focus:bg-muted"
              onClick={() => setIsRenameOpen(true)}
            >
              <span className="text-foreground truncate block min-w-0 flex-1">
                {rootStore.BoardManager.name}
              </span>
              <Pencil className="h-3.5 w-3.5 opacity-0 group-hover/item:opacity-100 transition-opacity ml-2 shrink-0 text-muted-foreground" />
            </DropdownMenuItem>
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          <DropdownMenuGroup>
            <DropdownMenuItem
              className="cursor-pointer focus:bg-muted"
              onClick={() => setIsShortcutsOpen(true)}
            >
              Keyboard Shortcuts
            </DropdownMenuItem>
          </DropdownMenuGroup>

          <DropdownMenuGroup>
            <DropdownMenuLabel>canvas background</DropdownMenuLabel>
            <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
              <CanvasBackgroundControls />
            </DropdownMenuItem>
          </DropdownMenuGroup>

        </DropdownMenuContent>
      </DropdownMenu>

      <RenameBoardDialog open={isRenameOpen} onOpenChange={setIsRenameOpen} />
      <ShortcutDialog open={isShortcutsOpen} onOpenChange={setIsShortcutsOpen} />
    </>
  )
}

export default observer(MainMenuBar);

