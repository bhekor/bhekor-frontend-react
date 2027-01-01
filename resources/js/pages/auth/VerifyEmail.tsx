import { url } from "../../lib/routes";
import { useForm, Link } from "@inertiajs/react";
import { Auth, Submit } from "../../components/Auth";
import { useEffect } from "react";
import { toast } from "@core/notifications";
export default function VerifyEmail({ status }: { status?: string }) {
  const form = useForm({});
  const message = status === "verification-link-sent" ? "A new verification link has been sent." : "";
  useEffect(() => {
    if (message) toast.success(message, { dedupeKey: "auth-status:" + message });
  }, [message]);
  return (
    <Auth title="Verify Your Email" description="Confirm your email address to continue.">
      {message && (
        <p role="status" className="text-center text-green-600">
          {message}
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          form.post(url("verification.send"));
        }}
      >
        <Submit busy={form.processing}>Resend verification email</Submit>
      </form>
      <Link href={url("logout")} method="post" as="button" className="auth-text-link mt-6">
        Log out
      </Link>
    </Auth>
  );
}
