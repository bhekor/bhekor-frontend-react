import { screen, viewValues, scopeRef } from "@/model";
import { route } from "ziggy-js";
import { requestForm } from "@/model";

import { field } from "@/model";
import HeadingSmall from "@/components/HeadingSmall";
import InputError from "@/components/InputError";
import { Button } from "@/components/controls";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";

const DeleteUser = screen(function DeleteUserController(ctx) {
  const passwordInput = field<HTMLInputElement | null>(null);
  const form = requestForm({
    password: "",
  });
  const deleteUser = (e: Event) => {
    e.preventDefault();

    form.delete(route("profile.destroy"), {
      preserveScroll: true,
      onSuccess: () => closeModal(),
      onError: () => passwordInput.value?.focus(),
      onFinish: () => form.reset(),
    });
  };
  const closeModal = () => {
    form.clearErrors();
    form.reset();
  };
  const bindings = { passwordInput, form, deleteUser, closeModal };
  return ($slots) => {
    const { passwordInput, form, deleteUser, closeModal } = viewValues(bindings);
    return (
      <>
        <div className="space-y-6">
          <HeadingSmall title="Delete account" description="Delete your account and all of its resources" />
          <div className="space-y-4 rounded-lg border border-red-100 bg-red-50 p-4 dark:border-red-200/10 dark:bg-red-700/10">
            <div className="relative space-y-0.5 text-red-600 dark:text-red-100">
              <p className="font-medium">Warning</p>
              <p className="text-sm">Please proceed with caution, this cannot be undone.</p>
            </div>
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="destructive">Delete account</Button>
              </DialogTrigger>
              <DialogContent>
                <form className="space-y-6" onSubmit={(event: any) => deleteUser(event.nativeEvent)}>
                  <DialogHeader className="space-y-3">
                    <DialogTitle>Are you sure you want to delete your account?</DialogTitle>
                    <DialogDescription>
                      {
                        " Once your account is deleted, all of its resources and data will also be permanently deleted. Please enter your password to confirm you would like to permanently delete your account. "
                      }
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-2">
                    <Label htmlFor="password" className="sr-only">
                      Password
                    </Label>
                    <Input
                      id="password"
                      type="password"
                      name="password"
                      ref={scopeRef(bindings.passwordInput)}
                      modelValue={form.password}
                      onUpdateModelValue={($value: any) => {
                        form.password = $value;
                      }}
                      placeholder="Password"
                    />
                    <InputError message={form.errors.password} />
                  </div>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="secondary" onClick={closeModal}>
                        {" Cancel "}
                      </Button>
                    </DialogClose>
                    <Button variant="destructive" disabled={form.processing}>
                      <button type="submit">Delete account</button>
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </>
    );
  };
});
export default DeleteUser;
