import { screen, viewValues, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Fragment } from "react";
import SettingsSkeleton from "@/components/website-settings/SettingsSkeleton";
import { adminUrl } from "@/lib/admin-url";
import { Link } from "@inertiajs/react";

import { derived, field } from "@/model";
import { categories } from "./categories";
import "./SettingsNav.css";

const SettingsNav = screen(function SettingsNavController(ctx) {
  const props = ctx.inputs<{ active: string; loading?: boolean }>();
  const pending = field<string>();
  const layout = derived(() => {
    switch (pending.value ?? props.active) {
      case "General":
        return "general";
      case "Reading":
        return "reading";
      case "SEO":
        return "seo";
      default:
        return undefined;
    }
  });
  const bindings = { props, pending, layout };
  return ($slots) => {
    const { props, pending, layout } = viewValues(bindings);
    const { active, loading } = props;
    return (
      <>
        <nav
          {...ctx.attributes}
          className="settings-surface grid content-start gap-1.5 rounded-[14px] bg-white p-2.5"
        >
          {each(categories, (category, __index) => (
            <Fragment key={category.name}>
              <Link
                aria-current={category.name === active ? "page" : undefined}
                href={adminUrl(category.href)}
                onStart={($event: any) => {
                  bindings.pending.value = category.name;
                }}
                onFinish={($event: any) => {
                  bindings.pending.value === category.name && (bindings.pending.value = undefined);
                }}
                className={cx(
                  "flex h-[43px] items-center gap-3 rounded-[9px] px-3 text-[14px] font-semibold transition-colors",
                  cx(
                    category.name === active
                      ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] !text-white hover:from-[#8b35f2] hover:to-[#641ddb]"
                      : "text-[#18172c] hover:bg-[#f6f1ff]",
                  ),
                )}
              >
                <Dynamic as={category.icon} className="size-[21px] shrink-0" />
                {category.name}
              </Link>
            </Fragment>
          ))}
        </nav>
        {loading || pending ? <SettingsSkeleton layout={layout} className="tab-placeholder" /> : null}
      </>
    );
  };
});
export default SettingsNav;
