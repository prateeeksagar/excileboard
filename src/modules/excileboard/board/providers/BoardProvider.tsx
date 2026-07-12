import { useRootStore } from "@/store/RootStore";
import { useEffect } from "react";

function BoardProvider({ boardId, children}: {boardId: string, children: React.ReactNode}) {
    const { rootStore } = useRootStore()

    useEffect(() => {
        rootStore.BoardManager.open(boardId)
        rootStore.shortcutManager.listen()

        return () => {
            rootStore.BoardManager.dispose()
            rootStore.shortcutManager.destroy()
        }
    }, [boardId])

    return children;
}

export default BoardProvider;