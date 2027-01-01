import { usePage } from "@inertiajs/react";
import { preference, save } from "./appearance";
import { useState } from "react";
import { url } from "../lib/routes";
import {
  Activity,
  Blocks,
  FileText,
  Files,
  Image,
  LayoutGrid,
  LayoutTemplate,
  Newspaper,
  Palette,
  Puzzle,
  Settings,
  SlidersHorizontal,
  Store,
  Users,
  type LucideIcon,
} from "lucide-react";
export type SharedData = {
  [key: string]: unknown;
  name: string;
  quote: { message: string; author: string };
  errors: Record<string, string>;
  auth: {
    user: {
      id: number | string;
      name: string;
      email: string;
      avatar?: string | null;
    } | null;
    permissions: string[];
    primary_role: string;
  };
  cms: {
    site_name: string;
    site_url: string;
    admin_path: string;
    favicon_url?: string | null;
    runtime_label: string;
    version: string;
    environment: string;
    media_max_upload_bytes: number;
    writing: Record<string, unknown>;
    integration_urls: Record<string, string>;
  };
  flash: Partial<
    Record<"success" | "error" | "warning" | "info", string | null>
  >;
};
export type Entry = { label: string; href: string; icon: LucideIcon };
export function useAdmin() {
  const {
    props: { auth, cms },
    url: current,
  } = usePage<SharedData>();
  const key = "bhekor:developer-mode:" + auth.user?.id;
  const [developer, setDeveloper] = useState(() => preference(key) === "true");
  const can = (...keys: string[]) =>
    keys.some((k) => auth.permissions.includes(k));
  function group(
    label: string,
    items: [string, LucideIcon, string, boolean?, string?][],
  ) {
    return {
      label,
      entries: items
        .filter((item) => item[3] !== false)
        .map(([label, icon, name, , type]) => ({
          label,
          icon,
          href: url(name, type ? { type } : {}),
        })),
    };
  }
  const groups = [
    group("Overview", [["Dashboard", LayoutGrid, "dashboard"]]),
    group("Content", [
      ["Posts", Newspaper, "content.index", can("content.view"), "post"],
      ["Pages", FileText, "content.index", can("content.view"), "page"],
      ["Media", Image, "media.index", can("media.view")],
      [
        "Content Types",
        Files,
        "content.types.index",
        can("content.manage_types", "content.manage_fields"),
      ],
    ]),
    group("Design & Build", [
      ["Themes", Palette, "themes.index", can("themes.view")],
      [
        "Navigation",
        SlidersHorizontal,
        "navigation.index",
        can("navigation.view"),
      ],
      [
        "Page Builder",
        LayoutGrid,
        "builder.index",
        developer && can("builder.view"),
      ],
      [
        "Theme Builder",
        LayoutTemplate,
        "builder.templates.index",
        developer && can("builder.view_templates"),
      ],
      [
        "Design Systems",
        Blocks,
        "builder.design-system",
        developer && can("builder.view_design_system"),
      ],
    ]),
    group("Extend", [
      [
        "Plugins",
        Puzzle,
        can("extensions.view") ? "extensions.index" : "extensions.install",
        can("extensions.view", "extensions.install"),
      ],
      [
        "Marketplace",
        Store,
        can("marketplace.view") ? "marketplace.index" : "marketplace.manage",
        can("marketplace.view", "marketplace.manage"),
      ],
    ]),
    group("Manage", [
      [
        "Users & Roles",
        Users,
        can("identity.view_users")
          ? "users.index"
          : can("identity.view_roles")
            ? "access.roles.index"
            : "users.create",
        can("identity.view_users", "identity.view_roles", "identity.create_users"),
      ],
      ["Settings", Settings, "website-settings.index", can("settings.view")],
      ["Activity & Logs", Activity, "activity.index"],
    ]),
  ].filter((group) => group.entries.length);
  return {
    auth,
    cms,
    current,
    groups,
    developer,
    can,
    toggleDeveloper() {
      save(key, String(!developer));
      setDeveloper(!developer);
    },
  };
}
export type Admin = ReturnType<typeof useAdmin>;
