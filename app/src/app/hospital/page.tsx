import type { Metadata } from "next";
import { AdminDashboard } from "@/components/AdminDashboard";
import { HospitalGate } from "@/components/AuthScreens";

export const metadata: Metadata = {
  title: "Hospital dashboard",
  description: "Manage tokens and slot requests, live queue numbers and Gemini assistant usage.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <HospitalGate>
      <AdminDashboard />
    </HospitalGate>
  );
}
