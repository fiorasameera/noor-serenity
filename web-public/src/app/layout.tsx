import type { Metadata } from "next";
import {
  IBM_Plex_Mono,
  Lora,
  Noto_Sans_Arabic,
  Outfit,
  Public_Sans,
} from "next/font/google";
import "./globals.css";
import { MotionModeProvider } from "@/components/motion/MotionModeContext";
import { LenisProvider } from "@/components/motion/LenisProvider";
import { LOCATION_CONTACT, MOSQUE_MOTTO } from "@/data";

const notoSansArabic = Noto_Sans_Arabic({
  weight: ["400", "500", "600", "700"],
  subsets: ["arabic", "latin"],
  variable: "--font-arabic",
  display: "swap",
});

const lora = Lora({
  weight: ["400", "500"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-lora",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  variable: "--font-ibm-mono",
  display: "swap",
});

const outfit = Outfit({
  weight: ["500", "600", "700", "800"],
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

const publicSans = Public_Sans({
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  variable: "--font-public-sans",
  display: "swap",
});

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://masjidroyalcampaka.or.id"
).replace(/\/$/, "");
const isDemo = basePath === "/demo";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  alternates: { canonical: basePath || "/" },
  ...(isDemo ? { robots: { index: false, follow: false } } : {}),
  title: "Masjid Jami Royal Campaka — Berdampak, Berdaya, dan Melayani Umat",
  description:
    "Portal resmi Masjid Jami Royal Campaka, Kec. Campaka, Kab. Purwakarta, Jawa Barat. Jadwal sholat WIB, transparansi kas & aset, kajian, TPA Al Uswah, UPZ BAZNAS, Serambi Royal, serta layanan umat.",
  keywords: [
    "Masjid Jami Royal Campaka",
    "Masjid Purwakarta",
    "Royal Campaka",
    "Jadwal Sholat Campaka",
    "DKM Royal Campaka",
    "TPA Al Uswah",
    "Serambi Royal",
  ],
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: basePath || "/",
    siteName: LOCATION_CONTACT.mosqueName,
    title: `${LOCATION_CONTACT.mosqueName} — ${MOSQUE_MOTTO.meaning}`,
    description:
      "Pusat ibadah, pendidikan Al-Qur'an, transparansi amanah, pemberdayaan UMKM Serambi Royal, dan layanan sosial warga Purwakarta.",
    images: [
      {
        url: `${basePath}/images/hero-masjid.png`,
        width: 1200,
        height: 630,
        alt: "Fasad arsitektur Masjid Jami Royal Campaka Purwakarta",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${LOCATION_CONTACT.mosqueName} — ${MOSQUE_MOTTO.meaning}`,
    description:
      "Jadwal sholat WIB, transparansi keuangan, kajian, TPA Al Uswah, komunitas Islami & layanan umat.",
    images: [`${basePath}/images/hero-masjid.png`],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const mosqueJsonLd = {
    "@context": "https://schema.org",
    "@type": "Mosque",
    name: LOCATION_CONTACT.mosqueName,
    description: MOSQUE_MOTTO.meaning,
    address: {
      "@type": "PostalAddress",
      streetAddress: LOCATION_CONTACT.addressLine1,
      addressLocality: "Campaka, Purwakarta",
      addressRegion: "Jawa Barat",
      postalCode: "41181",
      addressCountry: "ID",
    },
    email: LOCATION_CONTACT.email,
    sameAs: [LOCATION_CONTACT.instagramUrl],
  };

  return (
    <html
      lang="id"
      className={`${notoSansArabic.variable} ${lora.variable} ${ibmPlexMono.variable} ${outfit.variable} ${publicSans.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh bg-emerald-deep text-limestone antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(mosqueJsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <MotionModeProvider>
          <LenisProvider>{children}</LenisProvider>
        </MotionModeProvider>
      </body>
    </html>
  );
}
