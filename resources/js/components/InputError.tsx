import { screen, viewValues } from "@/model";

const InputError = screen(function InputErrorController(ctx) {
  const inputProps = ctx.inputs<{
    message?: string;
  }>();
  const bindings = {};
  return ($slots) => {
    const { message } = inputProps;
    return (
      <>
        <div style={{ display: message ? undefined : "none" }}>
          <p className="text-sm text-red-600 dark:text-red-500">{message}</p>
        </div>
      </>
    );
  };
});
export default InputError;
