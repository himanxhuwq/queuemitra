import { redirect } from "next/navigation";

// The admin dashboard lives behind the hospital login at /hospital.
export default function Page() {
  redirect("/hospital");
}
