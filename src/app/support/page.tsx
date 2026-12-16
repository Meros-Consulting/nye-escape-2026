import type { Metadata } from "next";
import Link from "next/link";
import { Mail } from "lucide-react";
import { LegalPageLayout } from "@/components/legal/LegalPageLayout";
import { APP_CONFIG } from "@/lib/app-config";

export const metadata: Metadata = {
  title: `Support · ${APP_CONFIG.name}`,
  description: `Get help hosting or playing ${APP_CONFIG.name}.`,
};

export default function SupportPage() {
  return (
    <LegalPageLayout
      eyebrow="Help & Support"
      title="Support"
      subtitle={`Troubleshooting, FAQs, and contact details for ${APP_CONFIG.name}.`}
    >
      <section className="rounded-2xl border border-[#E5B85B]/30 bg-[#E5B85B]/10 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#E5B85B]">
              Direct Support
            </div>
            <p className="mt-1 text-sm text-[#F5F7FA]">
              Need help with a live party, host access, or a purchase?
            </p>
          </div>
          <a
            href={`mailto:${APP_CONFIG.supportEmail}`}
            className="btn-gold inline-flex h-11 items-center gap-2 rounded-xl px-4 text-xs font-bold !text-[#0C0E13] !no-underline"
          >
            <Mail className="h-4 w-4" />
            {APP_CONFIG.supportEmail}
          </a>
        </div>
      </section>

      <section>
        <h2>Frequently Asked Questions</h2>
        <ul>
          <li>
            <strong>Do guests need to create an account?</strong> No. Guests
            join with the host&apos;s 6-character Escape Code or Lobby QR code
            and pick a team nickname.
          </li>
          <li>
            <strong>Camera won&apos;t open for QR or AR scanning:</strong> Check
            that camera permission is enabled for {APP_CONFIG.shortName} (or
            Safari/Chrome on the web) in your device settings. You can also type
            room PIN codes manually on any doorway gate.
          </li>
          <li>
            <strong>I closed the app mid-game—how do I rejoin?</strong> Open the
            home screen and tap <em>Resume</em>, or enter your 4-letter Team
            Code with &ldquo;Restore my session&rdquo; checked.
          </li>
          <li>
            <strong>Can I try the game without setting up a party?</strong> Yes.
            Use Solo/Demo mode or the starter demo room to explore puzzles and
            cutscenes on a single device.
          </li>
          <li>
            <strong>How do I delete my Host account?</strong> Visit our{" "}
            <Link href={APP_CONFIG.routes.accountDeletion}>
              Account &amp; Data Deletion
            </Link>{" "}
            page for step-by-step instructions.
          </li>
        </ul>
      </section>

      <section>
        <h2>Reporting Content or Bugs</h2>
        <p>
          To report offensive user-generated content, AI puzzle issues, or a
          technical bug, email{" "}
          <a href={`mailto:${APP_CONFIG.supportEmail}`}>
            {APP_CONFIG.supportEmail}
          </a>{" "}
          with your game code, device model, and a short description of what
          happened.
        </p>
      </section>
    </LegalPageLayout>
  );
}
