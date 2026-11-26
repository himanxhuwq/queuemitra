import type { Metadata } from "next";
import { StaffConsole } from "@/components/StaffConsole";

export const metadata: Metadata = {
  title: "Staff desk",
  description: "Staff desk for calling, skipping and prioritising patients. PIN required.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <StaffConsole />;
}
