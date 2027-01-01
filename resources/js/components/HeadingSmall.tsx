import { screen, viewValues } from "@/model";

const HeadingSmall = screen(function HeadingSmallController(ctx) {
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
        <header>
          <h3 className="mb-0.5 text-base font-medium">{title}</h3>
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        </header>
      </>
    );
  };
});
export default HeadingSmall;
