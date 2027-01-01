import { screen, viewValues, each } from "@/model";
import { cn as cx } from "@/lib/utils";
import Heading from "@/components/Heading";
import { Button } from "@/components/controls";
import { Separator } from "@/components/controls";
import { adminUrl } from "@/lib/admin-url";
import { type NavItem } from "@/types";
import { Link } from "@inertiajs/react";

const Layout = screen(function LayoutController(ctx) {
  const sidebarNavItems: NavItem[] = [
    {
      title: "Profile",
      href: adminUrl("/settings/profile"),
    },
    {
      title: "Password",
      href: adminUrl("/settings/password"),
    },
    {
      title: "Appearance",
      href: adminUrl("/settings/appearance"),
    },
  ];
  const currentPath = window.location.pathname;
  const bindings = { sidebarNavItems, currentPath };
  return ($slots) => {
    const { sidebarNavItems, currentPath } = viewValues(bindings);
    return (
      <>
        <div className="px-4 py-6">
          <Heading title="Settings" description="Manage your profile and account settings" />
          <div className="flex flex-col space-y-8 md:space-y-0 lg:flex-row lg:space-x-12 lg:space-y-0">
            <aside className="w-full max-w-xl lg:w-48">
              <nav className="flex flex-col space-x-0 space-y-1">
                {each(sidebarNavItems, (item, __index) => (
                  <Button
                    key={item.href}
                    variant="ghost"
                    className={cx(["w-full justify-start", { "bg-muted": currentPath === item.href }])}
                    asChild
                  >
                    <Link href={item.href}>{item.title}</Link>
                  </Button>
                ))}
              </nav>
            </aside>
            <Separator className="my-6 md:hidden" />
            <div className="flex-1 md:max-w-2xl">
              <section className="max-w-xl space-y-12">{$slots.children ?? <></>}</section>
            </div>
          </div>
        </div>
      </>
    );
  };
});
export default Layout;
