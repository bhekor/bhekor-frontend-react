import { screen, viewValues } from "@/model";
import SettingsGroupForm from "@/components/website-settings/SettingsGroupForm";
import AppLayout from "@/layouts/Administration";
import { Head } from "@inertiajs/react";

const Branding = screen(function BrandingController(ctx) {
  const bindings = {};
  return ($slots) => {
    return (
      <>
        <Head title="Branding settings" />
        <AppLayout>
          <div className="flex h-full flex-1 flex-col gap-4 rounded-xl p-4">
            <div>
              <h1 className="text-xl font-semibold">Branding</h1>
              <p className="text-sm text-muted-foreground">Logo and favicon from the Media Library.</p>
            </div>
            <SettingsGroupForm group="branding" />
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Branding;
