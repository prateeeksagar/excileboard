import { observer } from "mobx-react-lite";
import WhiteBoard from "./canvas/components/WhiteBoard";
import ViewPortControls from "./ui/ViewPortControls";
import ToolbarMenu from "./ui/ToolbarMenu";
import ToolControls from "./ui/ToolControls";
import { FaGithub } from "react-icons/fa";
import { Button } from "@/components/ui/button";
import MainMenuBar from "./ui/MainMenuBar";
import BoardProvider from "./board/providers/BoardProvider";
import { useParams } from "react-router";
import BoardSearch from "@/modules/excileboard/board/components/BoardSearch";

function ExcileDraw() {
    const { id } = useParams()
    return (
        <BoardProvider boardId={id!}>
            <div className="relative w-screen h-screen overflow-hidden">
                <WhiteBoard />
                <div className="absolute top-4 left-8 z-20">
                    <MainMenuBar />
                </div>
                <div className="flex flex-row gap-2 absolute bottom-4 left-8 z-10">
                    <ViewPortControls />
                </div>
                <div className="flex flex-col gap-2 absolute top-15 left-8">
                    <ToolControls />
                </div>
                <div className="flex flex-row gap-2 absolute top-8 left-1/2 -translate-x-1/2 -translate-y-1/2">
                    <ToolbarMenu />
                </div>

                <div className="flex flex-row gap-2 items-center absolute top-8 right-4 -translate-x-1/2 -translate-y-1/2">
                    <BoardSearch />
                    <a href="https://github.com/prateeeksagar/excileboard" target="_blank" className="cursor-pointer"><Button variant={"outline"} size={"icon-lg"}><FaGithub /></Button></a>
                </div>
            </div>
        </BoardProvider>
    );
}

export default observer(ExcileDraw);
