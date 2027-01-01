import { url } from "../../lib/routes";
import { useForm } from "@inertiajs/react";
import { Auth, Submit, Back, Field } from "../../components/Auth";

export default function Register() {
  const form = useForm({
    name: "",
    email: "",
    password: "",
    password_confirmation: "",
  });

  return (
    <Auth title="Create Your Account" description="Get started with your Branble CMS account">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          form.post(url("register"), {
            onFinish: () => form.reset("password", "password_confirmation"),
          });
        }}
      >
        <Field
          name="name"
          label="Full Name"
          placeholder="Enter your name"
          value={form.data.name}
          change={(v) => form.setData("name", v)}
          error={form.errors.name}
        />
        <Field
          name="email"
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
        <Submit busy={form.processing}>Create Account</Submit>
      </form>
      <Back>Already have an account?</Back>
    </Auth>
  );
}
