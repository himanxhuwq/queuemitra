"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import type { HospitalResponse, TokenView } from "@/lib/contracts";
import type { Lang } from "@/lib/i18n";
import { deptLabel } from "@/lib/i18n";
import { AgentBoard } from "./AgentPanel";
import { getJSON, postJSON } from "./api";
import { BookingWizard } from "./BookingWizard";
import { formatTime } from "./format";
import { useLang } from "./LanguageProvider";
import { usePoll } from "./usePoll";

export type Me =
  | { signedIn: false }
  | { signedIn: true; user: { name: string; email: string; role: "patient" | "hospital" } };

const L: Record<Lang, Record<string, string>> = {
  en: {
    book2: "Book an appointment", track: "Track your token", trackTitle: "Track your token", trackSub: "Type the code on your token, like E-12. Your place and wait update live.", code: "Token code", go: "Show my turn", liveBoard: "See the live queue board", hospitalLogin: "Hospital login", staffTitle: "Hospital staff sign in", staffSub: "Admins manage tokens, slot requests and the live queue.", bookTitle: "Book an appointment", bookSub: "Pick a doctor, a time and your name. Your token comes instantly.", 
    signIn: "Sign in", signUp: "Create account", email: "Email", password: "Password", name: "Your name",
    signInTitle: "Sign in to QueueMitra", signInSub: "Patients see their tokens. Hospital staff see the hospital dashboard.",
    signUpTitle: "Create your patient account", signUpSub: "Book tokens, track your turn live, and ask the Gemini assistant.",
    noAccount: "New here?", haveAccount: "Already have an account?", wrong: "Email or password is wrong.",
    taken: "That email can't be used. Try signing in.", tooMany: "Too many tries. Please wait a few minutes.",
    failed: "Something went wrong. Please try again.", working: "Please wait...", hello: "Hello",
    book: "Book a token", myTokens: "My tokens", none: "No tokens yet. Book one above.", open: "Open",
    ask: "Or ask the Gemini assistant", askSub: "Speak or type in Bengali, Hindi or English. It books for you.",
    signOut: "Sign out", dashboard: "My dashboard", hospital: "Hospital dashboard", pwHint: "At least 8 characters",
    patient: "I'm a patient", staff: "Hospital staff", landTitle: "Your hospital token, without the queue.",
    landSub: "Book in three taps or just ask in your language. Watch your turn live from anywhere.",
  },
  hi: {
    book2: "अपॉइंटमेंट बुक करें", track: "अपना टोकन ट्रैक करें", trackTitle: "अपना टोकन ट्रैक करें", trackSub: "अपने टोकन का कोड लिखें, जैसे E-12। आपकी जगह और इंतज़ार लाइव दिखेगा।", code: "टोकन कोड", go: "मेरी बारी दिखाएं", liveBoard: "लाइव कतार बोर्ड देखें", hospitalLogin: "अस्पताल लॉगिन", staffTitle: "अस्पताल स्टाफ साइन इन", staffSub: "एडमिन टोकन, स्लॉट अनुरोध और लाइव कतार संभालते हैं।", bookTitle: "अपॉइंटमेंट बुक करें", bookSub: "डॉक्टर, समय और अपना नाम चुनें। टोकन तुरंत मिलेगा।", 
    signIn: "साइन इन", signUp: "खाता बनाएं", email: "ईमेल", password: "पासवर्ड", name: "आपका नाम",
    signInTitle: "QueueMitra में साइन इन करें", signInSub: "मरीज़ अपने टोकन देखते हैं। अस्पताल स्टाफ अस्पताल डैशबोर्ड देखता है।",
    signUpTitle: "मरीज़ खाता बनाएं", signUpSub: "टोकन बुक करें, अपनी बारी लाइव देखें, और Gemini सहायक से पूछें।",
    noAccount: "नए हैं?", haveAccount: "पहले से खाता है?", wrong: "ईमेल या पासवर्ड गलत है।",
    taken: "यह ईमेल इस्तेमाल नहीं हो सकता। साइन इन करके देखें।", tooMany: "बहुत ज़्यादा कोशिशें। कुछ मिनट रुकें।",
    failed: "कुछ गड़बड़ हुई। फिर से कोशिश करें।", working: "कृपया रुकें...", hello: "नमस्ते",
    book: "टोकन बुक करें", myTokens: "मेरे टोकन", none: "अभी कोई टोकन नहीं। ऊपर बुक करें।", open: "खोलें",
    ask: "या Gemini सहायक से पूछें", askSub: "बांग्ला, हिंदी या अंग्रेज़ी में बोलें या लिखें। वह बुक कर देगा।",
    signOut: "साइन आउट", dashboard: "मेरा डैशबोर्ड", hospital: "अस्पताल डैशबोर्ड", pwHint: "कम से कम 8 अक्षर",
    patient: "मैं मरीज़ हूं", staff: "अस्पताल स्टाफ", landTitle: "अस्पताल का टोकन, बिना लाइन के।",
    landSub: "तीन टैप में बुक करें या अपनी भाषा में पूछें। अपनी बारी कहीं से भी लाइव देखें।",
  },
  bn: {
    book2: "অ্যাপয়েন্টমেন্ট বুক করুন", track: "আপনার টোকেন ট্র্যাক করুন", trackTitle: "আপনার টোকেন ট্র্যাক করুন", trackSub: "টোকেনের কোড লিখুন, যেমন E-12। আপনার জায়গা আর অপেক্ষা লাইভ দেখাবে।", code: "টোকেন কোড", go: "আমার পালা দেখান", liveBoard: "লাইভ লাইন বোর্ড দেখুন", hospitalLogin: "হাসপাতাল লগইন", staffTitle: "হাসপাতাল কর্মী সাইন ইন", staffSub: "অ্যাডমিনরা টোকেন, স্লট অনুরোধ আর লাইভ লাইন সামলান।", bookTitle: "অ্যাপয়েন্টমেন্ট বুক করুন", bookSub: "ডাক্তার, সময় আর আপনার নাম বেছে নিন। টোকেন সঙ্গে সঙ্গে পাবেন।", 
    signIn: "সাইন ইন", signUp: "অ্যাকাউন্ট খুলুন", email: "ইমেল", password: "পাসওয়ার্ড", name: "আপনার নাম",
    signInTitle: "QueueMitra-তে সাইন ইন করুন", signInSub: "রোগীরা নিজের টোকেন দেখেন। হাসপাতাল কর্মীরা হাসপাতাল ড্যাশবোর্ড দেখেন।",
    signUpTitle: "রোগীর অ্যাকাউন্ট খুলুন", signUpSub: "টোকেন বুক করুন, নিজের পালা লাইভ দেখুন, আর Gemini সহকারীকে জিজ্ঞাসা করুন।",
    noAccount: "নতুন?", haveAccount: "আগে থেকেই অ্যাকাউন্ট আছে?", wrong: "ইমেল বা পাসওয়ার্ড ভুল।",
    taken: "এই ইমেল ব্যবহার করা যাবে না। সাইন ইন করে দেখুন।", tooMany: "অনেকবার চেষ্টা হয়েছে। কয়েক মিনিট অপেক্ষা করুন।",
    failed: "কিছু ভুল হয়েছে। আবার চেষ্টা করুন।", working: "অপেক্ষা করুন...", hello: "নমস্কার",
    book: "টোকেন বুক করুন", myTokens: "আমার টোকেন", none: "এখনও কোনো টোকেন নেই। উপরে বুক করুন।", open: "খুলুন",
    ask: "অথবা Gemini সহকারীকে জিজ্ঞাসা করুন", askSub: "বাংলা, হিন্দি বা ইংরেজিতে বলুন বা লিখুন। সে বুক করে দেবে।",
    signOut: "সাইন আউট", dashboard: "আমার ড্যাশবোর্ড", hospital: "হাসপাতাল ড্যাশবোর্ড", pwHint: "অন্তত ৮টি অক্ষর",
    patient: "আমি রোগী", staff: "হাসপাতাল কর্মী", landTitle: "হাসপাতালের টোকেন, লাইন ছাড়াই।",
    landSub: "তিন ট্যাপে বুক করুন বা নিজের ভাষায় জিজ্ঞাসা করুন। নিজের পালা যেকোনো জায়গা থেকে লাইভ দেখুন।",
  },
};

export function useT() {
  const { lang } = useLang();
  return (k: string) => L[lang][k] ?? L.en[k] ?? k;
}

export function useMe() {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    let alive = true;
    getJSON<Me>("/api/auth/me").then((r) => {
      if (alive) setMe(r.ok ? r.data : { signedIn: false });
    });
    return () => {
      alive = false;
    };
  }, []);
  return me;
}

const field =
  "mt-2 block min-h-tap w-full rounded-md border-2 border-line-strong bg-surface px-4 text-body text-ink outline-none focus:border-accent";
const primary =
  "qm-transition inline-flex h-tap-lg w-full items-center justify-center rounded-md bg-accent px-6 text-lg font-semibold text-white hover:bg-accent-strong disabled:opacity-60";

function AuthShell({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <main className="w-full flex-1">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 lg:grid-cols-2 lg:px-8 lg:py-16">
        <div data-surface="dark" className="hidden flex-col justify-between rounded-ticket bg-board p-10 text-board-text lg:flex">
          <p className="font-display text-2xl font-bold">QueueMitra</p>
          <p className="font-display text-5xl font-bold leading-tight">
            <span className="block">No more queues.</span>
            <span className="block text-signal">Just your token.</span>
          </p>
          <p className="text-body text-board-muted">Bengali, Hindi and English. Booking first, Gemini when you want it.</p>
        </div>
        <div className="flex flex-col justify-center">
          <h1 className="font-display text-4xl font-bold leading-tight text-ink">{title}</h1>
          <p className="mt-3 text-body text-muted">{sub}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </main>
  );
}

function errorText(status: number, t: (k: string) => string) {
  if (status === 401) return t("wrong");
  if (status === 409) return t("taken");
  if (status === 429) return t("tooMany");
  return t("failed");
}

export function LoginScreen() {
  const t = useT();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await postJSON<unknown>("/api/auth/login", { email, password });
    if (!r.ok) {
      setBusy(false);
      setErr(errorText(r.status, t));
      return;
    }
    const me = await getJSON<Me>("/api/auth/me");
    // full page load so the header picks up the new session
    window.location.assign(me.ok && me.data.signedIn && me.data.user.role === "hospital" ? "/hospital" : "/");
  }

  return (
    <AuthShell title={t("staffTitle")} sub={t("staffSub")}>
      <form onSubmit={submit} className="space-y-6" noValidate>
        <label className="block text-base font-semibold text-ink">
          {t("email")}
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
        </label>
        <label className="block text-base font-semibold text-ink">
          {t("password")}
          <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
        </label>
        {err ? (
          <p role="alert" className="rounded-md bg-danger-soft px-4 py-3 text-base font-semibold text-danger">
            {err}
          </p>
        ) : null}
        <button type="submit" disabled={busy} className={primary}>
          {busy ? t("working") : t("signIn")}
        </button>

      </form>
    </AuthShell>
  );
}

export function SignupScreen() {
  const t = useT();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await postJSON<unknown>("/api/auth/signup", { name, email, password });
    if (!r.ok) {
      setBusy(false);
      setErr(errorText(r.status, t));
      return;
    }
    router.push("/dashboard");
  }

  return (
    <AuthShell title={t("signUpTitle")} sub={t("signUpSub")}>
      <form onSubmit={submit} className="space-y-6" noValidate>
        <label className="block text-base font-semibold text-ink">
          {t("name")}
          <input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className={field} />
        </label>
        <label className="block text-base font-semibold text-ink">
          {t("email")}
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
        </label>
        <label className="block text-base font-semibold text-ink">
          {t("password")} <span className="font-normal text-muted">({t("pwHint")})</span>
          <input type="password" required minLength={8} maxLength={72} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
        </label>
        {err ? (
          <p role="alert" className="rounded-md bg-danger-soft px-4 py-3 text-base font-semibold text-danger">
            {err}
          </p>
        ) : null}
        <button type="submit" disabled={busy} className={primary}>
          {busy ? t("working") : t("signUp")}
        </button>
        <p className="text-base text-muted">
          {t("haveAccount")}{" "}
          <Link href="/login" className="font-semibold text-accent-strong underline underline-offset-4">
            {t("signIn")}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

function MyTokens() {
  const t = useT();
  const { lang } = useLang();
  const poll = usePoll<TokenView[] | { tokens: TokenView[] }>("/api/me/tokens", 5000);
  const list = poll.data ? (Array.isArray(poll.data) ? poll.data : poll.data.tokens) : [];
  return (
    <section aria-labelledby="my-tokens" className="rounded-ticket border border-line bg-surface p-6">
      <h2 id="my-tokens" className="font-display text-2xl font-bold text-ink">
        {t("myTokens")}
      </h2>
      {list.length === 0 ? (
        <p className="mt-4 text-body text-muted">{t("none")}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {list.map((tk) => (
            <li key={tk.code} className="flex items-center gap-4 rounded-md bg-signal px-4 py-3 text-ink">
              <span className="tabular font-display text-3xl font-bold">{tk.code}</span>
              <span className="min-w-0 flex-1 text-base">
                <span className="block font-semibold">{deptLabel(lang, tk.code.split("-")[0] ?? "", tk.deptName)}</span>
                <span className="block">
                  {formatTime(tk.slotStart, lang)} · {tk.position} · ~{tk.estWaitMin} min
                </span>
              </span>
              <Link href={`/token/${encodeURIComponent(tk.code)}`} className="inline-flex min-h-tap items-center rounded-md bg-ink px-4 font-semibold text-signal">
                {t("open")}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function PatientDashboard() {
  const t = useT();
  const { lang } = useLang();
  const me = useMe();
  const router = useRouter();
  const [hospital, setHospital] = useState<HospitalResponse | null>(null);

  useEffect(() => {
    if (me && (!me.signedIn || me.user.role !== "patient")) router.replace(me.signedIn ? "/hospital" : "/login");
  }, [me, router]);
  useEffect(() => {
    getJSON<HospitalResponse>("/api/hospital").then((r) => r.ok && setHospital(r.data));
  }, []);

  if (!me || !me.signedIn) return <main className="flex-1" aria-busy="true" />;

  return (
    <main className="w-full flex-1">
      <section className="mx-auto w-full max-w-7xl px-4 pt-10 pb-12 lg:px-8 lg:pt-14">
        <h1 className="font-display text-4xl font-bold leading-tight text-ink md:text-5xl">
          {t("hello")}, {me.user.name.split(" ")[0]}
        </h1>
        <div className="mt-8 grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="font-display text-2xl font-bold text-ink">{t("book")}</h2>
            <div className="mt-4">
              {hospital ? <BookingWizard key={lang} departments={hospital.departments} /> : <div className="qm-skeleton h-72" />}
            </div>
          </div>
          <div className="lg:col-span-5">
            <MyTokens />
          </div>
        </div>
      </section>
      <section data-surface="dark" className="bg-board text-board-text">
        <div className="mx-auto w-full max-w-7xl px-4 py-12 lg:px-8">
          <h2 className="font-display text-3xl font-bold text-board-text">{t("ask")}</h2>
          <p className="mt-2 text-body text-board-muted">{t("askSub")}</p>
          <div className="mt-8">
            <AgentBoard onUseForm={() => window.scrollTo({ top: 0, behavior: "smooth" })} />
          </div>
        </div>
      </section>
    </main>
  );
}

export function HospitalGate({ children }: { children: React.ReactNode }) {
  const me = useMe();
  const router = useRouter();
  useEffect(() => {
    if (me && (!me.signedIn || me.user.role !== "hospital")) router.replace("/login");
  }, [me, router]);
  if (!me || !me.signedIn || me.user.role !== "hospital") return <main className="flex-1" aria-busy="true" />;
  return <>{children}</>;
}

export function AccountLinks() {
  const t = useT();
  const me = useMe();
  const router = useRouter();
  async function signOut() {
    await postJSON("/api/auth/logout", {});
    router.push("/");
    router.refresh();
    window.location.reload();
  }
  const link = "qm-transition inline-flex min-h-tap items-center whitespace-nowrap rounded-md px-3 text-base font-semibold";
  if (!me) return null;
  if (!me.signedIn || me.user.role !== "hospital")
    return (
      <Link href="/login" className={`${link} text-muted hover:bg-paper hover:text-ink`}>
        {t("hospitalLogin")}
      </Link>
    );
  return (
    <span className="flex gap-2">
      <Link href="/hospital" className={`${link} bg-accent-soft text-accent-strong`}>
        {t("hospital")}
      </Link>
      <button type="button" onClick={signOut} className={`${link} hidden text-muted hover:bg-paper sm:inline-flex`}>
        {t("signOut")}
      </button>
    </span>
  );
}
