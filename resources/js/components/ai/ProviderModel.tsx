import { screen, viewValues, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Box, Cpu, Network, Orbit, Sparkle, Sun } from "lucide-react";
export type ModelOption = {
  id: string;
  provider: string;
  name: string;
  model: string;
  source: "platform" | "personal";
};
const ProviderModel = screen(function ProviderModelController(ctx) {
  const inputProps = ctx.inputs<{ option: ModelOption; compact?: boolean }>();
  const icons: Record<string, [typeof Box, string]> = {
    gemini: [Sparkle, "bg-blue-50 text-blue-600"],
    openrouter: [Network, "bg-indigo-50 text-indigo-600"],
    nvidia_nim: [Cpu, "bg-lime-50 text-lime-700"],
    anthropic: [Sun, "bg-orange-50 text-orange-700"],
    openai: [Orbit, "bg-teal-50 text-teal-700"],
  };
  const bindings = { icons };
  return ($slots) => {
    const { icons } = viewValues(bindings);
    const { option, compact } = inputProps;
    return (
      <>
        <span
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
          title={option.name + " · " + option.model}
        >
          <span
            className={cx(
              "grid shrink-0 place-items-center rounded-lg",
              cx([compact ? "size-7" : "size-9", icons[option.provider]?.[1] ?? "bg-violet-50 text-violet-700"]),
            )}
          >
            <Dynamic as={icons[option.provider]?.[0] ?? Box} className="size-[18px]" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-bold leading-[18px]">{option.name}</span>
            <span
              className={cx(
                "block text-xs font-medium leading-4 tracking-normal text-muted-foreground",
                cx(compact ? "truncate" : "break-all"),
              )}
            >
              {option.model}
            </span>
          </span>
        </span>
      </>
    );
  };
});
export default ProviderModel;
