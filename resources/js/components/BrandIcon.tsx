import { screen, viewValues } from "@/model";
import type { SharedData } from "@/types";
import { pageData } from "@/model";

import { derived, field } from "@/model";

const BrandIcon = screen(function BrandIconController(ctx) {
  const page = pageData<SharedData>();
  const failedUrl = field<string>();
  const source = derived(() => {
    const icon = page.props.cms?.favicon_url;
    return icon && icon !== failedUrl.value ? icon : "/branble-icon.svg";
  });
  const bindings = { page, failedUrl, source };
  return ($slots) => {
    const { page, failedUrl, source } = viewValues(bindings);
    return (
      <>
        <img
          src={source}
          alt=""
          className={`block max-h-full max-w-full shrink-0 object-contain ${ctx.attributes.className ?? "size-8"}`}
          onError={($event: any) => {
            bindings.failedUrl.value = source;
          }}
        />
      </>
    );
  };
});
export default BrandIcon;
