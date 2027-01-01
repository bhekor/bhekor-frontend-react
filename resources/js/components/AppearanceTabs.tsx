import { screen, viewValues, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { useAppearance } from "@/composables/useAppearance";
import { Monitor, Moon, Sun } from "lucide-react";

const AppearanceTabs = screen(function AppearanceTabsController(ctx) {
  interface Props {
    class?: string;
  }
  const { class: containerClass = "" } = ctx.inputs<Props>();
  const { appearance, updateAppearance } = useAppearance();
  const tabs = [
    { value: "light", Icon: Sun, label: "Light" },
    { value: "dark", Icon: Moon, label: "Dark" },
    { value: "system", Icon: Monitor, label: "System" },
  ] as const;
  const bindings = { containerClass, appearance, updateAppearance, tabs };
  return ($slots) => {
    const { containerClass, appearance, updateAppearance, tabs } = viewValues(bindings);
    return (
      <>
        <div
          className={cx(["inline-flex gap-1 rounded-lg bg-neutral-100 p-1 dark:bg-neutral-800", containerClass])}
        >
          {each(tabs, ({ value, Icon, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={appearance === value}
              onClick={($event: any) => {
                updateAppearance(value);
              }}
              className={cx([
                "flex items-center rounded-md px-3.5 py-1.5 transition-colors",
                appearance === value
                  ? "bg-white shadow-sm dark:bg-neutral-700 dark:text-neutral-100"
                  : "text-neutral-500 hover:bg-neutral-200/60 hover:text-black dark:text-neutral-400 dark:hover:bg-neutral-700/60",
              ])}
            >
              <Dynamic as={Icon} className="-ml-1 h-4 w-4" />
              <span className="ml-1.5 text-sm">{label}</span>
            </button>
          ))}
        </div>
      </>
    );
  };
});
export default AppearanceTabs;
