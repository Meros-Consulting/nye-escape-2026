import type { Metadata } from "next";
import { LegalPageLayout } from "@/components/legal/LegalPageLayout";
import { APP_CONFIG, OPEN_SOURCE_PACKAGES } from "@/lib/app-config";

export const metadata: Metadata = {
  title: `Open Source Licenses · ${APP_CONFIG.name}`,
  description: `Third-party open-source software used in ${APP_CONFIG.name}.`,
};

export default function LicensesPage() {
  return (
    <LegalPageLayout
      eyebrow="Attributions"
      title="Open Source Licenses"
      subtitle={`${APP_CONFIG.name} is built with the following open-source libraries.`}
    >
      <section>
        <div className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#0C0E13]">
          {OPEN_SOURCE_PACKAGES.map((pkg) => (
            <div
              key={pkg.name}
              className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <a
                  href={pkg.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#F5F7FA] hover:text-[#E5B85B]"
                >
                  {pkg.name}
                </a>
                <p className="text-xs text-[#98A2B3]">{pkg.purpose}</p>
              </div>
              <span className="w-fit rounded-full border border-white/10 bg-[#141821] px-2.5 py-0.5 text-[11px] font-semibold text-[#E5B85B]">
                {pkg.license}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2>License Texts</h2>
        <p>
          Full license texts for MIT, ISC, and Apache-2.0 packages are available
          in each package&apos;s linked repository above.
        </p>
      </section>
    </LegalPageLayout>
  );
}
