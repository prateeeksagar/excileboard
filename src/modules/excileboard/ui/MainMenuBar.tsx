import { observer } from "mobx-react-lite";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button";
import { IoReorderThreeOutline } from "react-icons/io5";
import CanvasBackgroundControls from "../canvas/components/CanvasBackgroundControls";


function MainMenuBar() {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger >
            <Button variant="outline" size={"icon-lg"}><IoReorderThreeOutline/></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-full">
                <DropdownMenuGroup>
                    <DropdownMenuLabel>canvas background</DropdownMenuLabel>
                    <DropdownMenuItem>
                <CanvasBackgroundControls/>
                    </DropdownMenuItem>
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    )
}

export default observer(MainMenuBar);

