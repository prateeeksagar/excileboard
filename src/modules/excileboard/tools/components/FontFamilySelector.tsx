import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { useRootStore } from "@/store/RootStore";
import { observer } from "mobx-react-lite";

const FONT_FAMILY_OPTIONS = [
  { value: "'Gochi Hand', 'Caveat', cursive", type: "Hand-drawn" },
  { value: "'Inter Variable', sans-serif", type: "Sans" },
  { value: "'Instrument Serif', Georgia, serif", type: "Serif" },
  { value: "'JetBrains Mono', ui-monospace, monospace", type: "Code" },
] as const;

const FontFamilySelector = observer(function FontFamilySelector() {
  const { rootStore } = useRootStore();
  const styleManager = rootStore.styleManager;

  return (
    <div className="flex flex-col gap-2 items-start justify-start p-1">
      <span className="text-xs text-start w-full">Font Family</span>
      <div className="flex flex-row gap-2">
        <ButtonGroup>
          {FONT_FAMILY_OPTIONS.map(({ value, type }) => (
            <Button
              key={`font-${type}`}
              onClick={() => styleManager.setFontFamily(value)}
              variant={value === styleManager.fontFamily ? "default" : "outline"}
              size="icon-lg"
              style={{ fontFamily: value }}
              title={type}
            >
              Aa
            </Button>
          ))}
        </ButtonGroup>
      </div>
    </div>
  );
});

export default FontFamilySelector;
