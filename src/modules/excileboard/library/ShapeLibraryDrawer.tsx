import { useRef, useState } from "react";
import { observer } from "mobx-react-lite";
import { useRootStore } from "@/store/RootStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { BookmarkPlus, Download, Layers, Search, Trash2, Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ShapeLibraryItem } from "./ShapeLibraryManager";

function ItemPreview({ item }: { item: ShapeLibraryItem }) {
  // Compute compact SVG bounding box from serialized elements
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of item.elements) {
    const x = Number(el.x ?? 0);
    const y = Number(el.y ?? 0);
    const w = Math.max(8, Number(el.width ?? 60));
    const h = Math.max(8, Number(el.height ?? 40));
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h);
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 100;
    maxY = 80;
  }

  const pad = 10;
  const vb = `${minX - pad} ${minY - pad} ${Math.max(20, maxX - minX + pad * 2)} ${Math.max(20, maxY - minY + pad * 2)}`;

  return (
    <svg viewBox={vb} className="w-full h-14 overflow-visible">
      {item.elements.slice(0, 8).map((el, idx) => {
        const type = String(el.type ?? "rectangle");
        const x = Number(el.x ?? 0);
        const y = Number(el.y ?? 0);
        const w = Math.max(6, Number(el.width ?? 40));
        const h = Math.max(6, Number(el.height ?? 30));
        const stroke = typeof el.strokeColor === "string" ? el.strokeColor : "#334155";
        const fillRaw = typeof el.fillColor === "string" ? el.fillColor : "transparent";
        const fill = fillRaw === "transparent" ? "none" : fillRaw;

        if (type === "circle") {
          return (
            <ellipse
              key={idx}
              cx={x + w / 2}
              cy={y + h / 2}
              rx={w / 2}
              ry={h / 2}
              stroke={stroke}
              strokeWidth={4}
              fill={fill}
            />
          );
        }
        if (type === "diamond") {
          const pts = `${x + w / 2},${y} ${x + w},${y + h / 2} ${x + w / 2},${y + h} ${x},${y + h / 2}`;
          return (
            <polygon
              key={idx}
              points={pts}
              stroke={stroke}
              strokeWidth={4}
              fill={fill}
            />
          );
        }
        if (type === "arrow" || type === "line") {
          const x1 = Number(el.x1 ?? x);
          const y1 = Number(el.y1 ?? y);
          const x2 = Number(el.x2 ?? x + w);
          const y2 = Number(el.y2 ?? y + h);
          return (
            <line
              key={idx}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={stroke}
              strokeWidth={4}
            />
          );
        }
        if (type === "text") {
          return (
            <rect
              key={idx}
              x={x}
              y={y}
              width={Math.min(w, 90)}
              height={Math.max(10, h * 0.6)}
              rx={3}
              fill={stroke}
              opacity={0.45}
            />
          );
        }
        return (
          <rect
            key={idx}
            x={x}
            y={y}
            width={w}
            height={h}
            rx={type === "sticky" ? 10 : Math.min(12, Number(el.cornorRadius ?? 4))}
            stroke={stroke}
            strokeWidth={4}
            fill={fill}
          />
        );
      })}
    </svg>
  );
}

const ShapeLibraryDrawer = observer(function ShapeLibraryDrawer() {
  const { rootStore } = useRootStore();
  const { themeManager, shapeLibraryManager, selectionManager, toastManager } = rootStore;
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("All");
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!themeManager.libraryPanelOpen || themeManager.zenMode) return null;

  const categories = ["All", ...shapeLibraryManager.categories];
  const filtered = shapeLibraryManager.allItems.filter((item) => {
    const matchCategory = category === "All" || item.category === category;
    const matchQuery =
      !query.trim() ||
      item.name.toLowerCase().includes(query.trim().toLowerCase()) ||
      item.category.toLowerCase().includes(query.trim().toLowerCase());
    return matchCategory && matchQuery;
  });

  const handleExport = () => {
    const json = shapeLibraryManager.exportExcalidrawLib();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "excileboard-shapes.excalidrawlib";
    a.click();
    URL.revokeObjectURL(url);
    toastManager.show("Exported .excalidrawlib shape library", "success");
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      shapeLibraryManager.importExcalidrawLib(text);
    } catch {
      toastManager.show("Could not parse .excalidrawlib file", "default");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <aside
      onMouseDown={(e) => e.stopPropagation()}
      className="
        absolute top-16 right-6 z-25 w-72 max-h-[76vh]
        rounded-xl border bg-background/95 text-foreground backdrop-blur-md shadow-xl
        flex flex-col overflow-hidden
      "
    >
      <div className="flex items-center justify-between px-3 py-2.5 border-b">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold">Shape Library</span>
        </div>
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={() => themeManager.setLibraryPanelOpen(false)}
          title="Close Library"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="p-2.5 space-y-2 border-b">
        <div className="relative">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter shapes..."
            className="h-8 pl-8 text-xs"
          />
        </div>

        <div className="flex flex-wrap gap-1">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={cn(
                "px-2 py-0.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer",
                category === cat
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground",
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        {selectionManager.hasSelection && (
          <Button
            size="sm"
            variant="secondary"
            className="w-full h-7 text-xs gap-1.5"
            onClick={() => shapeLibraryManager.saveSelectionAsItem()}
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            Save Selected to Library
          </Button>
        )}
      </div>

      <ScrollArea className="flex-1 min-h-[180px] p-2.5">
        {filtered.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-8">
            No library items match your filter.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {filtered.map((item) => (
              <div
                key={item.id}
                onClick={() => shapeLibraryManager.insertItem(item.id)}
                className="
                  group relative rounded-lg border bg-card/70 hover:bg-accent/60 hover:border-primary/40
                  p-2 cursor-pointer transition-all flex flex-col justify-between gap-1.5
                "
                title={`Click to insert "${item.name}"`}
              >
                {!item.builtIn && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      shapeLibraryManager.removeUserItem(item.id);
                    }}
                    title="Delete saved item"
                    className="
                      opacity-0 group-hover:opacity-100 absolute top-1 right-1 p-1 rounded
                      bg-background/90 text-muted-foreground hover:text-destructive transition-opacity cursor-pointer
                    "
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
                <ItemPreview item={item} />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium truncate leading-tight">
                    {item.name}
                  </p>
                  <p className="text-[10px] text-muted-foreground truncate">
                    {item.category}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>

      <div className="p-2 border-t flex items-center gap-1.5 bg-muted/30">
        <Button
          size="sm"
          variant="outline"
          className="flex-1 h-7 text-xs gap-1"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="h-3 w-3" />
          Import
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="flex-1 h-7 text-xs gap-1"
          onClick={handleExport}
        >
          <Download className="h-3 w-3" />
          Export Lib
        </Button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".excalidrawlib,.json,application/json"
        className="hidden"
        onChange={handleImport}
      />
    </aside>
  );
});

export default ShapeLibraryDrawer;
