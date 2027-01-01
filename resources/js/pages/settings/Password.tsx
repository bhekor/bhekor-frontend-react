import { screen, viewValues, scopeRef } from "@/model";
import { route } from "ziggy-js";
import InputError from "@/components/InputError";
import AppLayout from "@/layouts/Administration";
import SettingsLayout from "@/layouts/settings/Layout";
import { adminUrl } from "@/lib/admin-url";
import { TransitionRoot } from "@/components/controls";
import { Head } from "@inertiajs/react";
import { requestForm } from "@/model";

import { field } from "@/model";
import HeadingSmall from "@/components/HeadingSmall";
import { Button } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { type BreadcrumbItem } from "@/types";

const Password = screen(function PasswordController(ctx) {
  interface Props {
    className?: string;
  }
  const inputProps = ctx.inputs<Props>();
  const breadcrumbItems: BreadcrumbItem[] = [
    {
      title: "Password settings",
      href: adminUrl("/settings/password"),
    },
  ];
  const passwordInput = field<HTMLInputElement>();
  const currentPasswordInput = field<HTMLInputElement>();
  const form = requestForm({
    current_password: "",
    password: "",
    password_confirmation: "",
  });
  const updatePassword = () => {
    form.put(route("password.update"), {
      preserveScroll: true,
      onSuccess: () => form.reset(),
      onError: (errors: any) => {
        if (errors.password) {
          form.reset("password", "password_confirmation");
          if (passwordInput.value instanceof HTMLInputElement) {
            passwordInput.value.focus();
          }
        }

        if (errors.current_password) {
          form.reset("current_password");
          if (currentPasswordInput.value instanceof HTMLInputElement) {
            currentPasswordInput.value.focus();
          }
        }
      },
    });
  };
  const bindings = { breadcrumbItems, passwordInput, currentPasswordInput, form, updatePassword };
  return ($slots) => {
    const { breadcrumbItems, passwordInput, currentPasswordInput, form, updatePassword } = viewValues(bindings);
    const { className } = inputProps;
    return (
      <>
        <AppLayout breadcrumbs={breadcrumbItems}>
          <Head title="Profile settings" />
          <SettingsLayout>
            <div className="space-y-6">
              <HeadingSmall
                title="Update password"
                description="Ensure your account is using a long, random password to stay secure"
              />
              <form
                onSubmit={($event: any) => {
                  $event.preventDefault();
                  (updatePassword as Function)($event);
                }}
                className="space-y-6"
              >
                <div className="grid gap-2">
                  <Label htmlFor="current_password">Current Password</Label>
                  <Input
                    id="current_password"
                    ref={scopeRef(bindings.currentPasswordInput)}
                    modelValue={form.current_password}
                    onUpdateModelValue={($value: any) => {
                      form.current_password = $value;
                    }}
                    type="password"
                    className="mt-1 block w-full"
                    autoComplete="current-password"
                    placeholder="Current password"
                  />
                  <InputError message={form.errors.current_password} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="password">New password</Label>
                  <Input
                    id="password"
                    ref={scopeRef(bindings.passwordInput)}
                    modelValue={form.password}
                    onUpdateModelValue={($value: any) => {
                      form.password = $value;
                    }}
                    type="password"
                    className="mt-1 block w-full"
                    autoComplete="new-password"
                    placeholder="New password"
                  />
                  <InputError message={form.errors.password} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="password_confirmation">Confirm password</Label>
                  <Input
                    id="password_confirmation"
                    modelValue={form.password_confirmation}
                    onUpdateModelValue={($value: any) => {
                      form.password_confirmation = $value;
                    }}
                    type="password"
                    className="mt-1 block w-full"
                    autoComplete="new-password"
                    placeholder="Confirm password"
                  />
                  <InputError message={form.errors.password_confirmation} />
                </div>
                <div className="flex items-center gap-4">
                  <Button disabled={form.processing}>Save password</Button>
                  <TransitionRoot
                    show={form.recentlySuccessful}
                    enter="transition ease-in-out"
                    enterFrom="opacity-0"
                    leave="transition ease-in-out"
                    leaveTo="opacity-0"
                  >
                    <p className="text-sm text-neutral-600">Saved</p>
                  </TransitionRoot>
                </div>
              </form>
            </div>
          </SettingsLayout>
        </AppLayout>
      </>
    );
  };
});
export default Password;
