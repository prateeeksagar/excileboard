import RecentBoards from "@/components/Home/RecentBoards";
import { Button } from "@/components/ui/button";
import { useRootStore } from "@/store/RootStore";
import { ArrowBigRight } from "lucide-react";
import { FaGithub } from "react-icons/fa";
import { useNavigate } from "react-router";

export default function Home() {
  const { rootStore } = useRootStore();
  const navigate = useNavigate();

  const handleCreate = async () => {
    const id = await rootStore.BoardManager.createBoard();
    navigate(`/board/${id}`);
  };
  return (
    <div className="flex flex-col max-h-screen h-screen w-screen p-10 gap-4">
      <div className="flex flex-row justify-between w-full">
        <h3 className="text-4xl text-primary font-serif">ExcileBoard</h3>
        <div className="flex flex-row justify-between gap-2">
          <FaGithub className="text-2xl text-primary cursor-pointer hover:scale-125 transition-all duration-200" />
        </div>
      </div>

      <div className="flex flex-col">
        <Button
          onClick={handleCreate}
          variant={"default"}
          size={"lg"}
          className="w-fit hover:scale-105 transition-all duration-200 rounded-full px-4 py-4 border hover:cursor-pointer"
        >
          Start New Drawing
          <ArrowBigRight />
        </Button>
      </div>

      <div className="flex-1 min-h-0">
        <RecentBoards />
      </div>

      <span className="inline-flex w-full text-center justify-center text-sm font-mono tracking-wider text-muted-foreground">
        Developed by Prateek. why? just to showcase my skills.
      </span>
    </div>
  );
}
