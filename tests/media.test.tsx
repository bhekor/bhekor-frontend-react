// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { field } from "@/model";
import MediaUploader from "@/components/media/MediaUploader";

const page = { props: { cms: { media_max_upload_bytes: 3 } } };
vi.mock("@inertiajs/react", () => ({ usePage: () => page }));
vi.mock("@/composables/useCmsPermissions", () => ({
  useCmsPermissions: () => ({ canUploadMedia: field(true) }),
}));
vi.mock("@core/notifications/index", () => ({ toast: { success: vi.fn() } }));
vi.mock("@/lib/media-api", () => ({
  uploadMedia: async (file: File) => ({ original_filename: file.name }),
}));

it("shows completed and rejected uploads together", async () => {
  const uploaded = vi.fn();
  const { container } = render(<MediaUploader onUploaded={uploaded} />);
  fireEvent.change(container.querySelector('input[type="file"]')!, {
    target: { files: [new File(["test"], "large.txt"), new File(["ok"], "small.txt")] },
  });
  await screen.findByText(/Exceeds maximum size/);
  await screen.findByText("Completed");
  expect(uploaded).toHaveBeenCalledWith([{ original_filename: "small.txt" }]);
});
