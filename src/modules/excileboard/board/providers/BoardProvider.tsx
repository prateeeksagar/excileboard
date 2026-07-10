import { useRootStore } from "@/store/RootStore";
import { useEffect } from "react";

function BoardProvider({ boardId, children}: {boardId: string, children: React.ReactNode}) {
    const { rootStore } = useRootStore()

    useEffect(() => {
        rootStore.BoardManager.open(boardId)

        return () => rootStore.BoardManager.dispose()
    }, [boardId])

    return children;
}

export default BoardProvider;