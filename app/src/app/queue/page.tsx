import type { Metadata } from "next";
import { QueueBoard } from "@/components/QueueBoard";

export const metadata: Metadata = {
  title: "Live queue",
  description: "Live queue board for every department: who is being seen now, who is next and how many are waiting.",
};

export default function Page() {
  return <QueueBoard />;
}
