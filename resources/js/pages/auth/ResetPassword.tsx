import { url } from "../../lib/routes";
import { useForm } from "@inertiajs/react";
import { Auth, Submit, Field } from "../../components/Auth";

export default function ResetPassword({ token, email }: { token: string; email: string }) {
  const form = useForm({
    token,
    email,
    password: "",
    password_confirmation: "",
  });

  return (
    <Auth title="Reset Password" description="Choose a new password for your account.">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          form.post(url("password.store"), {
            onFinish: () => form.reset("password", "password_confirmation"),
          });
        }}
      >
        <Field
          name="email"
          readOnly
          label="Email address"
          placeholder="Enter your email address"
          value={form.data.email}
          change={(v) => form.setData("email", v)}
          error={form.errors.email}
        />
        <Field
          name="password"
          label="Password"
          placeholder="Create a password"
          value={form.data.password}
          change={(v) => form.setData("password", v)}
          error={form.errors.password}
        />
        <Field
          name="password_confirmation"
          label="Confirm Password"
          placeholder="Confirm your password"
          value={form.data.password_confirmation}
          change={(v) => form.setData("password_confirmation", v)}
          error={form.errors.password_confirmation}
        />
        <Submit busy={form.processing}>Reset Password</Submit>
      </form>
    </Auth>
  );
}
