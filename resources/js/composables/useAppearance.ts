import { field } from "@/model";
import { preference, setAppearance, type Appearance } from "@/hooks/appearance";
export function useAppearance() {
  const appearance = field((preference("appearance") || "light") as Appearance);
  return {
    appearance,
    updateAppearance(v: Appearance) {
      appearance.value = v;
      setAppearance(v);
    },
  };
}
