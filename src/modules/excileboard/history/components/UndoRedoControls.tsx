import { Button } from "@/components/ui/button";
import { ButtonGroup, ButtonGroupSeparator } from "@/components/ui/button-group";
import { useRootStore } from "@/store/RootStore";
import { observer } from "mobx-react-lite";
import { BiUndo, BiRedo } from "react-icons/bi";


function UndoRedoControls() {
    const { rootStore } = useRootStore()
    const historyManager = rootStore.historyManager;

    const handleUndo = () => {
        if(!historyManager.canUndo) return;
        historyManager.undo();
    }

    const handleRedo = () => {
        if(!historyManager.canRedo) return;
        historyManager.redo()
    }
    return (
        <ButtonGroup>
            <Button variant="outline" size={"icon-lg"} onClick={handleUndo}><BiUndo/></Button>
            <ButtonGroupSeparator/>
            <Button variant="outline" size={"icon-lg"} onClick={handleRedo}><BiRedo/></Button>
        </ButtonGroup>
    )
}

export default observer(UndoRedoControls);