import type { SharedData } from "@/types";
import { pageData } from "@/model";

import { localField } from "@/model";

import { field } from "@/model";

export function useDeveloperMode() {
  const userId = pageData<SharedData>().props.auth.user?.id;
  if (userId == null) return field(false);
  return localField(`bhekor:developer-mode:${userId}`, false, { writeDefaults: false });
}
