import type { Metadata, Viewport } from "next";
import { STIX_Two_Text } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { identity } from "@/lib/content";

/* One typeface for words, in two widths: Zalando Sans, cut down to what the site
 * uses by scripts/cut-font.py. STIX Two Text was drawn for mathematics, and
 * sets nothing else. */
const sans = localFont({
  src: "./fonts/ring-sans.woff2",
  weight: "400 600",
  declarations: [{ prop: "font-stretch", value: "100% 112.5%" }],
  display: "swap",
  adjustFontFallback: false, // globals.css has closer stand-ins, one for each width
  variable: "--font-words",
});

const math = STIX_Two_Text({
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-stix",
});

const SITE_TITLE = "Wei Chen · the math under the machine";
const SITE_DESCRIPTION =
  "Wei Chen studies physics and mathematics at Wabash College, then computer science at Columbia, with research in zero-field NMR, generative models and number theory.";

/* schema.org Person, so search engines can tell this Wei Chen apart from
 * the many others and tie the site to the GitHub and LinkedIn profiles. */
const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: identity.name,
  url: identity.siteUrl,
  email: `mailto:${identity.email}`,
  description: SITE_DESCRIPTION,
  affiliation: {
    "@type": "CollegeOrUniversity",
    name: "Wabash College",
    url: "https://www.wabash.edu",
  },
  alumniOf: [
    { "@type": "CollegeOrUniversity", name: "Wabash College" },
    { "@type": "CollegeOrUniversity", name: "Munster Technological University" },
  ],
  knowsAbout: [
    "Machine learning",
    "Zero-field NMR",
    "Number theory",
    "Quantum computing",
  ],
  knowsLanguage: ["en", "zh", "yue"],
  sameAs: [identity.github, identity.linkedin],
};

export const metadata: Metadata = {
  metadataBase: new URL(identity.siteUrl),
  title: { default: SITE_TITLE, template: "%s · Wei Chen" },
  description: SITE_DESCRIPTION,
  applicationName: "Wei Chen",
  authors: [{ name: "Wei Chen", url: identity.siteUrl }],
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: identity.siteUrl,
    siteName: "Wei Chen",
    locale: "en_US",
    type: "website",
  },
  // The share image comes from app/opengraph-image.png and
  // app/twitter-image.png (see scripts/make-og-image.mts).
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  // Every page opens on black, in both themes.
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
};

/* Set the theme, and how much moves, before the first paint: a saved choice, else the system's. */
const SETTINGS_SCRIPT = `(function(){var d=document.documentElement;d.classList.add('js');function set(name,on,off,query){var v;try{v=localStorage.getItem(name)}catch(e){}if(v!==on&&v!==off)v=matchMedia(query).matches?on:off;d.setAttribute('data-'+name,v)}set('theme','dark','light','(prefers-color-scheme: dark)');set('motion','less','full','(prefers-reduced-motion: reduce)')})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${sans.variable} ${math.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: SETTINGS_SCRIPT }} />
      </head>
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <SiteFooter />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(personJsonLd).replace(/</g, "\\u003c"),
          }}
        />
      </body>
    </html>
  );
}
