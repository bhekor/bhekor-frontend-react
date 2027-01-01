import { screen, viewValues } from "@/model";
import type { SharedData } from "@/types";
import { Head } from "@inertiajs/react";
import { pageData } from "@/model";

import { derived } from "@/model";

const EditorLayout = screen(function EditorLayoutController(ctx) {
  const page = pageData<SharedData>();
  const faviconUrl = derived(() => page.props.cms?.favicon_url || "");
  const bindings = { page, faviconUrl };
  return ($slots) => {
    const { page, faviconUrl } = viewValues(bindings);
    return (
      <>
        <Head>{faviconUrl ? <link head-key="site-favicon" rel="icon" href={faviconUrl} /> : null}</Head>
        <div className="h-svh overflow-hidden bg-[#F3F0FA]">{$slots.children ?? <></>}</div>
      </>
    );
  };
});
export default EditorLayout;
