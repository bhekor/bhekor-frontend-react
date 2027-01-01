import { screen, viewValues } from "@/model";
import MediaManagement from "@/components/media/MediaManagement";

const Index = screen(function IndexController(ctx) {
  const bindings = {};
  return ($slots) => {
    return (
      <>
        <MediaManagement />
      </>
    );
  };
});
export default Index;
