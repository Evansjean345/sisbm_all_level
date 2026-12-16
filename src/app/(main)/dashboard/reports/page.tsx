import { redirect } from "next/navigation";

/** `/dashboard/reports` : les rapports standards par défaut. */
export default function Page() {
  redirect("/dashboard/reports/standards");
}
