import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageLayout } from "@/components/legal/LegalPageLayout";
import { APP_CONFIG } from "@/lib/app-config";

export const metadata: Metadata = {
  title: `Terms of Service · ${APP_CONFIG.name}`,
  description: `Terms of Service and End-User License Agreement for ${APP_CONFIG.name}.`,
};

export default function TermsOfServicePage() {
  return (
    <LegalPageLayout
      title="Terms of Service"
      subtitle={`Rules, safety guidelines, and license terms for using ${APP_CONFIG.name}.`}
    >
      <section>
        <h2>1. Acceptance of Terms</h2>
        <p>
          By accessing or playing {APP_CONFIG.name} on the web, iOS, or Android,
          you agree to these Terms of Service and our{" "}
          <Link href={APP_CONFIG.routes.privacy}>Privacy Policy</Link>. If you
          do not agree, please do not use the app.
        </p>
      </section>

      <section>
        <h2>2. Physical Safety Disclaimer</h2>
        <p>
          {APP_CONFIG.name} is played in real-world physical spaces (such as
          homes or venues) while using a mobile phone for QR codes, puzzles, and
          AR clues. You are solely responsible for your surroundings and
          physical safety.
        </p>
        <ul>
          <li>
            Always look where you are walking and keep stairs, doorways, and
            walkways clear of hazards.
          </li>
          <li>
            Hosts are responsible for ensuring all puzzle locations and physical
            props are safe and appropriate for their guests.
          </li>
          <li>
            To the fullest extent permitted by law, {APP_CONFIG.legalEntity} is
            not liable for physical injury, accidents, or property damage
            occurring during gameplay.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Host Responsibilities &amp; User-Generated Content</h2>
        <p>
          Hosts may create custom puzzles, upload room photos, and moderate team
          names during a live event. You agree not to upload or publish unlawful,
          harassing, obscene, or infringing content, and you confirm you have
          permission to photograph any space you upload. We reserve the right to
          remove content or suspend host accounts that violate these terms.
        </p>
      </section>

      <section>
        <h2>4. AI-Generated Puzzles &amp; Hints</h2>
        <p>
          Optional AI puzzle generation and gameplay nudges are powered by
          third-party AI models and provided &ldquo;as is.&rdquo; Hosts should
          review AI-generated puzzles before publishing them to guests.
        </p>
      </section>

      <section>
        <h2>5. Paid Features &amp; In-App Purchases</h2>
        <p>
          Joining a host&apos;s game as a guest is free. Optional Story Packs,
          Host Pro features, or AI credit bundles purchased through the Apple
          App Store or Google Play Store are billed and managed by the
          respective store platform, subject to their refund and subscription
          policies. You can restore eligible non-consumable purchases on the
          same platform account at any time.
        </p>
      </section>

      <section>
        <h2>6. Intellectual Property</h2>
        <p>
          All built-in story arcs, videos, artwork, audio, and software code in{" "}
          {APP_CONFIG.name} are owned by {APP_CONFIG.legalEntity} or its
          licensors and are licensed to you for personal, non-commercial
          entertainment unless you hold a separate commercial license. See our{" "}
          <Link href={APP_CONFIG.routes.licenses}>Open Source Licenses</Link>{" "}
          page for third-party software attributions.
        </p>
      </section>

      <section>
        <h2>7. Disclaimer &amp; Limitation of Liability</h2>
        <p>
          The app is provided &ldquo;as is&rdquo; without warranties of
          uninterrupted availability. To the maximum extent permitted by law,{" "}
          {APP_CONFIG.legalEntity}&apos;s total liability for any claim arising
          from your use of the app is limited to the amount you paid for the app
          or its in-app purchases in the 12 months preceding the claim.
        </p>
      </section>

      <section>
        <h2>8. Contact</h2>
        <p>
          For questions about these Terms, contact{" "}
          <a href={`mailto:${APP_CONFIG.supportEmail}`}>
            {APP_CONFIG.supportEmail}
          </a>
          .
        </p>
      </section>
    </LegalPageLayout>
  );
}
