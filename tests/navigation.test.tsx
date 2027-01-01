// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useAdmin } from "@/hooks/useAdmin";
import { installRoutes } from "./routes";

let permissions: string[] = [];
vi.mock("@inertiajs/react", () => ({
  usePage: () => ({ url: "/manage/dashboard", props: { auth: { user: { id: 2 }, permissions }, cms: {} } }),
}));

it("links limited accounts to authorized entry points and removes revoked links", () => {
  installRoutes();
  permissions = ["identity.view_roles", "extensions.install", "marketplace.manage"];
  const { result, rerender } = renderHook(useAdmin);
  const paths = () => result.current.groups.flatMap(group => group.entries.map(entry => entry.href));
  expect(paths()).toEqual(expect.arrayContaining([
    "/manage/access/roles", "/manage/extensions/install", "/manage/marketplace/manage",
  ]));
  expect(paths()).not.toContain("/manage/users");
  permissions = ["identity.create_users"];
  rerender();
  expect(paths()).toContain("/manage/users/create");
  expect(paths()).not.toContain("/manage/access/roles");
  permissions = [];
  rerender();
  expect(paths()).not.toContain("/manage/users/create");
});
