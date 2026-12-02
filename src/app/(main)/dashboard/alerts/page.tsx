import { Suspense } from "react";

import { AlertCenter } from "./_components/alert-center";

/** Centre des alertes : alertes créées automatiquement par la chaîne événement → alerte → incident. */
export default function Page() {
  return (
    <Suspense>
      <AlertCenter />
    </Suspense>
  );
}
