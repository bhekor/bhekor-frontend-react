import { screen, viewValues } from "@/model";
import PostEditor from "@/components/content/PostEditor";
import PostWorkspace from "@/components/content/PostWorkspace";
import { pageData } from "@/model";

import { derived } from "@/model";

const Create = screen(function CreateController(ctx) {
  const inputProps = ctx.inputs<{ initialType?: string | null }>();
  const page = pageData();
  const editorMode = derived(() => new URLSearchParams(page.url.split("?")[1] ?? "").get("editor") === "1");
  const bindings = { page, editorMode };
  return ($slots) => {
    const { page, editorMode } = viewValues(bindings);
    const { initialType } = inputProps;
    return (
      <>
        {editorMode ? (
          <PostEditor mode="create" variant="fullscreen" initialType={initialType} />
        ) : (
          <PostWorkspace mode="create" initialType={initialType} />
        )}
      </>
    );
  };
});
export default Create;
