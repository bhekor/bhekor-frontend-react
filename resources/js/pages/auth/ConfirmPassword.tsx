import { url } from "../../lib/routes";
import { useForm } from "@inertiajs/react";
import { Auth, Submit, Field } from "../../components/Auth";

export default function ConfirmPassword() {
  const form = useForm({ password: "" });

  return (
    <Auth title="Confirm Your Password" description="Please confirm your password before continuing.">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          form.post(url("password.confirm"), {
            onFinish: () => form.reset("password"),
          });
        }}
      >
        <Field
          name="password"
          label="Password"
          placeholder="Enter your password"
          value={form.data.password}
          change={(v) => form.setData("password", v)}
          error={form.errors.password}
          current
        />
        <Submit busy={form.processing}>Confirm Password</Submit>
      </form>
    </Auth>
  );
}
