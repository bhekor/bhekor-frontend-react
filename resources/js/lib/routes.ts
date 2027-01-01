import { route } from "ziggy-js";
export function url(
  name: string,
  params: Record<string, string | number> = {},
) {
  return route(name, params, false);
}
