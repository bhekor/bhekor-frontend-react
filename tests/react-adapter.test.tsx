// @vitest-environment jsdom
/** @jsxImportSource react */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationManager } from "@core/notifications/manager";
import { ToastProvider } from "../resources/js/notifications/ToastProvider";
import { createToast } from "@core/notifications/toast";

describe("React ToastProvider adapter", () => {
  let manager: NotificationManager;
  let toast: ReturnType<typeof createToast>;

  beforeEach(() => {
    vi.useFakeTimers();
    manager = new NotificationManager({ animations: false });
    toast = createToast(manager);
  });

  afterEach(() => {
    cleanup();
    manager.clear();
    vi.useRealTimers();
  });

  it("renders shared notifications through the React adapter", () => {
    render(
      <ToastProvider manager={manager}>
        <main>App content</main>
      </ToastProvider>,
    );

    act(() => {
      toast.success("Settings saved successfully");
      toast.error("Unable to publish page", { title: "Publish failed" });
    });

    expect(screen.getByText("App content")).toBeTruthy();

    const status = screen.getByRole("status");
    expect(status.textContent).toContain("Settings saved successfully");
    expect(status.getAttribute("aria-live")).toBe("polite");

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Publish failed");
    expect(alert.textContent).toContain("Unable to publish page");
    expect(alert.getAttribute("aria-live")).toBe("assertive");
  });

  it("renders messages as plain text (no HTML injection)", () => {
    render(<ToastProvider manager={manager} />);
    const payload = '<img src=x onerror="alert(1)">';

    act(() => {
      toast.warning(payload, { title: "<b>Title</b>" });
    });

    const item = screen.getByRole("status");
    expect(item.textContent).toContain(payload);
    expect(item.textContent).toContain("<b>Title</b>");
    expect(item.querySelector("img")).toBeNull();
    expect(item.querySelector("b")).toBeNull();
  });

  it("dismisses via the close button and Escape key", () => {
    render(<ToastProvider manager={manager} />);
    let id = "";
    act(() => {
      id = toast.info("Dismiss me");
    });

    fireEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));
    expect(manager.getVisible()).toHaveLength(0);
    void id;

    act(() => {
      toast.info("Escape me");
    });
    fireEvent.keyDown(screen.getByRole("status"), { key: "Escape" });
    expect(manager.getVisible()).toHaveLength(0);
  });

  it("runs action callbacks and dismisses by default", () => {
    render(<ToastProvider manager={manager} />);
    const onClick = vi.fn();
    act(() => {
      toast.success("Page deleted", { action: { label: "Undo", onClick } });
    });

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(manager.getVisible()).toHaveLength(0);
  });

  it("pauses on hover and resumes on leave", () => {
    render(<ToastProvider manager={manager} />);
    act(() => {
      toast.info("Hover me", { duration: 1000 });
    });

    const item = screen.getByRole("status");
    fireEvent.mouseEnter(item);
    expect(manager.getVisible()[0].paused).toBe(true);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(manager.getVisible()).toHaveLength(1);

    fireEvent.mouseLeave(item);
    expect(manager.getVisible()[0].paused).toBe(false);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(manager.getVisible()).toHaveLength(0);
  });

  it("renders progress for timed notifications and not for persistent ones", () => {
    const { container } = render(<ToastProvider manager={manager} />);
    act(() => {
      toast.success("Timed", { duration: 4000 });
      toast.error("Persistent", { duration: 0 });
    });

    const progressBars = container.querySelectorAll(".bkr-toast__progress");
    expect(progressBars).toHaveLength(1);
    expect(container.querySelector(".bkr-toast__progress-bar")?.getAttribute("style")).toContain(
      "animation-duration: 4000ms",
    );
  });

  it("applies positions from the shared config and cleans up on unmount", () => {
    const unsubscribeSpy = vi.fn();
    const originalSubscribe = manager.subscribe.bind(manager);
    vi.spyOn(manager, "subscribe").mockImplementation((listener) => {
      const unsubscribe = originalSubscribe(listener);
      return () => {
        unsubscribeSpy();
        unsubscribe();
      };
    });

    const { container, unmount } = render(<ToastProvider manager={manager} />);
    act(() => {
      manager.configure({ position: "bottom-right" });
    });
    const region = screen.getByRole("region");
    expect(region.getAttribute("data-position")).toBe("bottom-right");
    expect(region.className).toContain("sm:right-4");
    expect(container).toBeTruthy();

    unmount();
    expect(unsubscribeSpy).toHaveBeenCalledTimes(1);
    expect(() => toast.info("After unmount")).not.toThrow();
  });
});
