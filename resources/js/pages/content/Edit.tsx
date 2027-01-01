import { screen, viewValues } from "@/model";
import PostEditor from "@/components/content/PostEditor";
import PostWorkspace from "@/components/content/PostWorkspace";
import { pageData } from "@/model";

import { derived } from "@/model";

const Edit = screen(function EditController(ctx) {
  const inputProps = ctx.inputs<{ contentId: string }>();
  const page = pageData();
  const editorMode = derived(() => new URLSearchParams(page.url.split("?")[1] ?? "").get("editor") === "1");
  const bindings = { page, editorMode };
  return ($slots) => {
    const { page, editorMode } = viewValues(bindings);
    const { contentId } = inputProps;
    return (
      <>
        {editorMode ? (
          <PostEditor mode="edit" variant="fullscreen" contentId={contentId} />
        ) : (
          <PostWorkspace mode="edit" contentId={contentId} />
        )}
      </>
    );
  };
});
export default Edit;
