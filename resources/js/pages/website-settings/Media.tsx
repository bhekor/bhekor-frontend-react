import { screen, viewValues, each, cssStyle } from "@/model";
import { Input } from "@/components/controls";
import SettingsActions from "@/components/website-settings/SettingsActions";
import SettingsSelect from "@/components/website-settings/SettingsSelect";
import SettingsSwitch from "@/components/website-settings/SettingsSwitch";
import AppLayout from "@/layouts/Administration";
import { usePreferences } from "./usePreferences";
import { Head } from "@inertiajs/react";

import { Cloud, CloudUpload, Crop, Image as ImageIcon, Info, Layers } from "lucide-react";
import SettingsHeading from "./SettingsHeading";
import SettingsNav from "./SettingsNav";
import "./Media.css";

const Media = screen(function MediaController(ctx) {
  function defaults() {
    return {
      directory: "uploads",
      organization: "Year and month (/uploads/2026/01/)",
      subsizes: true,
      metadata: true,
      replace: false,
      jpeg: 82,
      webp: 80,
      generate: true,
      modern: true,
      resize: false,
      dimension: 2560,
      sizes: [
        { name: "Thumbnail", width: 150, height: 150, crop: true },
        { name: "Medium", width: 300, height: 300, crop: true },
        { name: "Large", width: 1024, height: 1024, crop: true },
        { name: "Full", width: "", height: "", crop: false },
      ],
      driver: "Local (Server)",
      limit: 10,
      types: "jpg, jpeg, png, gif, webp, svg, mp4, webm, pdf",
    };
  }
  const { form, loading, saving, disabled, save, discard, reset, error, load, ready } = usePreferences(
    "media",
    defaults(),
  );
  const bindings = { form, loading, saving, disabled, save, discard, reset, error, load, ready };
  return ($slots) => {
    const { form, loading, saving, disabled, save, discard, reset, error, load, ready } = viewValues(bindings);
    return (
      <>
        <Head title="Media" />
        <AppLayout>
          <form
            data-saebdc7e9e=""
            onSubmit={($event: any) => {
              $event.preventDefault();
              (save as Function)($event);
            }}
            className="settings-editor text-[#171626]"
          >
            {error ? (
              <div data-saebdc7e9e="" role="alert" className="p-3 text-red-700">
                {error}{" "}
                {!ready ? (
                  <button data-saebdc7e9e="" type="button" onClick={load}>
                    Retry
                  </button>
                ) : null}
              </div>
            ) : null}
            {saving ? (
              <div data-saebdc7e9e="" role="status">
                Saving…
              </div>
            ) : null}
            <main data-saebdc7e9e="" scroll-region="" className="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
              <SettingsHeading
                title="Media"
                description="Manage how media files are uploaded, stored, and displayed on your site."
              />
              <div data-saebdc7e9e="" className="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)]">
                <SettingsNav
                  loading={loading}
                  className="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3"
                  active="Media"
                />
                <fieldset data-saebdc7e9e="" style={cssStyle("display: contents")} disabled={disabled}>
                  <div data-saebdc7e9e="" className="grid min-w-0 gap-2">
                    <div data-saebdc7e9e="" className="grid gap-3.5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.06fr)]">
                      <section data-saebdc7e9e="">
                        <article data-saebdc7e9e="">
                          <header data-saebdc7e9e="">
                            <span data-saebdc7e9e="">
                              <ImageIcon />
                            </span>
                            <div data-saebdc7e9e="">
                              <h2 data-saebdc7e9e="">Media Settings</h2>
                              <p data-saebdc7e9e="">Configure default media upload and organization options.</p>
                            </div>
                          </header>
                          <div data-saebdc7e9e="" className="fields">
                            <label data-saebdc7e9e="" className="field">
                              Default upload directory
                              <Input
                                modelValue={form.directory}
                                onUpdateModelValue={($value: any) => {
                                  form.directory = $value;
                                }}
                              />
                            </label>
                            <label data-saebdc7e9e="" className="field">
                              Organize uploads by
                              <SettingsSelect
                                modelValue={form.organization}
                                onUpdateModelValue={($value: any) => {
                                  form.organization = $value;
                                }}
                                label="Organize uploads by"
                                options={[
                                  "Year and month (/uploads/2026/01/)",
                                  "Year (/uploads/2026/)",
                                  "Single directory (/uploads/)",
                                ]}
                              />
                            </label>
                            <div data-saebdc7e9e="" className="grid gap-2.5 pt-2">
                              <label data-saebdc7e9e="" className="switch">
                                <SettingsSwitch
                                  modelValue={form.subsizes}
                                  onUpdateModelValue={($value: any) => {
                                    form.subsizes = $value;
                                  }}
                                />
                                Create image sub-sizes automatically
                              </label>
                              <label data-saebdc7e9e="" className="switch">
                                <SettingsSwitch
                                  modelValue={form.metadata}
                                  onUpdateModelValue={($value: any) => {
                                    form.metadata = $value;
                                  }}
                                />
                                Generate image metadata (EXIF, IPTC, etc.)
                              </label>
                              <label data-saebdc7e9e="" className="switch">
                                <SettingsSwitch
                                  modelValue={form.replace}
                                  onUpdateModelValue={($value: any) => {
                                    form.replace = $value;
                                  }}
                                />
                                Allow users to replace media files
                              </label>
                            </div>
                          </div>
                        </article>
                        <article data-saebdc7e9e="" className="grow">
                          <header data-saebdc7e9e="">
                            <span data-saebdc7e9e="">
                              <Crop />
                            </span>
                            <div data-saebdc7e9e="">
                              <h2 data-saebdc7e9e="">Image Processing</h2>
                              <p data-saebdc7e9e="">Control how your images are resized and optimized.</p>
                            </div>
                          </header>
                          <div data-saebdc7e9e="" className="fields">
                            <label data-saebdc7e9e="" className="field">
                              Default JPEG quality
                              <span data-saebdc7e9e="" className="flex items-center gap-3">
                                <Input
                                  style={cssStyle("width: 90px")}
                                  type="number"
                                  min="1"
                                  max="100"
                                  modelValue={form.jpeg}
                                  onUpdateModelValue={($value: any) => {
                                    form.jpeg = $value;
                                  }}
                                />
                                %
                              </span>
                            </label>
                            <label data-saebdc7e9e="" className="field">
                              Default WebP quality
                              <span data-saebdc7e9e="" className="flex items-center gap-3">
                                <Input
                                  style={cssStyle("width: 90px")}
                                  type="number"
                                  min="1"
                                  max="100"
                                  modelValue={form.webp}
                                  onUpdateModelValue={($value: any) => {
                                    form.webp = $value;
                                  }}
                                />
                                %
                              </span>
                            </label>
                            <div data-saebdc7e9e="" className="grid gap-2.5 pt-1">
                              <label data-saebdc7e9e="" className="switch">
                                <SettingsSwitch
                                  modelValue={form.generate}
                                  onUpdateModelValue={($value: any) => {
                                    form.generate = $value;
                                  }}
                                />
                                Generate WebP versions (if supported)
                              </label>
                              <label data-saebdc7e9e="" className="switch">
                                <SettingsSwitch
                                  modelValue={form.modern}
                                  onUpdateModelValue={($value: any) => {
                                    form.modern = $value;
                                  }}
                                />
                                Use modern image formats (WebP, AVIF)
                              </label>
                              <label data-saebdc7e9e="" className="switch">
                                <SettingsSwitch
                                  modelValue={form.resize}
                                  onUpdateModelValue={($value: any) => {
                                    form.resize = $value;
                                  }}
                                />
                                Resize large images on upload
                              </label>
                            </div>
                            <label data-saebdc7e9e="" className="field">
                              Maximum image dimension
                              <span data-saebdc7e9e="" className="flex items-center gap-3">
                                <Input
                                  style={cssStyle("width: 120px")}
                                  type="number"
                                  min="1"
                                  modelValue={form.dimension}
                                  onUpdateModelValue={($value: any) => {
                                    form.dimension = $value;
                                  }}
                                />
                                px
                              </span>
                            </label>
                          </div>
                        </article>
                      </section>
                      <section data-saebdc7e9e="">
                        <article data-saebdc7e9e="">
                          <header data-saebdc7e9e="">
                            <span data-saebdc7e9e="">
                              <Layers />
                            </span>
                            <div data-saebdc7e9e="">
                              <h2 data-saebdc7e9e="">Image Sizes</h2>
                              <p data-saebdc7e9e="">
                                Define the default image sizes generated for uploaded images.
                              </p>
                            </div>
                          </header>
                          <table data-saebdc7e9e="">
                            <thead data-saebdc7e9e="">
                              <tr data-saebdc7e9e="">
                                <th data-saebdc7e9e="">Size name</th>
                                <th data-saebdc7e9e="">Width (px)</th>
                                <th data-saebdc7e9e="">Height (px)</th>
                                <th data-saebdc7e9e="">Crop</th>
                              </tr>
                            </thead>
                            <tbody data-saebdc7e9e="">
                              {each(form.sizes, (size, __index) => (
                                <tr data-saebdc7e9e="" key={size.name}>
                                  <th data-saebdc7e9e="" scope="row">
                                    {size.name}
                                  </th>
                                  {each(["width", "height"] as const, (axis, __index) => (
                                    <td data-saebdc7e9e="" key={axis}>
                                      <Input
                                        type="number"
                                        min="1"
                                        modelValue={size[axis]}
                                        onUpdateModelValue={($value: any) => {
                                          size[axis] = $value;
                                        }}
                                        aria-label={size.name + " " + axis}
                                        disabled={size.name === "Full"}
                                        placeholder="—"
                                      />
                                    </td>
                                  ))}
                                  <td data-saebdc7e9e="">
                                    <SettingsSwitch
                                      modelValue={size.crop}
                                      onUpdateModelValue={($value: any) => {
                                        size.crop = $value;
                                      }}
                                      aria-label={"Crop " + size.name}
                                      disabled={size.name === "Full"}
                                    />
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </article>
                        <article data-saebdc7e9e="" className="secondary">
                          <header data-saebdc7e9e="">
                            <span data-saebdc7e9e="">
                              <Cloud />
                            </span>
                            <div data-saebdc7e9e="">
                              <h2 data-saebdc7e9e="">Storage</h2>
                              <p data-saebdc7e9e="">Choose where and how media files are stored.</p>
                            </div>
                          </header>
                          <div data-saebdc7e9e="" className="fields">
                            <label data-saebdc7e9e="" className="field">
                              Storage driver
                              <SettingsSelect
                                modelValue={form.driver}
                                onUpdateModelValue={($value: any) => {
                                  form.driver = $value;
                                }}
                                label="Storage driver"
                                options={["Local (Server)", "Amazon S3"]}
                              />
                            </label>
                          </div>
                        </article>
                        <article data-saebdc7e9e="" className="secondary grow">
                          <header data-saebdc7e9e="">
                            <span data-saebdc7e9e="">
                              <CloudUpload />
                            </span>
                            <div data-saebdc7e9e="">
                              <h2 data-saebdc7e9e="">Upload Restrictions</h2>
                              <p data-saebdc7e9e="">Set limits and allowed file types for media uploads.</p>
                            </div>
                          </header>
                          <div data-saebdc7e9e="" className="fields">
                            <label data-saebdc7e9e="" className="field">
                              Maximum file size
                              <span data-saebdc7e9e="" className="flex items-center gap-3">
                                <Input
                                  style={cssStyle("width: 133px")}
                                  type="number"
                                  min="1"
                                  modelValue={form.limit}
                                  onUpdateModelValue={($value: any) => {
                                    form.limit = $value;
                                  }}
                                />
                                MB
                              </span>
                            </label>
                            <label data-saebdc7e9e="" className="field">
                              Allowed file types
                              <Input
                                modelValue={form.types}
                                onUpdateModelValue={($value: any) => {
                                  form.types = $value;
                                }}
                                aria-describedby="types-help"
                              />
                            </label>
                            <p data-saebdc7e9e="" id="types-help">
                              Separate file types with commas (e.g., jpg, png, pdf).
                            </p>
                          </div>
                        </article>
                      </section>
                    </div>
                    <aside data-saebdc7e9e="">
                      <div data-saebdc7e9e="" className="flex items-start gap-4 rounded-xl bg-[#efe8ff] px-3 py-2">
                        <Info className="size-6 shrink-0 text-violet-700" />
                        <div data-saebdc7e9e="">
                          <h2 data-saebdc7e9e="">Media Tip</h2>
                          <p data-saebdc7e9e="">
                            {
                              " Use optimized image sizes and modern formats (e.g., WebP) to improve your site's performance and loading speed. "
                            }
                          </p>
                        </div>
                      </div>
                    </aside>
                  </div>
                </fieldset>
              </div>
            </main>
            <SettingsActions disabled={disabled} onReset={reset} onDiscard={discard} />
          </form>
        </AppLayout>
      </>
    );
  };
});
export default Media;
