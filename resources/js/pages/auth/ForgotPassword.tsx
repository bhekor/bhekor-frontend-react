import { url } from "../../lib/routes";
import { useForm } from "@inertiajs/react";
import { Auth, Submit, Back, Field } from "../../components/Auth";
import { useEffect } from "react";
import { toast } from "@core/notifications";
export default function ForgotPassword({ status }: { status?: string }) {
  const form = useForm({ email: "" });
  const message = status;
  useEffect(() => {
    if (message) toast.success(message, { dedupeKey: "auth-status:" + message });
  }, [message]);
  return (
    <Auth title="Forgot Password" description="Enter your email to receive a password reset link">
      {message && (
        <p role="status" className="text-center text-green-600">
          {message}
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          form.post(url("password.email"));
        }}
      >
        <Field
          name="email"
          label="Email address"
          placeholder="Enter your email address"
          value={form.data.email}
          change={(v) => form.setData("email", v)}
          error={form.errors.email}
        />
        <Submit busy={form.processing}>Send Reset Link</Submit>
      </form>
      <Back>Remember your password?</Back>
    </Auth>
  );
}
