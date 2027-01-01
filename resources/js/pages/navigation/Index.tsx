import { screen, viewValues } from "@/model";
import NavigationWorkspace from "@/components/navigation/NavigationWorkspace";

const Index = screen(function IndexController(ctx) {
  const bindings = {};
  return ($slots) => {
    return (
      <>
        <NavigationWorkspace />
      </>
    );
  };
});
export default Index;
