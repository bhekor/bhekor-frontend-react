import "../css/app.css";
import { initializeAppearance } from "./hooks/appearance";
import { createInertiaApp, router } from "@inertiajs/react";
import { createRoot } from "react-dom/client";
import type { SharedData } from "./hooks/useAdmin";
import type { ComponentType } from "react";
import { ToastProvider } from "./notifications/ToastProvider";
import { notifyLaravelFlashFromPageProps } from "@core/notifications/integrations/laravel";
import { setAdminPath } from "../../../../packages/admin-core/src/lib/admin-url";

const pages = import.meta.glob<{ default: ComponentType }>("./pages/**/*.tsx");
let site = import.meta.env.VITE_APP_NAME || "Branble CMS";

/** Synchronize site context before components create administration links. */
function sync(props: Record<string, unknown>) {
  const cms = props.cms as SharedData["cms"] | undefined;
  if (cms?.admin_path) setAdminPath(cms.admin_path);
  if (cms?.site_name) site = cms.site_name;
  const icon = cms?.favicon_url;
  if (icon) {
    const link =
      document.querySelector<HTMLLinkElement>('link[rel="icon"]') ??
      document.createElement("link");
    link.rel = "icon";
    link.href = icon;
    document.head.append(link);
  }
  notifyLaravelFlashFromPageProps(props);
}

initializeAppearance();
router.on("navigate", (e) => sync(e.detail.page.props));
void createInertiaApp({
  title: (title) => (title ? title + " - " + site : site),
  resolve: async (name) => {
    const load = pages["./pages/" + name + ".tsx"];
    if (!load) throw new Error("Unknown Inertia page: " + name);
    return (await load()).default;
  },
  setup({ el, App, props }) {
    sync(props.initialPage.props);
    createRoot(el).render(
      <ToastProvider>
        <App {...props} />
      </ToastProvider>,
    );
  },
  progress: { color: "#4B5563" },
});
