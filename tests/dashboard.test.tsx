// @vitest-environment jsdom
import { it, expect, vi } from "vitest";
import { fireEvent, screen, within, render } from "@testing-library/react";
import { installRoutes } from "./routes";
import { Breadcrumbs } from "../resources/js/layouts/AppLayout";
import type { DashboardData } from "../resources/js/dashboard/types";
const dashboard: DashboardData = {
  site: {
    name: "Acorn",
    url: "https://acorn.test",
    tagline: "News",
    host: "acorn.test",
    status: "online",
    updated_at: null,
    active_theme: "Journal",
    homepage_builder_id: "0eb2109d-1836-410c-b4c9-ff197274787d",
  },
  stats: {
    users: { value: 5, trend: 20 },
    pages: { value: 13, trend: null },
    posts: { value: 102, trend: -8 },
    media: 58,
    builder_pages: 7,
  },
  systemStatus: {
    website: "Online",
    website_healthy: true,
    runtime: "Laravel PHP",
    php_version: "8.3.2",
    database: "SQLite",
    database_healthy: true,
    cache: "array",
    queue: "sync",
    active_extensions: 2,
  },
  recentActivity: [
    {
      id: "a",
      actor: "Ren",
      action: "updated",
      title: "First article",
      href: "/content/abc/edit",
      timestamp: null,
      status: "draft",
    },
  ],
};
it("loads the authenticated Dashboard, routes, permissions and controls through Inertia", async () => {
  installRoutes();
  const memory = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => memory.set(key, value),
  });
  document.cookie = "XSRF-TOKEN=csrf-example; path=/";
  let unread = 2;
  const request = vi.fn(async (input: string, init?: RequestInit) => {
    if (init?.method === "PATCH") unread = 0;
    const payload =
      input.includes("unread-count") || init?.method === "PATCH"
        ? { data: { unread_count: unread } }
        : {
            data: unread
              ? [
                  {
                    id: "notice",
                    title: "Page published",
                    message: "Published",
                    created_at: "2025-01-02",
                    read_at: null,
                  },
                ]
              : [],
            meta: { unread_count: unread },
          };
    return new Response(JSON.stringify(payload), {
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", request);
  const root = document.createElement("div");
  root.id = "app";
  root.dataset.page = JSON.stringify({
    component: "Dashboard",
    url: "/manage/dashboard",
    version: "react-dev",
    props: {
      ...dashboard,
      auth: {
        user: { name: "Ren", id: 12, email: "ren@acorn.test" },
        primary_role: "Editor",
        permissions: ["content.view", "content.create", "builder.view", "builder.update", "media.view"],
      },
      cms: {
        site_name: "Acorn",
        site_url: dashboard.site.url,
        admin_path: "manage",
      },
      errors: {},
      flash: { success: "Signed in successfully" },
    },
  });
  document.body.append(root);
  await import("../resources/js/app");
  await screen.findByText(/Welcome, Ren/, {}, { timeout: 6000 });
  expect(screen.getByText("102")).toBeTruthy();
  expect(screen.getByText("-8%")).toBeTruthy();
  expect(screen.getByText("8.3.2")).toBeTruthy();
  expect(screen.getByText("First article").closest("a")?.pathname).toBe("/manage/content/abc/edit");
  expect(screen.getByText("Create Page").closest("a")?.getAttribute("href")).toBe(
    "/manage/content/create?type=page",
  );
  expect(screen.queryByText("Upload Media")).toBeNull();
  expect(screen.queryByText("Page Builder")).toBeNull();
  expect(await screen.findByText("Signed in successfully")).toBeTruthy();
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  click("Account menu");
  click("Developer mode Off");
  expect(screen.getByText("Page Builder")).toBeTruthy();
  expect(screen.getByText("Edit latest page").getAttribute("href")).toBe(
    "/manage/builder/" + dashboard.site.homepage_builder_id + "/edit",
  );
  expect(screen.queryByText("Theme Builder")).toBeNull();
  expect(localStorage.getItem("bhekor:developer-mode:12")).toBe("true");
  click("dark");
  expect(document.documentElement.classList.contains("dark")).toBe(true);
  expect(localStorage.getItem("appearance")).toBe("dark");
  click("Toggle sidebar");
  expect(document.cookie).toContain("sidebar:state=false");
  expect(screen.queryByText("Overview")).toBeNull();
  expect(screen.getByTitle("Pages").getAttribute("href")).toBe("/manage/content?type=page");
  fireEvent.keyDown(window, { ctrlKey: true, key: "k" });
  const search = screen.getByLabelText("Search Branble CMS");
  expect(document.activeElement).toBe(search);
  fireEvent.change(search, { target: { value: "posts" } });
  expect(within(screen.getByRole("banner")).getByText("Posts").closest("a")?.search).toBe("?type=post");
  fireEvent.keyDown(search, { key: "Escape" });
  click("Help");
  expect(screen.getByText("Dashboard shortcuts")).toBeTruthy();
  fireEvent.keyDown(document, { key: "Escape" });
  fireEvent.click(await screen.findByRole("button", { name: "Notifications, 2 unread" }));
  expect(await screen.findByText("Page published")).toBeTruthy();
  click("Mark all as read");
  expect(await screen.findByText("No notifications yet.")).toBeTruthy();
  const patch = request.mock.calls.find(([path]) => path.endsWith("/read-all"))?.[1];
  expect(patch?.method).toBe("PATCH");
  expect(patch?.credentials).toBe("same-origin");
  expect(new Headers(patch?.headers).get("X-XSRF-TOKEN")).toBe("csrf-example");
  vi.stubGlobal("innerWidth", 375);
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  click("Toggle sidebar");
  expect(within(screen.getByRole("dialog")).getByText("Overview")).toBeTruthy();
}, 15000);
it("links breadcrumb ancestors and marks the current page", () => {
  const { container } = render(
    <Breadcrumbs items={[{ title: "Admin", href: "/manage/dashboard" }, { title: "Content" }]} />,
  );
  expect(container.querySelector("a")?.pathname).toBe("/manage/dashboard");
  expect(container.querySelector("[aria-current=page]")?.textContent).toBe("Content");
});
