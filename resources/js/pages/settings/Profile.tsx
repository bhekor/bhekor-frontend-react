import { screen, viewValues } from "@/model";
import { route } from "ziggy-js";
import { adminUrl } from "@/lib/admin-url";
import { TransitionRoot } from "@/components/controls";
import { Head, Link } from "@inertiajs/react";
import { requestForm, pageData } from "@/model";

import DeleteUser from "@/components/DeleteUser";
import HeadingSmall from "@/components/HeadingSmall";
import InputError from "@/components/InputError";
import { Button } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import AppLayout from "@/layouts/Administration";
import SettingsLayout from "@/layouts/settings/Layout";
import { type BreadcrumbItem, type SharedData } from "@/types";

const Profile = screen(function ProfileController(ctx) {
  interface Props {
    mustVerifyEmail: boolean;
    status?: string;
    className?: string;
  }
  const inputProps = ctx.inputs<Props>();
  const breadcrumbs: BreadcrumbItem[] = [
    {
      title: "Profile settings",
      href: adminUrl("/settings/profile"),
    },
  ];
  const page = pageData<SharedData>();
  const user = page.props.auth.user;
  if (!user) {
    throw new Error("Profile settings require an authenticated user.");
  }
  const form = requestForm({
    name: user.name,
    email: user.email,
  });
  const submit = () => {
    form.patch(route("profile.update"), {
      preserveScroll: true,
    });
  };
  const bindings = { breadcrumbs, page, user, form, submit };
  return ($slots) => {
    const { breadcrumbs, page, user, form, submit } = viewValues(bindings);
    const { mustVerifyEmail, status, className } = inputProps;
    return (
      <>
        <AppLayout breadcrumbs={breadcrumbs}>
          <Head title="Profile settings" />
          <SettingsLayout>
            <div className="flex flex-col space-y-6">
              <HeadingSmall title="Profile information" description="Update your name and email address" />
              <form
                onSubmit={($event: any) => {
                  $event.preventDefault();
                  (submit as Function)($event);
                }}
                className="space-y-6"
              >
                <div className="grid gap-2">
                  <Label htmlFor="name">Name</Label>
                  <Input
                    id="name"
                    className="mt-1 block w-full"
                    modelValue={form.name}
                    onUpdateModelValue={($value: any) => {
                      form.name = $value;
                    }}
                    required
                    autoComplete="name"
                    placeholder="Full name"
                  />
                  <InputError className="mt-2" message={form.errors.name} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="email">Email address</Label>
                  <Input
                    id="email"
                    type="email"
                    className="mt-1 block w-full"
                    modelValue={form.email}
                    onUpdateModelValue={($value: any) => {
                      form.email = $value;
                    }}
                    required
                    autoComplete="username"
                    placeholder="Email address"
                  />
                  <InputError className="mt-2" message={form.errors.email} />
                </div>
                {mustVerifyEmail && !user.email_verified_at ? (
                  <div>
                    <p className="mt-2 text-sm text-neutral-800">
                      {" Your email address is unverified. "}
                      <Link
                        href={route("verification.send")}
                        method="post"
                        as="button"
                        className="focus:outline-hidden rounded-md text-sm text-neutral-600 underline hover:text-neutral-900 focus:ring-2 focus:ring-offset-2"
                      >
                        {" Click here to re-send the verification email. "}
                      </Link>
                    </p>
                    {status === "verification-link-sent" ? (
                      <div className="mt-2 text-sm font-medium text-green-600">
                        {" A new verification link has been sent to your email address. "}
                      </div>
                    ) : null}
                  </div>
                ) : null}
                <div className="flex items-center gap-4">
                  <Button disabled={form.processing}>Save</Button>
                  <TransitionRoot
                    show={form.recentlySuccessful}
                    enter="transition ease-in-out"
                    enterFrom="opacity-0"
                    leave="transition ease-in-out"
                    leaveTo="opacity-0"
                  >
                    <p className="text-sm text-neutral-600">Saved.</p>
                  </TransitionRoot>
                </div>
              </form>
            </div>
            <DeleteUser />
          </SettingsLayout>
        </AppLayout>
      </>
    );
  };
});
export default Profile;
