import { screen, viewValues } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Image as ImageIcon, X } from "lucide-react";
import { field, observe } from "@/model";
import "./CustomizerSidebar.css";

const CustomizerSidebar = screen(function CustomizerSidebarController(ctx) {
  const props = ctx.inputs<{
    title: string;
    theme?: { name: string; version: string; is_active: boolean } | null;
    thumbnail?: string | null;
  }>();
  const failed = field(false);
  observe(
    () => props.thumbnail,
    () => (failed.value = false),
  );
  const bindings = { props, failed };
  return ($slots) => {
    const { props, failed } = viewValues(bindings);
    const { title, theme, thumbnail } = props;
    return (
      <>
        <aside
          data-sb947cfde3=""
          style={ctx.attributes.style}
          className="customizer-settings flex min-h-0 w-[336px] shrink-0 flex-col overflow-hidden border-r border-[#e2dfeb] bg-white text-[#16132a]"
        >
          <header data-sb947cfde3="" className="flex h-14 shrink-0 items-center gap-3 px-4">
            <button
              data-sb947cfde3=""
              aria-label="Collapse panel"
              title="Collapse panel"
              className="text-[#29243c]"
              onClick={($event: any) => {
                ctx.emit("collapse");
              }}
            >
              <X className="size-[18px]" />
            </button>
            <h2 data-sb947cfde3="" className="min-w-0 flex-1 truncate text-sm font-bold">
              {title}
              {": "}
              {theme?.name ?? "Theme"}
            </h2>
            {$slots.tools ?? <></>}
          </header>
          <div data-sb947cfde3="" className="customizer-scroll min-h-0 flex-1 overflow-y-auto p-3.5">
            <section data-sb947cfde3="" className="mb-3 rounded-2xl bg-[#f7f5fb] p-3">
              <div data-sb947cfde3="" className="flex items-center gap-3">
                <div
                  data-sb947cfde3=""
                  className="grid h-14 w-16 shrink-0 place-items-center overflow-hidden rounded-lg bg-violet-100 text-violet-600"
                >
                  {thumbnail && !failed ? (
                    <img
                      data-sb947cfde3=""
                      src={thumbnail}
                      alt=""
                      className="size-full object-cover object-top"
                      onError={($event: any) => {
                        bindings.failed.value = true;
                      }}
                    />
                  ) : (
                    <ImageIcon className="size-6" aria-label="No theme screenshot" />
                  )}
                </div>
                <div data-sb947cfde3="" className="min-w-0">
                  <h3 data-sb947cfde3="" className="truncate text-[14px] font-extrabold" title={theme?.name}>
                    {theme?.name ?? "Theme"}
                  </h3>
                  {theme ? (
                    <div data-sb947cfde3="" className="mt-1.5 flex items-center gap-1.5">
                      <span
                        data-sb947cfde3=""
                        className={cx(
                          "shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold",
                          cx(theme.is_active ? "bg-[#d9f7e0] text-green-800" : "bg-[#fff3d6] text-[#9a6700]"),
                        )}
                      >
                        {theme.is_active ? "Active Theme" : "Installed Theme"}
                      </span>
                      <span
                        data-sb947cfde3=""
                        className="truncate rounded-full bg-[#f0eef5] px-2 py-1 text-[10px] font-semibold"
                      >
                        v{theme.version}
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>
              {theme && !theme.is_active ? (
                <p data-sb947cfde3="" className="mt-2 text-[11px] leading-4 text-[#6d687c]">
                  Installed theme · currently inactive
                </p>
              ) : null}
              <button
                data-sb947cfde3=""
                className="mt-2.5 inline-flex h-8 w-full items-center justify-center rounded-xl bg-white text-xs font-bold text-[#2a2540] hover:bg-violet-50"
                onClick={($event: any) => {
                  ctx.emit("close");
                }}
              >
                {" Change Theme "}
              </button>
            </section>
            {$slots.children ?? <></>}
          </div>
        </aside>
      </>
    );
  };
});
export default CustomizerSidebar;
