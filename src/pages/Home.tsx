import { useEffect, useRef } from "react";
import { observer } from "mobx-react-lite";
import RecentBoards from "@/components/Home/RecentBoards";
import { Button } from "@/components/ui/button";
import { useRootStore } from "@/store/RootStore";
import { ArrowRight, LayoutTemplate, Moon, Sun, Upload } from "lucide-react";
import { FaGithub } from "react-icons/fa";
import { useNavigate } from "react-router";
import BoardSearch from "@/modules/excileboard/board/components/BoardSearch";
import { BOARD_TEMPLATES } from "@/modules/excileboard/board/templates";
import Toaster from "@/components/ui/Toaster";

const Home = observer(function Home() {
  const { rootStore } = useRootStore();
  const navigate = useNavigate();
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void rootStore.BoardListManager.ensureStarterPlayground();
  }, [rootStore]);

  const handleCreate = async () => {
    const id = await rootStore.BoardManager.createBoard();
    navigate(`/board/${id}`);
  };

  const handleCreateTemplate = async (templateId: string) => {
    const id = await rootStore.BoardManager.createBoardFromTemplate(templateId);
    navigate(`/board/${id}`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const id = await rootStore.BoardManager.importFromFile(file);
      rootStore.toastManager.show("Imported board", "success");
      navigate(`/board/${id}`);
    } catch (err) {
      console.error("Failed to import board file", err);
      rootStore.toastManager.show("No valid board or scene data found", "info");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <div className="flex flex-col max-h-screen h-screen w-screen p-6 md:p-10 gap-5 overflow-hidden">
      <div className="flex flex-row justify-between items-center w-full gap-4">
        <div className="flex items-baseline gap-3">
          <h3 className="text-3xl md:text-4xl text-primary font-serif">
            ExcileBoard
          </h3>
          <span className="hidden sm:inline-block text-xs text-muted-foreground font-mono">
            Infinite Visual Workspace
          </span>
        </div>
        <div className="flex flex-row items-center gap-3">
          <BoardSearch />
          <Button
            variant="outline"
            size="icon"
            onClick={() => rootStore.themeManager.toggleTheme()}
            title={
              rootStore.themeManager.isDark
                ? "Switch to Light Theme"
                : "Switch to Dark Theme"
            }
          >
            {rootStore.themeManager.isDark ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </Button>
          <a
            href="https://github.com/prateeeksagar/excileboard"
            target="_blank"
            rel="noreferrer"
            className="cursor-pointer"
          >
            <FaGithub className="text-2xl text-primary cursor-pointer hover:scale-110 transition-all duration-200" />
          </a>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          onClick={handleCreate}
          variant="default"
          size="lg"
          className="w-fit hover:scale-[1.02] transition-all duration-200 rounded-full px-5 border cursor-pointer gap-2"
        >
          Start New Drawing
          <ArrowRight className="h-4 w-4" />
        </Button>

        <Button
          onClick={() => importInputRef.current?.click()}
          variant="outline"
          size="lg"
          className="w-fit rounded-full px-4 cursor-pointer gap-2"
        >
          <Upload className="h-4 w-4" />
          Import Board / Scene
        </Button>

        <input
          ref={importInputRef}
          type="file"
          accept=".json,.excalidraw,.png,.svg,application/json,image/png,image/svg+xml"
          className="hidden"
          onChange={handleImportFile}
        />
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground uppercase tracking-wider">
          <LayoutTemplate className="h-3.5 w-3.5" />
          <span>Start from Template</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {BOARD_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              onClick={() => handleCreateTemplate(tpl.id)}
              className="group flex flex-col items-start text-left rounded-lg border bg-card p-3 hover:border-primary hover:shadow-sm transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2 w-full">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: tpl.accent }}
                />
                <span className="font-medium text-sm group-hover:text-primary transition-colors truncate">
                  {tpl.name}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                {tpl.description}
              </p>
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0">
        <RecentBoards />
      </div>

      <span className="inline-flex w-full text-center justify-center text-xs font-mono tracking-wider text-muted-foreground">
        Developed by Prateek. why? just to showcase my skills.
      </span>
      <Toaster />
    </div>
  );
});

export default Home;
