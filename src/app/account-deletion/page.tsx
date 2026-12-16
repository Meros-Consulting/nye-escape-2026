import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageLayout } from "@/components/legal/LegalPageLayout";
import { APP_CONFIG } from "@/lib/app-config";

export const metadata: Metadata = {
  title: `Account & Data Deletion · ${APP_CONFIG.name}`,
  description: `How to permanently delete your ${APP_CONFIG.name} Host account and associated data.`,
};

export default function AccountDeletionPage() {
  return (
    <LegalPageLayout
      eyebrow="Privacy & Data Control"
      title="Account & Data Deletion"
      subtitle={`How Hosts and Guests can delete their data from ${APP_CONFIG.name}.`}
    >
      <section>
        <h2>1. Deleting a Host Account (In-App)</h2>
        <p>
          Hosts can permanently delete their account directly from the Host
          Console:
        </p>
        <ul>
          <li>
            Sign in to the <Link href="/admin">Host Console</Link>.
          </li>
          <li>
            Open <strong>Account Settings</strong> and select{" "}
            <strong>Delete Account</strong>.
          </li>
          <li>
            Confirm permanent deletion. Your authentication record and hosted
            data are removed immediately.
          </li>
        </ul>
      </section>

      <section>
        <h2>2. Requesting Deletion by Email</h2>
        <p>
          If you no longer have access to the app, email{" "}
          <a href={`mailto:${APP_CONFIG.supportEmail}`}>
            {APP_CONFIG.supportEmail}
          </a>{" "}
          from the email address associated with your Host account with the
          subject line <strong>&ldquo;Account Deletion Request&rdquo;</strong>.
          We will verify ownership and complete deletion within 7 business days.
        </p>
      </section>

      <section>
        <h2>3. What Data Is Deleted</h2>
        <ul>
          <li>Your Host authentication account and email address.</li>
          <li>
            All games, custom rooms, puzzles, and team leaderboards owned by
            your Host account.
          </li>
          <li>
            All room photos uploaded to Supabase Storage for your hosted games.
          </li>
          <li>Any host invite records tied to your account.</li>
        </ul>
        <p className="mt-2">
          <em>Note:</em> Transaction records required by law or managed by Apple
          App Store / Google Play Store are retained by the respective store
          provider under their statutory retention rules.
        </p>
      </section>

      <section>
        <h2>4. Guest Data</h2>
        <p>
          Guests do not create accounts. To clear your local guest session
          immediately, tap <strong>Leave</strong> on the home screen or clear
          app/browser storage on your device.
        </p>
      </section>
    </LegalPageLayout>
  );
}
