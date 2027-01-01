// @vitest-environment jsdom
import { getSettingsGroup, updateSettingsGroup } from "@/lib/settings-api";
import { usePreferences } from "@/pages/website-settings/usePreferences";
import type { SettingsGroup } from "@/types/settings";
import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import { beforeEach, expect, it, vi } from "vitest";
import { screen as createScreen, field } from "@/model";
vi.mock("@inertiajs/react", () => ({ usePage: () => ({ props: {} }) }));

const permission = field(true);
vi.mock("@/composables/useCmsPermissions", () => ({
  useCmsPermissions: () => ({ canUpdateSettings: permission }),
}));
vi.mock("@/composables/useUnsavedChanges", () => ({ useUnsavedChanges: vi.fn() }));
vi.mock("@/lib/settings-api", () => ({ getSettingsGroup: vi.fn(), updateSettingsGroup: vi.fn() }));
vi.mock("@/lib/api", () => ({ apiFieldErrorsToMap: () => ({ "reading.posts_per_page": "Out of range" }) }));
vi.mock("@core/notifications/index", () => ({
  toast: { success: vi.fn(), info: vi.fn() },
  notifyApiError: vi.fn(),
}));

const data = (posts = 25) =>
  ({
    key: "reading",
    settings: [
      { key: "reading.posts_per_page", value: posts, default: 10 },
      { key: "reading.homepage_display", value: "latest_posts", default: "latest_posts" },
    ],
  }) as SettingsGroup;
const Editor = createScreen(() => {
  const prefs = usePreferences(
    "reading",
    { posts: 10, staticPage: false },
    { posts: "reading.posts_per_page", staticPage: "reading.homepage_display" },
  );
  return () => (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void prefs.save();
      }}
    >
      <input
        type="number"
        value={prefs.form.value.posts}
        disabled={prefs.disabled.value}
        onChange={(e) => (prefs.form.value.posts = Number(e.target.value))}
      />
      <button type="submit">Save</button>
      <button type="button" onClick={prefs.load}>
        Retry
      </button>
      <button type="button" onClick={prefs.discard}>
        Discard
      </button>
      <button type="button" onClick={prefs.reset}>
        Reset
      </button>
      <span>{prefs.error.value}</span>
    </form>
  );
});
beforeEach(() => {
  vi.clearAllMocks();
  permission.value = true;
  vi.mocked(getSettingsGroup).mockResolvedValue(data());
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const submit = () => fireEvent.click(screen.getByText("Save"));
it("submits only the changed settings and adopts server values", async () => {
  vi.mocked(updateSettingsGroup).mockResolvedValue({ group: data(32), meta: {} });
  render(<Editor />);
  const input = await screen.findByDisplayValue("25");
  fireEvent.change(input, { target: { value: "33" } });
  submit();
  await screen.findByDisplayValue("32");
  expect(updateSettingsGroup).toHaveBeenCalledWith("reading", { "reading.posts_per_page": 33 });
});
it("keeps rejected edits until discard and stages defaults only after confirmation", async () => {
  vi.mocked(updateSettingsGroup).mockRejectedValueOnce(new Error());
  render(<Editor />);
  fireEvent.change(await screen.findByDisplayValue("25"), { target: { value: "200" } });
  submit();
  await screen.findByText(/Out of range/);
  expect(screen.getByDisplayValue("200")).toBeTruthy();
  fireEvent.click(screen.getByText("Discard"));
  vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  fireEvent.click(screen.getByText("Reset"));
  expect(screen.getByDisplayValue("25")).toBeTruthy();
  fireEvent.click(screen.getByText("Reset"));
  expect(screen.getByDisplayValue("10")).toBeTruthy();
  expect(updateSettingsGroup).toHaveBeenCalledTimes(1);
});
it("blocks updates for read-only users after retry", async () => {
  permission.value = false;
  vi.mocked(getSettingsGroup).mockRejectedValueOnce(new Error());
  render(<Editor />);
  await waitFor(() => expect(getSettingsGroup).toHaveBeenCalled());
  fireEvent.click(screen.getByText("Retry"));
  expect(((await screen.findByDisplayValue("25")) as HTMLInputElement).disabled).toBe(true);
  submit();
  expect(updateSettingsGroup).not.toHaveBeenCalled();
});
