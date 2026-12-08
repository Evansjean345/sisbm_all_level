import { Suspense } from "react";

import { Users } from "@/features/users/users";

/** Utilisateurs : `?population=platform | end_clients | distributors` (barre latérale). */
export default function Page() {
  return (
    <Suspense>
      <Users />
    </Suspense>
  );
}
