import { Button } from "@/components/ui/button";
import { ButtonGroup, ButtonGroupSeparator } from "@/components/ui/button-group";
import { useRootStore } from "@/store/RootStore";
import { observer } from "mobx-react-lite";
import { BiUndo, BiRedo } from "react-icons/bi";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Kbd } from "@/components/ui/kbd";

function UndoRedoControls() {
    const { rootStore } = useRootStore()
    const historyManager = rootStore.historyManager;

    const handleUndo = () => {
        if (!historyManager.canUndo) return;
        historyManager.undo();
    }

    const handleRedo = () => {
        if (!historyManager.canRedo) return;
        historyManager.redo()
    }
    return (
        <ButtonGroup>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button variant="outline" size={"icon-lg"} onClick={handleUndo} disabled={!historyManager.canUndo}>
                        <BiUndo />
                    </Button>
                </TooltipTrigger>
                <TooltipContent side="top">
                    Undo <Kbd>Ctrl+Z</Kbd>
                </TooltipContent>
            </Tooltip>

            <ButtonGroupSeparator />

            <Tooltip>
                <TooltipTrigger asChild>
                    <Button variant="outline" size={"icon-lg"} onClick={handleRedo} disabled={!historyManager.canRedo}>
                        <BiRedo />
                    </Button>
                </TooltipTrigger>
                <TooltipContent side="top">
                    Redo <Kbd>Ctrl+Shift+Z</Kbd>
                </TooltipContent>
            </Tooltip>
        </ButtonGroup>
    )
}

export default observer(UndoRedoControls);