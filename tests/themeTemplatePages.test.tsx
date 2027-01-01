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
import {
  createThemeTemplate,
  replaceTemplateAssignments,
  resolveThemeTemplates,
  updateThemeTemplate,
} from "@/lib/theme-builder-api";
import Create from "@/pages/builder/templates/Create";
import Index from "@/pages/builder/templates/Index";
import Show from "@/pages/builder/templates/Show";
import { beforeEach, describe, expect, it, vi } from "vitest";

const listTemplates = vi.hoisted(() => vi.fn());
const allowed = field(true);
vi.mock("@/composables/useCmsPermissions", () => ({
  useCmsPermissions: () => ({
    canCreateTemplates: allowed,
    canDeleteTemplates: allowed,
    canViewTemplates: field(true),
    canUpdateTemplates: allowed,
    canManageTemplateAssignments: allowed,
  }),
}));
vi.mock("@/layouts/Administration", () => ({ default: ({ children }: any) => <div>{children}</div> }));
vi.mock("@/lib/admin-url", () => ({ adminUrl: (path: string) => path }));
vi.mock("@/lib/content-api", () => ({ listContentTypes: async () => [] }));
vi.mock("@/lib/taxonomy-api", () => ({ listTaxonomies: async () => ({ items: [] }) }));
vi.mock("@core/notifications/index", () => ({ toast: { success: vi.fn() }, notifyApiError: vi.fn() }));
vi.mock("@/lib/theme-builder-api", () => {
  const item = {
    id: "example",
    title: "Blog post",
    template_kind: "single",
    status: "draft",
    revision_number: 2,
    assignments: [],
  };
  return {
    listThemeTemplates: listTemplates,
    getThemeTemplate: async () => ({ ...item }),
    createThemeTemplate: vi.fn(async () => item),
    updateThemeTemplate: vi.fn(async () => item),
    replaceTemplateAssignments: vi.fn(async (_id, assignments) => assignments),
    resolveThemeTemplates: vi.fn(async () => ({ main: { title: "Published home" } })),
  };
});

describe("Theme template dashboard", () => {
  beforeEach(() => {
    allowed.value = true;
    listTemplates.mockReset().mockResolvedValue({ items: [], meta: { total_pages: 1 } });
  });
  it("shows an empty library without invented templates", async () => {
    const page = renderPanel(Index);
    await settle();
    expect(page.container.textContent!).toContain("No templates yet.");
    expect(page.findAll("article")).toHaveLength(0);
    expect(page.container.textContent!.replace(/\s+/g, " ")).toContain("0–0 of 0 templates");
  });
  it("paginates loaded summaries once and searches across API pages", async () => {
    const items = Array.from({ length: 9 }, (_, index) => ({
      id: String(index),
      title: "Article " + index,
      status: "draft",
      template_kind: "single",
    }));
    listTemplates
      .mockResolvedValueOnce({ items: items.slice(0, 8), meta: { total_pages: 2 } })
      .mockResolvedValueOnce({ items: items.slice(8), meta: { total_pages: 2 } });
    const page = renderPanel(Index);
    await settle();
    expect(listTemplates).toHaveBeenNthCalledWith(2, expect.objectContaining({ page: 2 }));
    expect(page.findAll("article")).toHaveLength(8);
    fireEvent.click(page.get('[aria-label="Next page"]'));
    await settle();
    expect(page.findAll("article")).toHaveLength(1);
    expect(page.container.textContent!).toContain("Article 8");
    fireEvent.input(page.get('input[placeholder="Search templates..."]'), { target: { value: "Article 0" } });
    await settle();
    expect(page.container.textContent!).toContain("Article 0");
    expect(page.container.textContent!).not.toContain("Article 8");
  });
  it("updates the type badge and guidance before submitting the creation payload", async () => {
    const page = renderPanel(Create);
    expect(page.findAll("input[type=radio]")).toHaveLength(9);
    fireEvent.click(page.get("input[value=footer]"));
    fireEvent.input(page.get("#tpl-title"), { target: { value: "Site links" } });
    await settle();
    expect(Boolean(page.container.querySelector("aside"))).toBe(false);
    expect(page.get("#kind-hint").textContent?.trim()).toContain("bottom of the site");
    expect(page.get("form").lastElementChild?.textContent).toContain("Footer");
    fireEvent.submit(page.get("form"));
    await settle();
    expect(createThemeTemplate).toHaveBeenCalledWith({
      title: "Site links",
      description: null,
      template_kind: "footer",
    });
    page.unmount();
  });
  it("saves details, manages conditions and checks matches separately", async () => {
    const page = renderPanel(Show, { props: { templateId: "example" } });
    await settle();
    const click = async (text: string) => {
      fireEvent.click(screen.getByRole("button", { name: text }));
      await settle();
    };
    expect(page.get("h1").textContent?.trim()).toBe("Blog post");
    fireEvent.input(page.get("#tpl-title"), { target: { value: "Article" } });
    await settle();
    fireEvent.submit(page.get("form"));
    await settle();
    await settle();
    expect(updateThemeTemplate).toHaveBeenCalledWith("example", { title: "Article", description: null });
    expect(Boolean(page.container.querySelector("select"))).toBe(false);
    const choose = async (id: string, value: string) => {
      const trigger = page.get("#" + id);
      fireEvent.keyDown(trigger, { key: "ArrowDown" });
      const labels: Record<string, RegExp> = {
        "content.posts": /All posts/i,
        "content.item": /^Specific content item$/i,
        search: /Search/i,
      };
      fireEvent.click(await screen.findByRole("menuitem", { name: labels[value] }));
      await settle();
    };
    await choose("cond-type", "content.item");
    expect(page.get("#assignment-content").disabled).toBe(true);
    await choose("cond-type", "content.posts");
    expect(page.get("#cond-type").textContent?.trim()).toContain("All posts");
    fireEvent.click(page.get("#new-enabled"));
    await settle();
    await click("Add assignment");
    expect(page.get("#assignment-enabled-0").checked).toBe(false);
    fireEvent.click(page.get("#assignment-enabled-0"));
    await settle();
    expect(replaceTemplateAssignments).not.toHaveBeenCalled();
    await click("Save assignments");
    await settle();
    expect(replaceTemplateAssignments).toHaveBeenCalledWith("example", [
      { condition_type: "content.posts", condition_data: {}, is_enabled: true },
    ]);
    await click("Check matches");
    await settle();
    expect(resolveThemeTemplates).toHaveBeenCalledWith({ context_type: "homepage" });
    expect(page.get("aside").textContent?.trim()).toContain("Published home");
    await choose("resolve-context", "search");
    expect(page.get("aside").textContent?.trim()).not.toContain("Published home");
    page.unmount();
  });
  it("preserves permission restrictions", async () => {
    allowed.value = false;
    const create = renderPanel(Create);
    expect(Boolean(create.container.querySelector("form"))).toBe(false);
    const show = renderPanel(Show, { props: { templateId: "example" } });
    await settle();
    expect(show.get("#tpl-title").disabled).toBe(true);
    expect(Boolean(show.container.querySelector("#cond-type"))).toBe(false);
    create.unmount();
    show.unmount();
  });
});
