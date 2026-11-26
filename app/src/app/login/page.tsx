import type { Metadata } from "next";
import { LoginScreen } from "@/components/AuthScreens";

export const metadata: Metadata = { title: "Sign in", description: "Sign in to QueueMitra as a patient or hospital staff." };

export default function Page() {
  return <LoginScreen />;
}
