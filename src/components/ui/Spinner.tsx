import { Spinner } from "./index";

export function FullPageSpinner() {
  return (
    <div className="grid min-h-screen place-items-center">
      <Spinner className="size-7" />
    </div>
  );
}
