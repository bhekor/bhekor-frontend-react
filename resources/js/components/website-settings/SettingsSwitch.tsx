import { screen, viewValues, toggleValue, checkedValue } from "@/model";
import "./SettingsSwitch.css";

const SettingsSwitch = screen(function SettingsSwitchController(ctx) {
  const checked = ctx.model<boolean>();
  const bindings = { checked };
  return ($slots) => {
    const { checked } = viewValues(bindings);
    return (
      <>
        <input
          data-s7c96fda5a=""
          checked={checkedValue(checked, "on")}
          onChange={($event: any) => {
            bindings.checked.value = toggleValue(checked, "on", $event.target.checked);
          }}
          disabled={$slots.disabled}
          aria-label={$slots["aria-label"]}
          id={$slots.id}
          type="checkbox"
          role="switch"
        />
      </>
    );
  };
});
export default SettingsSwitch;
