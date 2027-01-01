// @vitest-environment jsdom
import { screen, fireEvent } from "@testing-library/react";
import { renderPanel, settle } from "./renderPanel";
import { field } from "@/model";
vi.mock("@inertiajs/react", () => ({
  usePage: () => ({ props: {} }),
  Head: () => null,
  Link: ({ children }: any) => <a>{children}</a>,
  router: { visit: vi.fn() },
}));
import SettingsPanel from "@/components/builder/editor/SettingsPanel";
import type { BuilderWidget } from "@/types/builder";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/components/media/MediaPicker", () => ({
  default: ({ open, onConfirm }: any) =>
    open ? (
      <button onClick={() => onConfirm([{ id: "photo", mime_type: "image/jpeg" }])}>Pick photo</button>
    ) : null,
}));
vi.mock("@/lib/media-api", () => ({ mediaFileUrl: (id: string) => "/media/" + id }));
vi.mock("@/lib/navigation-api", () => ({
  listMenus: async () => ({ items: [] }),
  listMenuLocations: async () => [],
}));
vi.mock("@/lib/design-system-api", () => ({ getDesignSystem: async () => ({ tokens: {} }) }));
vi.mock("@/lib/api", () => ({}));
vi.mock("@core/notifications/index", () => ({}));
vi.mock("@/composables/useCmsPermissions", () => ({ useCmsPermissions: () => ({ canDevelopThemes: true }) }));

function panel(name: string, tab: "content" | "style" | "advanced" = "content") {
  const type = "core." + name;
  const key = name === "template_part" ? "key" : "placeholder";
  const widget = {
    type,
    name,
    settings_schema: { properties: { [key]: { type: "string" } } },
  } as unknown as BuilderWidget;
  return renderPanel(SettingsPanel, {
    props: {
      element: { id: "test-id", type, settings: { text: "🍀 Hello" } },
      tab,
      widgets: [widget],
      viewport: "desktop",
      isRoot: false,
      canSave: true,
      resolveStyle: () => ({ value: undefined, inherited: false }),
    },
  });
}
describe("Widget inspector", () => {
  it("edits gradients and overlays independently", async () => {
    const wrapper = panel("container", "style");
    fireEvent.click(wrapper.get('[aria-label="Background gradient"]'));
    await settle();
    fireEvent.click(wrapper.get('[aria-label="Background overlay"]'));
    await settle();
    expect(wrapper.emitted("updateStyle")?.[0]).toMatchObject([
      "background",
      { gradient: { type: "linear", angle: 135 } },
    ]);
    expect(wrapper.emitted("updateStyle")?.[1]).toMatchObject(["background", { overlay: { opacity: 40 } }]);
    await wrapper.setProps({
      viewport: "mobile",
      resolveStyle: (_, group, key) => ({
        value: group === "background" && key === "overlay" ? { color: "#123456", opacity: 40 } : undefined,
        inherited: true,
      }),
    });
    fireEvent.input(wrapper.get('[aria-label="overlay opacity"]'), { target: { value: "65" } });
    await settle();
    expect(wrapper.emitted("updateStyle")?.at(-1)).toEqual([
      "background",
      { overlay: { color: "#123456", opacity: 65 } },
    ]);
    fireEvent.click(wrapper.get('[aria-label="Background overlay"]'));
    await settle();
    expect(wrapper.emitted("updateStyle")?.at(-1)).toEqual(["background", { overlay: "none" }]);
    wrapper.unmount();
  });
  it("accepts image IDs and URLs for container backgrounds", async () => {
    const wrapper = panel("container", "style");
    fireEvent.click(wrapper.get("fieldset button"));
    await settle();
    fireEvent.click(screen.getByText("Pick photo"));
    expect(wrapper.emitted("updateStyle")?.[0]).toEqual(["background", { image: { media_id: "photo" } }]);
    const url = wrapper.get('[aria-label="Background image URL"]');
    fireEvent.input(url, { target: { value: "javascript:alert(1)" } });
    await settle();
    fireEvent.keyDown(url, { key: "Enter" });
    await settle();
    expect(wrapper.emitted("updateStyle")).toHaveLength(1);
    fireEvent.input(url, { target: { value: "/cover.png" } });
    await settle();
    fireEvent.keyDown(url, { key: "Enter" });
    await settle();
    expect(wrapper.emitted("updateStyle")?.[1]).toEqual(["background", { image: "/cover.png" }]);
    wrapper.unmount();
  });
  it.each([
    "container",
    "grid",
    "spacer",
    "divider",
    "heading",
    "text",
    "image",
    "button",
    "navigation",
    "search",
    "template_part",
    "icon",
    "gallery",
    "video",
    "audio",
    "map",
    "embed",
    "alert",
    "list",
    "quote",
  ])("provides editable controls for %s", async (name) => {
    const wrapper = panel(name);
    expect(wrapper.container.textContent!).not.toContain("test-id");
    expect(Boolean(wrapper.container.querySelector(".content input,.content textarea,.content select"))).toBe(
      true,
    );
    await wrapper.setProps({ tab: "style" });
    expect(wrapper.container.textContent!).toContain("Spacing");
    fireEvent.input(wrapper.get('[aria-label="Padding Top"]'), { target: { value: "16" } });
    await settle();
    expect(wrapper.emitted("updateStyle")?.at(-1)).toEqual(["spacing", { padding: "16px" }]);
    expect(wrapper.container.textContent!.includes("Typography")).toBe(
      !["image", "video", "audio", "map", "gallery", "embed", "divider", "spacer", "icon"].includes(name),
    );
    await wrapper.setProps({ tab: "advanced", disabled: true });
    expect(wrapper.container.textContent!).toContain("Responsive visibility");
    expect(wrapper.findAll("select,input,textarea").every((field) => field.disabled)).toBe(true);
    wrapper.unmount();
  });
  it("sizes videos with percentage widths, pixel heights and aspect ratios", async () => {
    const wrapper = panel("video", "style");
    fireEvent.input(wrapper.get('[aria-label="Width slider"]'), { target: { value: "75" } });
    await settle();
    fireEvent.input(wrapper.get('[aria-label="Height slider"]'), { target: { value: "480" } });
    await settle();
    fireEvent.change(wrapper.get('option[value="4 / 3"]').parentElement, { target: { value: "4 / 3" } });
    expect(wrapper.emitted("updateStyle")).toEqual([
      ["sizing", { width: "75%" }],
      ["sizing", { height: "480px" }],
      ["sizing", { aspectRatio: "4 / 3" }],
    ]);
    wrapper.unmount();
  });
  it("emits portable size and linked spacing values", async () => {
    const wrapper = panel("heading", "style");
    fireEvent.input(wrapper.get('[aria-label="Size slider"]'), { target: { value: "64" } });
    await settle();
    expect(wrapper.emitted("updateStyle")?.[0]).toEqual(["typography", { fontSize: "64px" }]);
    fireEvent.input(wrapper.get('[aria-label="Padding Top"]'), { target: { value: "16" } });
    await settle();
    expect(wrapper.emitted("updateStyle")?.at(-1)).toEqual(["spacing", { padding: "16px" }]);
    fireEvent.click(wrapper.get('[aria-label="Link Padding sides"]'));
    await settle();
    fireEvent.input(wrapper.get('[aria-label="Padding Left"]'), { target: { value: "10" } });
    await settle();
    expect(wrapper.emitted("updateStyle")?.at(-1)).toEqual(["spacing", { padding: "0 0 0 10px" }]);
    wrapper.unmount();
  });
  it("stores Unicode code point offsets when formatting text", async () => {
    const wrapper = panel("text");
    const field = wrapper.get("textarea");
    field.focus();
    field.setSelectionRange(3, 8);
    fireEvent.select(field);
    await settle();
    fireEvent.click(wrapper.get('[aria-label="bold"]'));
    await settle();
    expect(wrapper.emitted("updateSettings")?.[0]).toEqual([{ inlines: [{ start: 2, end: 7, marks: ["bold"] }] }]);
    wrapper.unmount();
  });
});
