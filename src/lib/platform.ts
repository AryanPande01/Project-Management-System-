/**
 * ============================================================================
 * DEPLOYMENT PLATFORM DETECTION  (feature L2)
 * ----------------------------------------------------------------------------
 * Infers the hosting platform of a deployed URL from its hostname so the UI can
 * show a provider badge (Vercel / Render / Railway / …). Pure, dependency-free,
 * and never throws — an unrecognized or invalid URL simply returns null.
 * ============================================================================
 */

export interface DetectedPlatform {
  name: string;
  /** Hex color for the badge dot — the platform's brand-ish accent. */
  color: string;
}

// Ordered most-specific first. Matched as hostname suffixes.
const RULES: { suffix: string; platform: DetectedPlatform }[] = [
  { suffix: "vercel.app", platform: { name: "Vercel", color: "#000000" } },
  { suffix: "onrender.com", platform: { name: "Render", color: "#46e3b7" } },
  { suffix: "up.railway.app", platform: { name: "Railway", color: "#9333ea" } },
  { suffix: "railway.app", platform: { name: "Railway", color: "#9333ea" } },
  { suffix: "netlify.app", platform: { name: "Netlify", color: "#00c7b7" } },
  { suffix: "fly.dev", platform: { name: "Fly.io", color: "#7b3fe4" } },
  { suffix: "herokuapp.com", platform: { name: "Heroku", color: "#79589f" } },
  { suffix: "pages.dev", platform: { name: "Cloudflare", color: "#f6821f" } },
  { suffix: "github.io", platform: { name: "GitHub Pages", color: "#24292f" } },
  { suffix: "deno.dev", platform: { name: "Deno Deploy", color: "#70ffaf" } },
  { suffix: "web.app", platform: { name: "Firebase", color: "#ffca28" } },
  { suffix: "firebaseapp.com", platform: { name: "Firebase", color: "#ffca28" } },
  { suffix: "surge.sh", platform: { name: "Surge", color: "#eeeeee" } },
  { suffix: "azurewebsites.net", platform: { name: "Azure", color: "#0078d4" } },
  { suffix: "amazonaws.com", platform: { name: "AWS", color: "#ff9900" } },
];

/** Detect the hosting platform of a URL, or null if unknown/invalid. */
export function detectPlatform(url: string | null | undefined): DetectedPlatform | null {
  if (!url) return null;
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  for (const { suffix, platform } of RULES) {
    if (host === suffix || host.endsWith(`.${suffix}`)) return platform;
  }
  return null;
}
