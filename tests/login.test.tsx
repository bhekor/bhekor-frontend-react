// @vitest-environment jsdom
import { installRoutes } from "./routes";
import { beforeAll, expect, it } from "vitest";
import { screen, fireEvent } from "@testing-library/react";

/** Mount the actual Laravel-style initial page through the React resolver. */
beforeAll(async () => {
  installRoutes();
  const root = document.createElement("div");
  root.id = "app";
  root.dataset.page = JSON.stringify({
    component: "auth/Login",
    props: {
      cms: { admin_path: "manage" },
      canResetPassword: true,
      errors: {},
    },
    url: "/manage/login",
    version: "test",
  });
  document.body.append(root);
  // The cold Vite module transform shares CPU with other release checks.
  await import("../resources/js/app");
}, 30000);

it("resolves login under the configured path and exposes accessible controls", async () => {
  const password = await screen.findByLabelText("Password", {}, { timeout: 5000 });
  expect(password.getAttribute("type")).toBe("password");
  fireEvent.click(screen.getByRole("button", { name: "Show password" }));
  expect(password.getAttribute("type")).toBe("text");
  expect(screen.getByText("Forgot your password?").getAttribute("href")).toBe("/manage/forgot-password");
  expect(screen.getByText("Create one").getAttribute("href")).toBe("/manage/register");
});
