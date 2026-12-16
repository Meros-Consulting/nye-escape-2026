import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { APP_CONFIG } from "@/lib/app-config";

interface LegalPageLayoutProps {
  title: string;
  subtitle: string;
  eyebrow?: string;
  children: React.ReactNode;
}

const LEGAL_NAV = [
  { href: APP_CONFIG.routes.privacy, label: "Privacy Policy" },
  { href: APP_CONFIG.routes.terms, label: "Terms of Service" },
  { href: APP_CONFIG.routes.support, label: "Support" },
  { href: APP_CONFIG.routes.accountDeletion, label: "Account Deletion" },
  { href: APP_CONFIG.routes.licenses, label: "Open Source" },
];

export function LegalFooterLinks({ className = "" }: { className?: string }) {
  return (
    <nav
      aria-label="Legal and support links"
      className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-[#667085] ${className}`}
    >
      <Link
        href={APP_CONFIG.routes.privacy}
        className="transition hover:text-[#E5B85B]"
      >
        Privacy
      </Link>
      <span aria-hidden="true">·</span>
      <Link
        href={APP_CONFIG.routes.terms}
        className="transition hover:text-[#E5B85B]"
      >
        Terms
      </Link>
      <span aria-hidden="true">·</span>
      <Link
        href={APP_CONFIG.routes.support}
        className="transition hover:text-[#E5B85B]"
      >
        Support
      </Link>
      <span aria-hidden="true">·</span>
      <Link
        href={APP_CONFIG.routes.licenses}
        className="transition hover:text-[#E5B85B]"
      >
        Licenses
      </Link>
    </nav>
  );
}

export function LegalPageLayout({
  title,
  subtitle,
  eyebrow = "Legal & Compliance",
  children,
}: LegalPageLayoutProps) {
  return (
    <main className="safe-top safe-bottom mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-5 py-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#98A2B3] transition hover:text-[#F5F7FA]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {APP_CONFIG.shortName}
        </Link>
        <span className="rounded-full border border-white/10 bg-[#141821] px-3 py-1 text-[11px] font-medium text-[#98A2B3]">
          Updated {APP_CONFIG.legalLastUpdated}
        </span>
      </div>

      <article className="rounded-[24px] border border-white/10 bg-[#141821] p-6 shadow-2xl sm:p-8">
        <header className="mb-6 border-b border-white/10 pb-6">
          <div className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#E5B85B]">
            <ShieldCheck className="h-3.5 w-3.5" />
            {eyebrow}
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#F5F7FA] sm:text-3xl">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#98A2B3]">
            {subtitle}
          </p>
        </header>

        <div className="space-y-6 text-sm leading-relaxed text-[#D0D5DD] [&_a]:text-[#E5B85B] [&_a]:underline [&_a]:underline-offset-2 [&_h2]:mb-2 [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-[#F5F7FA] [&_li]:ml-5 [&_li]:list-disc [&_ul]:mt-2 [&_ul]:space-y-1.5">
          {children}
        </div>
      </article>

      <footer className="mt-8 flex flex-col items-center gap-3 text-center text-xs text-[#667085]">
        <nav
          aria-label="Legal and support navigation"
          className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2"
        >
          {LEGAL_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-[#98A2B3] transition hover:text-[#E5B85B]"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <p>
          {APP_CONFIG.name} · Operated by {APP_CONFIG.legalEntity}
        </p>
      </footer>
    </main>
  );
}
