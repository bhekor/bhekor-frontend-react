import { screen, viewValues } from "@/model";
import MediaPicker from "@/components/media/MediaPicker";
import { mediaFileUrl } from "@/lib/media-api";
import type { BuilderViewport } from "@/types/builder-document";
import type { ContentMediaAssociation } from "@/types/media";
import { ImagePlus, Link2 } from "lucide-react";
import { derived, field, observe } from "@/model";

const BackgroundImage = screen(function BackgroundImageController(ctx) {
  const props = ctx.inputs<{
    value: unknown;
    inherited: boolean;
    viewport: BuilderViewport;
    disabled?: boolean;
  }>();
  const emit = ctx.emit;
  const open = field(false);
  const error = field("");
  const draft = field("");
  const id = derived(() => {
    const image = props.value;
    return image && typeof image === "object" && "media_id" in image && typeof image.media_id === "string"
      ? image.media_id
      : "";
  });
  const selected = derived<ContentMediaAssociation[]>(() =>
    id.value ? [{ id: id.value, role: "attachment", sort_order: 0 }] : [],
  );
  const url = derived(() =>
    typeof props.value === "string" && props.value !== "none"
      ? props.value.replace(/^url\(\s*(['"]?)(.*?)\1\s*\)$/i, "$2")
      : "",
  );
  const preview = derived(() => (id.value ? mediaFileUrl(id.value) : valid(url.value) ? url.value : ""));
  observe(
    () => props.value,
    () => {
      draft.value = url.value;
      error.value = "";
    },
    { immediate: true },
  );
  function valid(value: string) {
    return /^(?:https?:\/\/|\/(?!\/))[^\s<>"'\\]+$/i.test(value);
  }
  function apply() {
    const value = draft.value.trim();
    if (!valid(value)) {
      error.value = "Use an HTTPS, HTTP or site-relative image URL.";
      return;
    }
    error.value = "";
    emit("change", value);
  }
  function choose(items: ContentMediaAssociation[]) {
    const item = items[0];
    if (!item || props.disabled) return;
    if (item.mime_type && !item.mime_type.startsWith("image/")) {
      error.value = "Please select an image file.";
      return;
    }
    emit("change", { media_id: item.id });
  }
  const bindings = { props, emit, open, error, draft, id, selected, url, preview };
  return ($slots) => {
    const { props, emit, open, error, draft, id, selected, url, preview } = viewValues(bindings);
    const { value, inherited, viewport, disabled } = props;
    return (
      <>
        <fieldset disabled={disabled} className="min-w-0 space-y-2 text-xs">
          <legend className="w-full font-medium">
            {"Background image "}
            {inherited ? <span className="float-right text-violet-700">Inherited</span> : null}
          </legend>
          <button
            type="button"
            className="flex w-full flex-col items-center gap-2 overflow-hidden rounded-lg border border-dashed border-violet-300 bg-violet-50 pb-3 font-semibold text-violet-700 hover:bg-violet-100"
            onClick={($event: any) => {
              bindings.open.value = true;
            }}
          >
            {preview ? (
              <img
                src={preview}
                alt="Background preview"
                className="h-28 w-full object-cover"
                referrerPolicy="no-referrer"
                onError={($event: any) => {
                  bindings.error.value = "Unable to load this image.";
                }}
              />
            ) : (
              <ImagePlus className="mt-4 size-5" />
            )}{" "}
            {preview ? "Replace image" : "Upload or select from library"}
          </button>
          {id ? (
            <p className="text-[11px] text-slate-500">Only public library images appear on the live site.</p>
          ) : null}
          <div className="flex items-center gap-2 rounded-md border bg-white px-2 focus-within:border-violet-500">
            <Link2 className="size-4 shrink-0 text-slate-500" />
            <input
              value={draft ?? ""}
              onChange={($event: any) => {
                bindings.draft.value = $event.target.value;
              }}
              aria-label="Background image URL"
              placeholder="Paste image URL"
              className="h-8 min-w-0 flex-1 border-0 bg-transparent p-0 text-xs focus:ring-0"
              onKeyDown={($event: any) => {
                if ($event.key !== "Enter") return;
                $event.preventDefault();
                (apply as Function)($event);
              }}
              onInput={($event: any) => {
                bindings.error.value = "";
              }}
            />
            <button
              type="button"
              className="font-semibold text-violet-700"
              disabled={!draft.trim()}
              onClick={apply}
            >
              Apply
            </button>
          </div>
          {error ? (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          ) : null}
          <div className="flex justify-between">
            {value && value !== "none" ? (
              <button
                type="button"
                className="text-red-600"
                onClick={($event: any) => {
                  viewport === "desktop" ? emit("clear") : emit("change", "none");
                }}
              >
                {" Remove image "}
              </button>
            ) : null}
            {viewport !== "desktop" && !inherited && value ? (
              <button
                type="button"
                className="text-violet-700"
                onClick={($event: any) => {
                  emit("clear");
                }}
              >
                {" Reset to inherited "}
              </button>
            ) : null}
          </div>
          <MediaPicker
            open={open}
            onUpdateOpen={($value: any) => {
              bindings.open.value = $value;
            }}
            initialCategory="image"
            multiple={false}
            selected={selected}
            onConfirm={choose}
          />
        </fieldset>
      </>
    );
  };
});
export default BackgroundImage;
