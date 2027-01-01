import { router } from "@inertiajs/react";

import { cleanupEffect, mount, type Ref, observe } from "@/model";

/**
 * Warn before leaving the page when a form has unsaved changes.
 */
export function useUnsavedChanges(isDirty: Ref<boolean>) {
  const onBeforeUnload = (event: BeforeUnloadEvent) => {
    if (!isDirty.value) {
      return;
    }
    event.preventDefault();
    event.returnValue = "";
  };

  let removeInertiaListener: (() => void) | undefined;
  mount(() => {
    removeInertiaListener = router.on("before", (event) => {
      if (!isDirty.value) {
        return;
      }

      if (!window.confirm("You have unsaved changes. Leave this page?")) {
        event.preventDefault();
      }
    });
    window.addEventListener("beforeunload", onBeforeUnload);
  });

  cleanupEffect(() => {
    window.removeEventListener("beforeunload", onBeforeUnload);
    removeInertiaListener?.();
  });

  observe(isDirty, (dirty) => {
    if (!dirty) {
      // no-op; kept for future toast hooks
    }
  });
}
