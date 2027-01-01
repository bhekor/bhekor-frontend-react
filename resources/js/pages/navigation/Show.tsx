import { screen, viewValues } from "@/model";
import NavigationWorkspace from "@/components/navigation/NavigationWorkspace";

const Show = screen(function ShowController(ctx) {
  const inputProps = ctx.inputs<{
    menuId: string;
  }>();
  const bindings = {};
  return ($slots) => {
    const { menuId } = inputProps;
    return (
      <>
        <NavigationWorkspace initialMenuId={menuId} />
      </>
    );
  };
});
export default Show;
