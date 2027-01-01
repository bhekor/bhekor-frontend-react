// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import Ai from "@/pages/website-settings/Ai";
import { apiRequest } from "@/lib/api";

const page = { props: {} };
vi.mock("@inertiajs/react", () => ({
  usePage: () => page,
  Head: () => null,
  Link: () => null,
}));
vi.mock("@/layouts/Administration", () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/pages/website-settings/SettingsNav", () => ({ default: () => null }));
vi.mock("@/pages/website-settings/SettingsHeading", () => ({ default: () => null }));
vi.mock("@/lib/admin-url", () => ({ adminUrl: (path: string) => path }));
vi.mock("@/lib/api", () => ({ apiRequest: vi.fn(), ApiClientError: Error }));
afterEach(() => {cleanup(); vi.clearAllMocks();});

const preferences = { mode: "personal", prefer: "personal", fallback: false, primary: "openai", profiles: {} };
const catalog = {
  openai: {name: "OpenAI", endpoint: "https://example.test/chat", suggestion: "sample"},
  gemini: {name: "Gemini", endpoint: "https://example.test/models", suggestion: "sample"},
};
function setup(editable: boolean) {
  const { container } = render(<Ai preferences={preferences} platform={[]} catalog={catalog} editable={editable} />);
  const key = container.querySelector<HTMLInputElement>("#ai-key")!;
  const form = container.querySelector("form")!;
  return { key, form };
}

it("clears personal credentials after saving and never renders them in the profile", async () => {
  const { key, form } = setup(true);
  fireEvent.change(key, {target: {value: "unit-test-only"}});
  vi.mocked(apiRequest).mockResolvedValue({data: {...preferences, profiles: {openai: {
    endpoint: catalog.openai.endpoint, enabled: true, model: "sample",
  }}}});
  fireEvent.submit(form);
  await screen.findByText("Configuration saved.");
  expect(JSON.parse(String(vi.mocked(apiRequest).mock.calls[0][1]?.body))).toMatchObject({
    provider: "openai", key: "unit-test-only", mode: "personal",
  });
  expect(key.value).toBe("");
  expect(document.body.textContent).not.toContain("unit-test-only");
});

it("blocks submissions for readers", () => {
  const { form } = setup(false);
  fireEvent.submit(form);
  expect(apiRequest).not.toHaveBeenCalled();
});
