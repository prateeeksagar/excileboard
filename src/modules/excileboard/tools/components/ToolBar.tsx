import { Button } from "@/components/ui/button";
import { observer } from "mobx-react-lite";
import type { TOOL_OPTION } from "../../types/tools";
import { Diamond, Pencil, Square, Circle as CircleIcon, MousePointer2, MoveRight, Type, Minus, EraserIcon, Hand } from "lucide-react";
import { useRootStore } from "@/store/RootStore";
import { cn } from "@/lib/utils";

const tools: TOOL_OPTION[] = [
    { name: "Hand", value: "hand", icon: <Hand />, shortcut: "H" },
    { name: "Selection", value: "select", icon: <MousePointer2 />, shortcut: 1 },
    { name: "Rectangle", value: "rectangle", icon: <Square />, shortcut: 2 },
    { name: "Diamond", value: "diamond", icon: <Diamond />, shortcut: 3 },
    { name: "Circle", value: "circle", icon: <CircleIcon />, shortcut: 4 },
    { name: "Arrow", value: "arrow", icon: <MoveRight />, shortcut: 5 },
    { name: "Pencil", value: "pencil", icon: <Pencil />, shortcut: 6 },
    { name: "Text", value: "text", icon: <Type />, shortcut: 7 },
    { name: "Line", value: "line", icon: <Minus />, shortcut: 8 },
    { name: "Eraser", value: "eraser", icon: <EraserIcon />, shortcut: 9 }
]

function Toolbar() {
    const { rootStore } = useRootStore();
    const { toolManager } = rootStore
    return (
        <div className="bg-accent p-2 flex flex-row gap-2 rounded-md shadow-xl border relative">
            {tools.map(({ name, value, icon, shortcut }) => (
                <div className="relative" key={name}>
                    <Button size={"icon-lg"} variant={toolManager.activeTool == value ? "default" : "ghost"} className="hover:ring-1 font-thin" onClick={() => toolManager.setActiveTool(value)}>{icon}</Button>
                    <div className={cn("absolute bottom-0 right-1 text-[8px] font-light", toolManager.activeTool == value && "text-primary-foreground")}>{shortcut}</div>
                </div>
            ))}
        </div>
    )
}

export default observer(Toolbar)