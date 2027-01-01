import { screen, viewValues } from "@/model";
import { Button } from "@/components/controls";
import { RotateCcw, Save } from "lucide-react";
import "./SettingsActions.css";

const SettingsActions = screen(function SettingsActionsController(ctx) {
  const inputProps = ctx.inputs<{
    disabled?: boolean;
    resetDisabled?: boolean;
    unchanged?: boolean;
    saving?: boolean;
  }>();
  const bindings = {};
  return ($slots) => {
    const { disabled, resetDisabled, unchanged, saving } = inputProps;
    return (
      <>
        <footer data-s83a12c35a="" className="bg-white px-5 py-3 md:px-7">
          <div data-s83a12c35a="" className="mx-auto flex max-w-[1700px] flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              disabled={disabled || resetDisabled}
              className="secondary"
              onClick={($event: any) => {
                ctx.emit("reset");
              }}
            >
              <RotateCcw />
              Reset to Defaults
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={disabled || unchanged}
              className="secondary sm:ml-auto"
              onClick={($event: any) => {
                ctx.emit("discard");
              }}
            >
              Discard Changes
            </Button>
            <Button type="submit" disabled={disabled || unchanged} className="border-0 px-6">
              <Save />
              {saving ? "Saving…" : "Save Changes"}
            </Button>
          </div>
        </footer>
      </>
    );
  };
});
export default SettingsActions;
