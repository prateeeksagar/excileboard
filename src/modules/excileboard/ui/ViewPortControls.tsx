import UndoRedoControls from "../history/components/UndoRedoControls";
import ZoomControls from "../canvas/components/ZoomControls";

export default function ViewPortControls() {
    return (
        <div className="flex flex-row gap-2">
            <ZoomControls/>
            <UndoRedoControls/>
        </div>
    )
}