import { render, act, cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import type { ElementType } from "react";
afterEach(cleanup);
export const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
export function renderPanel(
  Panel: ElementType,
  { props = {} }: { props?: Record<string, unknown>; attachTo?: HTMLElement } = {},
) {
  const calls = Object.fromEntries(
    ["select", "remove", "duplicate", "drop", "imageSettings", "updateSettings", "updateStyle"].map((name) => [
      name,
      vi.fn(),
    ]),
  );
  const handlers = Object.fromEntries(
    Object.entries(calls).map(([name, mock]) => ["on" + name[0].toUpperCase() + name.slice(1), mock]),
  );
  const panel = render(<Panel {...props} {...handlers} />);
  return {
    ...panel,
    emitted: (name: string) => calls[name].mock.calls,
    get: (selector: string): any => {
      const el = panel.container.querySelector(selector);
      if (!el) throw Error("Missing " + selector);
      return el;
    },
    findAll: (selector: string) => Array.from(panel.container.querySelectorAll<HTMLElement>(selector)),
    async setProps(next: Record<string, unknown>) {
      props = { ...props, ...next };
      panel.rerender(<Panel {...props} {...handlers} />);
      await settle();
    },
  };
}
