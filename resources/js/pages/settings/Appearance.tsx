import { screen, viewValues } from "@/model";
import { adminUrl } from "@/lib/admin-url";
import { Head } from "@inertiajs/react";

import AppearanceTabs from "@/components/AppearanceTabs";
import HeadingSmall from "@/components/HeadingSmall";
import { type BreadcrumbItem } from "@/types";
import AppLayout from "@/layouts/Administration";
import SettingsLayout from "@/layouts/settings/Layout";

const Appearance = screen(function AppearanceController(ctx) {
  const breadcrumbItems: BreadcrumbItem[] = [
    {
      title: "Appearance settings",
      href: adminUrl("/settings/appearance"),
    },
  ];
  const bindings = { breadcrumbItems };
  return ($slots) => {
    const { breadcrumbItems } = viewValues(bindings);
    return (
      <>
        <AppLayout breadcrumbs={breadcrumbItems}>
          <Head title="Appearance settings" />
          <SettingsLayout>
            <div className="space-y-6">
              <HeadingSmall title="Appearance settings" description="Update your account's appearance settings" />
              <AppearanceTabs />
            </div>
          </SettingsLayout>
        </AppLayout>
      </>
    );
  };
});
export default Appearance;
