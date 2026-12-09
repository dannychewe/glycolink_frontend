import { redirect } from "next/navigation";

export default function LegacyOrganizationRoute() {
  redirect("/consultant/profile");
}
