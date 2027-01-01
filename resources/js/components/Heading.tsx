import { screen, viewValues } from "@/model";
import { Separator } from "@/components/controls";

const Heading = screen(function HeadingController(ctx) {
  interface Props {
    title: string;
    description?: string;
  }
  const inputProps = ctx.inputs<Props>();
  const bindings = {};
  return ($slots) => {
    const { title, description } = inputProps;
    return (
      <>
        <div className="mb-8 space-y-0.5">
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          {description ? (
            <p className="text-[13px] text-[color:var(--page-subtitle-color,var(--muted-foreground))]">
              {description}
            </p>
          ) : null}
        </div>
        <Separator className="my-6" />
      </>
    );
  };
});
export default Heading;
