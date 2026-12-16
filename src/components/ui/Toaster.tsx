import { observer } from "mobx-react-lite";
import { useRootStore } from "@/store/RootStore";
import { CheckCircle2, Info } from "lucide-react";

const Toaster = observer(function Toaster() {
  const { rootStore } = useRootStore();
  const { toasts } = rootStore.toastManager;

  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="flex items-center gap-2 rounded-full border bg-background/95 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-lg backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 duration-150"
        >
          {t.tone === "success" ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
          ) : (
            <Info className="h-3.5 w-3.5 text-primary shrink-0" />
          )}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
});

export default Toaster;
