"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useT } from "./AuthScreens";

export function TrackScreen() {
  const a = useT();
  const router = useRouter();
  const [code, setCode] = useState("");
  const [err, setErr] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    const c = code.trim().toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z]-?\d{1,3}$/.test(c)) {
      setErr(true);
      return;
    }
    router.push(`/token/${encodeURIComponent(c.includes("-") ? c : `${c[0]}-${c.slice(1)}`)}`);
  }

  return (
    <main className="w-full flex-1">
      <div className="mx-auto w-full max-w-2xl px-4 py-14 lg:py-20">
        <h1 className="font-display text-4xl font-bold leading-tight text-ink md:text-5xl">{a("trackTitle")}</h1>
        <p className="mt-4 text-lg text-muted">{a("trackSub")}</p>
        <form onSubmit={submit} className="mt-10" noValidate>
          <label htmlFor="code" className="block text-base font-semibold text-ink">
            {a("code")}
          </label>
          <div className="mt-2 flex flex-wrap gap-3">
            <input
              id="code"
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setErr(false);
              }}
              placeholder="E-12"
              autoCapitalize="characters"
              autoComplete="off"
              aria-invalid={err}
              className="token-code tabular h-tap-lg min-w-0 flex-1 rounded-md border-2 border-line-strong bg-surface px-5 text-4xl text-ink outline-none focus:border-accent"
            />
            <button
              type="submit"
              className="qm-transition inline-flex h-tap-lg items-center rounded-md bg-accent px-8 text-lg font-semibold text-white hover:bg-accent-strong"
            >
              {a("go")}
            </button>
          </div>
          {err ? (
            <p role="alert" className="mt-3 text-base font-semibold text-danger">
              E-12
            </p>
          ) : null}
        </form>
        <Link href="/queue" className="mt-10 inline-flex text-lg font-semibold text-accent-strong underline underline-offset-4">
          {a("liveBoard")}
        </Link>
      </div>
    </main>
  );
}
