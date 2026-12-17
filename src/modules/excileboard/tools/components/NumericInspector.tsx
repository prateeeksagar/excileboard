import { observer } from "mobx-react-lite";
import { useRootStore } from "@/store/RootStore";
import { Separator } from "@/components/ui/separator";
import type { BaseElementManager } from "../../elements/managers/BaseElementManager";

const NumericInspector = observer(function NumericInspector() {
  const { rootStore } = useRootStore();
  const { selectionManager, historyManager } = rootStore;
  const selected = selectionManager.selectedElements;
  if (selected.length !== 1) return null;

  const el = selected[0];
  if (el.locked) return null;

  const b = el.getBounds();
  const isConnector = el.type === "arrow" || el.type === "line";

  const commitNumber = (
    field: "x" | "y" | "width" | "height" | "angle",
    raw: string,
  ) => {
    const num = Number(raw);
    if (!Number.isFinite(num)) return;

    if (isConnector) {
      if (field === "x") {
        el.move(num - b.x, 0);
        historyManager.snapshot();
      } else if (field === "y") {
        el.move(0, num - b.y);
        historyManager.snapshot();
      }
      return;
    }

    if (field === "width" || field === "height") {
      el.update({ [field]: Math.max(8, num) } as Partial<BaseElementManager>);
    } else if (field === "angle") {
      el.update({ angle: ((num % 360) + 360) % 360 } as Partial<BaseElementManager>);
    } else {
      el.update({ [field]: num } as Partial<BaseElementManager>);
    }
    historyManager.snapshot();
  };

  return (
    <div className="mb-2">
      <p className="text-xs font-medium text-foreground mb-1.5">Dimensions</p>
      <div className="grid grid-cols-2 gap-1.5 text-[11px]">
        {(
          [
            { key: "x", label: "X", value: Math.round(b.x), disabled: false },
            { key: "y", label: "Y", value: Math.round(b.y), disabled: false },
            {
              key: "width",
              label: "W",
              value: Math.round(b.width),
              disabled: isConnector,
            },
            {
              key: "height",
              label: "H",
              value: Math.round(b.height),
              disabled: isConnector,
            },
          ] as const
        ).map((item) => (
          <label
            key={item.key}
            className="flex items-center gap-1 rounded-md border px-1.5 py-1 bg-background"
          >
            <span className="text-muted-foreground font-mono w-3">{item.label}</span>
            <input
              key={`${el.id}-${item.key}-${item.value}`}
              type="number"
              defaultValue={item.value}
              disabled={item.disabled}
              onBlur={(e) => commitNumber(item.key, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  commitNumber(item.key, (e.target as HTMLInputElement).value);
                  (e.target as HTMLInputElement).blur();
                }
              }}
              className="w-full bg-transparent text-right font-mono text-xs outline-none disabled:opacity-50"
            />
          </label>
        ))}
      </div>

      {!isConnector && (
        <label className="mt-1.5 flex items-center justify-between gap-2 rounded-md border px-1.5 py-1 bg-background text-[11px]">
          <span className="text-muted-foreground font-mono">Angle°</span>
          <input
            key={`${el.id}-angle-${Math.round(el.angle)}`}
            type="number"
            defaultValue={Math.round(el.angle)}
            onBlur={(e) => commitNumber("angle", e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                commitNumber("angle", (e.target as HTMLInputElement).value);
                (e.target as HTMLInputElement).blur();
              }
            }}
            className="w-16 bg-transparent text-right font-mono text-xs outline-none"
          />
        </label>
      )}

      <Separator className="my-2" />
    </div>
  );
});

export default NumericInspector;
