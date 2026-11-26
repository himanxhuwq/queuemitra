import type { Metadata } from "next";
import { TrackScreen } from "@/components/TrackScreen";

export const metadata: Metadata = { title: "Track your token", description: "Type your token code to see your place in the queue and your wait, live." };

export default function Page() {
  return <TrackScreen />;
}
