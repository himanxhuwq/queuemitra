import type { Metadata } from "next";
import { AdminDashboard } from "@/components/AdminDashboard";

export const metadata: Metadata = {
  title: "Admin dashboard",
  description: "Live queue and Gemini assistant numbers for hospital administrators. Staff PIN required.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <AdminDashboard />;
}
