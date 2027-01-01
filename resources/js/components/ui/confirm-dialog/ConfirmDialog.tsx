import { screen, viewValues } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Button } from "@/components/controls";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/controls";
import { derived } from "@/model";

const ConfirmDialog = screen(function ConfirmDialogController(ctx) {
  const props = ctx.defaults<{
    open: boolean;
    title?: string;
    description?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    variant?: "default" | "destructive";
    loading?: boolean;
  }>()({
    title: "Are you sure?",
    description: "This action cannot be undone.",
    confirmLabel: "Confirm",
    cancelLabel: "Cancel",
    variant: "default",
    loading: false,
  });
  const emit = ctx.emit;
  const confirmClass = derived(() =>
    props.variant === "destructive"
      ? "bg-red-600 text-white hover:bg-red-700"
      : "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white hover:from-[#9548f4] hover:to-[#7429e7]",
  );
  function setOpen(open: boolean) {
    emit("update:open", open);
  }
  function onCancel() {
    emit("cancel");
    setOpen(false);
  }
  function onConfirm() {
    if (props.loading) {
      return;
    }
    emit("confirm");
  }
  const bindings = { props, emit, confirmClass };
  return ($slots) => {
    const { props, emit, confirmClass } = viewValues(bindings);
    const { open, title, description, confirmLabel, cancelLabel, variant, loading } = props;
    return (
      <>
        <Dialog open={open} onUpdateOpen={setOpen}>
          <DialogContent className="rounded-[13px] border-[#e5e1ed] sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-[#171626]">{title}</DialogTitle>
              <DialogDescription className="text-slate-600">
                {$slots.children ?? <>{description}</>}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="rounded-[10px] border-[#d9d5e7]"
                disabled={loading}
                onClick={onCancel}
              >
                {cancelLabel}
              </Button>
              <Button
                type="button"
                className={cx("rounded-[10px] shadow-none", cx(confirmClass))}
                disabled={loading}
                onClick={onConfirm}
              >
                {loading ? "Working…" : confirmLabel}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    );
  };
});
export default ConfirmDialog;
