import type { Metadata } from "next";
import { BookScreen } from "@/components/HomeScreen";

export const metadata: Metadata = {
  title: "Book an appointment",
  description: "Book a hospital token in three steps, or ask the Gemini assistant in Bengali, Hindi or English.",
};

export default function Page() {
  return <BookScreen />;
}
