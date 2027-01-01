import { screen, viewValues, each, Dynamic } from "@/model";
import InputError from "@/components/InputError";
import { Badge } from "@/components/controls";
import { Button } from "@/components/controls";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { Textarea } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import { createThemeTemplate } from "@/lib/theme-builder-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BreadcrumbItem } from "@/types";
import { TEMPLATE_KINDS, type TemplateKind } from "@/types/theme-builder";
import { Link, router } from "@inertiajs/react";

import {
  Archive,
  Check,
  FileQuestion,
  FileText,
  Home,
  PanelBottom,
  PanelTop,
  Plus,
  Search,
  Tags,
  UserRound,
} from "lucide-react";
import { derived, field } from "@/model";
import TemplateWorkspace from "./TemplateWorkspace";

const Create = screen(function CreateController(ctx) {
  const types = {
    header: {
      icon: PanelTop,
      hint: "Place your logo, navigation and other shared elements at the top of the site.",
    },
    footer: { icon: PanelBottom, hint: "Show shared links and contact information at the bottom of the site." },
    homepage: { icon: Home, hint: "Design the first page visitors see when they open your site." },
    single: { icon: FileText, hint: "Design the layout for an individual post, page or custom content item." },
    archive: { icon: Archive, hint: "Arrange a collection of posts or other content in a list or grid." },
    category: { icon: Tags, hint: "Display posts that belong to the same category." },
    author: { icon: UserRound, hint: "Introduce an author and display their published work." },
    search: { icon: Search, hint: "Choose how to display the results of a site search." },
    "404": { icon: FileQuestion, hint: "Help visitors find their way back when a page cannot be found." },
  } satisfies Record<TemplateKind, { icon: typeof FileText; hint: string }>;
  const { canCreateTemplates } = useCmsPermissions();
  const breadcrumbs: BreadcrumbItem[] = [
    { title: "Dashboard", href: adminUrl("/dashboard") },
    { title: "Theme templates", href: adminUrl("/builder/templates") },
    { title: "Create", href: adminUrl("/builder/templates/create") },
  ];
  const title = field("");
  const description = field("");
  const templateKind = field<TemplateKind>("single");
  const selectedKind = derived(() => TEMPLATE_KINDS.find((item) => item.value === templateKind.value)?.label);
  const saving = field(false);
  const error = field<string | null>(null);
  const fieldErrors = field<Record<string, string>>({});
  async function submit() {
    if (saving.value || !canCreateTemplates.value || !title.value.trim()) {
      return;
    }
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    try {
      const created = await createThemeTemplate({
        title: title.value,
        description: description.value || null,
        template_kind: templateKind.value,
      });
      toast.success("Template created.");
      router.visit(adminUrl(`/builder/templates/${created.id}`));
    } catch (err) {
      if (err instanceof ApiClientError) {
        fieldErrors.value = apiFieldErrorsToMap(err);
        error.value = err.message;
      } else {
        error.value = "Unable to create template.";
      }
      notifyApiError(err, { fallback: "Unable to create template.", dedupeKey: "template-create" });
    } finally {
      saving.value = false;
    }
  }
  const bindings = {
    types,
    canCreateTemplates,
    breadcrumbs,
    title,
    description,
    templateKind,
    selectedKind,
    saving,
    error,
    fieldErrors,
  };
  return ($slots) => {
    const {
      types,
      canCreateTemplates,
      breadcrumbs,
      title,
      description,
      templateKind,
      selectedKind,
      saving,
      error,
      fieldErrors,
    } = viewValues(bindings);
    return (
      <>
        <TemplateWorkspace
          creating
          title="Create Theme Template"
          subtitle="Choose a type and name your template. You can design it in the visual editor after creation."
          breadcrumbs={breadcrumbs}
        >
          {!canCreateTemplates ? (
            <div
              role="alert"
              className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900"
            >
              {" You do not have permission to create theme templates. "}
            </div>
          ) : (
            <form
              className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,22rem),1fr))] gap-4"
              onSubmit={($event: any) => {
                $event.preventDefault();
                (submit as Function)($event);
              }}
            >
              <Card className="template-card">
                <CardHeader className="p-0 pb-3">
                  <CardTitle id="kind-label" className="text-[19px] font-bold leading-6">
                    Template type
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div
                    role="radiogroup"
                    aria-labelledby="kind-label"
                    aria-describedby="kind-hint"
                    className="grid grid-cols-3 gap-2"
                  >
                    {each(TEMPLATE_KINDS, (item, __index) => (
                      <label key={item.value} className="relative min-w-0 cursor-pointer">
                        <input
                          checked={templateKind === item.value}
                          onChange={($event: any) => {
                            bindings.templateKind.value = item.value;
                          }}
                          type="radio"
                          name="template-kind"
                          className="peer sr-only"
                          value={item.value}
                        />
                        <span className="flex min-h-[68px] flex-col items-center justify-center gap-1 rounded-[10px] border border-transparent bg-[#fbfaff] p-1.5 text-center text-[11px] font-semibold leading-tight text-slate-800 hover:bg-[#f7f2ff] peer-checked:border-violet-500 peer-checked:bg-violet-50 peer-checked:text-violet-800 peer-focus-visible:ring-2 peer-focus-visible:ring-violet-400 peer-focus-visible:ring-offset-2 sm:text-xs">
                          <span className="grid size-8 place-items-center rounded-[9px] bg-[#f0e8ff] text-violet-700">
                            <Dynamic as={types[item.value].icon} className="size-[18px]" />
                          </span>{" "}
                          {item.label}{" "}
                          {templateKind === item.value ? (
                            <Check className="absolute right-1.5 top-1.5 size-3.5 text-violet-700" />
                          ) : null}
                        </span>
                      </label>
                    ))}
                  </div>
                  <InputError message={fieldErrors.template_kind} />
                </CardContent>
                <CardFooter className="p-0 pt-3">
                  <p id="kind-hint" className="text-[13px] leading-5 text-slate-600" aria-live="polite">
                    {types[templateKind].hint}
                  </p>
                </CardFooter>
              </Card>
              <Card className="template-card">
                <CardHeader className="flex-row items-center justify-between gap-2 p-0 pb-3">
                  <CardTitle className="text-[19px] font-bold leading-6">Template details</CardTitle>
                  <Badge>{selectedKind}</Badge>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-3 p-0">
                  <div className="space-y-1.5">
                    <Label htmlFor="tpl-title">Title</Label>
                    <Input
                      id="tpl-title"
                      modelValue={title}
                      onUpdateModelValue={($value: any) => {
                        bindings.title.value = $value;
                      }}
                      required
                      maxLength={255}
                      placeholder="Enter a template title"
                    />
                    <InputError message={fieldErrors.title} />
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5">
                    <Label htmlFor="tpl-description">
                      {"Description "}
                      <span className="font-normal text-slate-500">(optional)</span>
                    </Label>
                    <Textarea
                      id="tpl-description"
                      modelValue={description}
                      onUpdateModelValue={($value: any) => {
                        bindings.description.value = $value;
                      }}
                      className="flex-1"
                      rows={3}
                      placeholder="Describe when to use this template"
                    />
                    <InputError message={fieldErrors.description} />
                  </div>
                  {error ? (
                    <p role="alert" className="text-sm text-destructive">
                      {error}
                    </p>
                  ) : null}
                </CardContent>
                <CardFooter className="flex-wrap justify-end gap-2 p-0 pt-4">
                  <Button variant="outline" className="h-[42px] rounded-[10px]" asChild>
                    <Link href={adminUrl("/builder/templates")}>Cancel</Link>
                  </Button>
                  <Button type="submit" className="h-[42px] px-4" disabled={saving || !title.trim()}>
                    <Plus className="size-4" />
                    {saving ? "Creating…" : "Create template"}
                  </Button>
                </CardFooter>
              </Card>
            </form>
          )}
        </TemplateWorkspace>
      </>
    );
  };
});
export default Create;
