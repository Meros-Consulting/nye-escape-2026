export const APP_CONFIG = {
  name: "NYE Escape 2026",
  shortName: "NYE Escape",
  supportEmail:
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "support@nyeescape.app",
  legalEntity:
    process.env.NEXT_PUBLIC_LEGAL_ENTITY?.trim() || "NYE Escape",
  legalLastUpdated: "December 15, 2026",
  routes: {
    privacy: "/privacy",
    terms: "/terms",
    support: "/support",
    accountDeletion: "/account-deletion",
    licenses: "/licenses",
  },
} as const;

export interface OpenSourcePackage {
  name: string;
  license: string;
  url: string;
  purpose: string;
}

export const OPEN_SOURCE_PACKAGES: readonly OpenSourcePackage[] = [
  {
    name: "Next.js",
    license: "MIT",
    url: "https://github.com/vercel/next.js",
    purpose: "React framework and server-side routing",
  },
  {
    name: "React & React DOM",
    license: "MIT",
    url: "https://github.com/facebook/react",
    purpose: "User interface rendering",
  },
  {
    name: "Tailwind CSS",
    license: "MIT",
    url: "https://github.com/tailwindlabs/tailwindcss",
    purpose: "Utility-first styling",
  },
  {
    name: "Lucide React",
    license: "ISC",
    url: "https://github.com/lucide-icons/lucide",
    purpose: "Vector icons",
  },
  {
    name: "Three.js",
    license: "MIT",
    url: "https://github.com/mrdoob/three.js",
    purpose: "3D and AR rendering",
  },
  {
    name: "jsQR",
    license: "Apache-2.0",
    url: "https://github.com/cozmo/jsQR",
    purpose: "In-browser QR code scanning",
  },
  {
    name: "qrcode",
    license: "MIT",
    url: "https://github.com/soldair/node-qrcode",
    purpose: "Printable poster and lobby QR code generation",
  },
  {
    name: "@supabase/supabase-js & @supabase/ssr",
    license: "MIT",
    url: "https://github.com/supabase/supabase-js",
    purpose: "Database, realtime sync, storage, and host authentication",
  },
  {
    name: "@google/genai",
    license: "Apache-2.0",
    url: "https://github.com/googleapis/js-genai",
    purpose: "Gemini AI puzzle generation and gameplay nudges",
  },
  {
    name: "Zod",
    license: "MIT",
    url: "https://github.com/colinhacks/zod",
    purpose: "Runtime schema validation",
  },
];
