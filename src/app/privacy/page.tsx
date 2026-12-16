import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageLayout } from "@/components/legal/LegalPageLayout";
import { APP_CONFIG } from "@/lib/app-config";

export const metadata: Metadata = {
  title: `Privacy Policy · ${APP_CONFIG.name}`,
  description: `How ${APP_CONFIG.name} collects, uses, and protects your data.`,
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPageLayout
      title="Privacy Policy"
      subtitle={`How ${APP_CONFIG.legalEntity} handles information when you host or play ${APP_CONFIG.name}.`}
    >
      <section>
        <h2>1. Overview</h2>
        <p>
          {APP_CONFIG.name} is a real-time multiplayer house escape room app
          operated by {APP_CONFIG.legalEntity}. Guests can join and play without
          creating an account. Hosts sign in to create custom rooms, generate
          puzzles, and manage live games.
        </p>
      </section>

      <section>
        <h2>2. Information We Collect</h2>
        <ul>
          <li>
            <strong>Host Account Information:</strong> When you sign in as a
            Host using a magic link or Google OAuth, we receive your email
            address and authentication identifier via Supabase Auth.
          </li>
          <li>
            <strong>Guest Gameplay Data:</strong> Guests enter a display
            nickname and team name. We store a random local device/session
            identifier in browser storage so you can reconnect to your team,
            along with your team&apos;s puzzle progress and leaderboard score.
          </li>
          <li>
            <strong>Host-Uploaded Room Photos:</strong> Hosts may optionally
            upload photos of rooms or props to generate custom puzzles. These
            images are stored in Supabase Storage and associated with the
            host&apos;s game.
          </li>
          <li>
            <strong>Camera Access (QR &amp; AR Scanning):</strong> When you scan
            a room doorway QR code or AR coaster, camera frames are processed
            on-device for QR decoding. If you trigger an AI-assisted AR scan, a
            still frame is sent to our server for analysis and is not stored
            permanently unless saved by a host.
          </li>
          <li>
            <strong>Purchase &amp; Entitlement Records:</strong> When optional
            in-app purchases or subscriptions are offered via Apple App Store or
            Google Play, we store non-sensitive entitlement status (which story
            packs or host features are unlocked). Payment card details are
            processed exclusively by Apple or Google.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Third-Party Service Providers</h2>
        <p>
          We use trusted infrastructure providers solely to operate the app:
        </p>
        <ul>
          <li>
            <strong>Supabase:</strong> Database, real-time game sync, file
            storage for room photos, and host authentication.
          </li>
          <li>
            <strong>Google Gemini API:</strong> Processes host puzzle-generation
            prompts, optional room photos, in-game hint/nudge requests, and
            AI-assisted AR scans.
          </li>
          <li>
            <strong>Hosting &amp; App Stores:</strong> Web/API hosting (such as
            Netlify) and mobile distribution/billing (Apple App Store, Google
            Play Store).
          </li>
        </ul>
        <p className="mt-2">
          We do <strong>not</strong> sell your personal data and we do{" "}
          <strong>not</strong> serve third-party behavioral advertising inside
          the app.
        </p>
      </section>

      <section>
        <h2>4. Data Retention</h2>
        <p>
          Host accounts and their games remain active until deleted by the host.
          Guest session tokens are stored locally on your device until you leave
          a team or clear app data. Archived or deleted games and their uploaded
          room photos are purged from active storage.
        </p>
      </section>

      <section>
        <h2>5. Your Privacy Rights (GDPR, UK GDPR &amp; CCPA)</h2>
        <p>
          Depending on your jurisdiction, you have the right to access, correct,
          export, or delete your personal data, and to withdraw consent for
          optional permissions (such as camera access in your device settings).
          To delete your Host account and associated data, see our{" "}
          <Link href={APP_CONFIG.routes.accountDeletion}>
            Account &amp; Data Deletion
          </Link>{" "}
          page or email{" "}
          <a href={`mailto:${APP_CONFIG.supportEmail}`}>
            {APP_CONFIG.supportEmail}
          </a>
          .
        </p>
      </section>

      <section>
        <h2>6. Children&apos;s Privacy</h2>
        <p>
          Host accounts are intended for users aged 13 and older (or the minimum
          age of digital consent in your country). Guests join supervised party
          games without creating accounts or submitting email addresses. If you
          believe a child provided personal data inappropriately, contact us and
          we will remove it promptly.
        </p>
      </section>

      <section>
        <h2>7. Changes &amp; Contact</h2>
        <p>
          We may update this Privacy Policy as features evolve. Material changes
          will update the date at the top of this page. Questions? Contact{" "}
          <a href={`mailto:${APP_CONFIG.supportEmail}`}>
            {APP_CONFIG.supportEmail}
          </a>
          .
        </p>
      </section>
    </LegalPageLayout>
  );
}
