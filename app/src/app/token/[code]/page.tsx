import type { Metadata } from "next";
import { Suspense } from "react";
import { TokenLive } from "@/components/TokenLive";

export const metadata: Metadata = {
  title: "Your token",
  description: "Your live hospital token: people before you, waiting time and when to leave home.",
};

export default function Page({ params }: PageProps<"/token/[code]">) {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8" aria-busy="true" />}>
      <TokenFromParams params={params} />
    </Suspense>
  );
}

async function TokenFromParams({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <TokenLive code={decodeURIComponent(code).toUpperCase()} />;
}
