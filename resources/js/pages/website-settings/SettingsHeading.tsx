import { screen, viewValues } from "@/model";
import { adminUrl } from "@/lib/admin-url";
import { Link } from "@inertiajs/react";

import { ChevronRight, Settings } from "lucide-react";

const SettingsHeading = screen(function SettingsHeadingController(ctx) {
  const inputProps = ctx.inputs<{ title: string; description: string }>();
  const bindings = {};
  return ($slots) => {
    const { title, description } = inputProps;
    return (
      <>
        <div className="mb-5 flex items-center gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700">
            <Settings className="size-[22px]" />
          </span>
          <div>
            <h1 className="flex flex-wrap items-center gap-2 text-[22px] font-extrabold leading-tight tracking-[-0.03em] text-[#101126]">
              <Link href={adminUrl("/website-settings")} className="hover:text-violet-700">
                Settings
              </Link>
              <ChevronRight className="size-4 text-[#16152b]" />
              {title}
            </h1>
            <p className="mt-1 text-[15px] text-[#25243e]">{description}</p>
          </div>
        </div>
      </>
    );
  };
});
export default SettingsHeading;
