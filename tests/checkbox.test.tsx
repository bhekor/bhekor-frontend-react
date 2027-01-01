// @vitest-environment jsdom
import { createRef } from "react";
import { fireEvent, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Checkbox } from "@/components/ui/checkbox/Checkbox";

it("exposes mixed selection and emits the next boolean", () => {
  const change = vi.fn();
  const ref = createRef<HTMLInputElement>();
  const view = render(<Checkbox ref={ref} checked="indeterminate" onUpdateChecked={change} />);
  expect(ref.current?.indeterminate).toBe(true);
  fireEvent.click(ref.current!);
  expect(change).toHaveBeenCalledWith(true);
  view.rerender(<Checkbox ref={ref} checked disabled />);
  expect(ref.current?.indeterminate).toBe(false);
  expect(ref.current?.disabled).toBe(true);
  expect(ref.current?.checked).toBe(true);
  view.unmount();
});

it("keeps native labels, form submission, validation and reset", () => {
  const view = render(
    <form>
      <label>
        <Checkbox defaultChecked name="agree" required /> Agree
      </label>
    </form>,
  );
  const input = view.getByLabelText("Agree") as HTMLInputElement;
  expect(new FormData(input.form!).get("agree")).toBe("on");
  fireEvent.click(input);
  expect(input.checkValidity()).toBe(false);
  input.form!.reset();
  expect(input.checked).toBe(true);
  view.unmount();
});
