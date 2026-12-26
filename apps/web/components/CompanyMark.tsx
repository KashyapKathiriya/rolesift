import { siGitlab, siCloudflare, siElastic, siMongodb, siDatabricks, siStripe, siFigma, siVercel, siLinear, siPosthog, siSupabase, siZapier, siReplit, siN8n, siRailway, siNotion, siPaytm, siOkta, siRazorpay, siHackerrank, siPlane, siFampay, siCoinbase, siAirbnb, siTemporal } from 'simple-icons';

// Bundled with the app (simple-icons, CC0), so showing a logo makes no request to anyone else.
// The marks belong to their companies and are used only to label that company's own openings.
const LOGOS: Record<string, { path: string; hex: string }> = {
  GitLab: siGitlab,
  Cloudflare: siCloudflare,
  Elastic: siElastic,
  MongoDB: siMongodb,
  Databricks: siDatabricks,
  Stripe: siStripe,
  Figma: siFigma,
  Vercel: siVercel,
  Linear: siLinear,
  PostHog: siPosthog,
  Supabase: siSupabase,
  Zapier: siZapier,
  Replit: siReplit,
  n8n: siN8n,
  Railway: siRailway,
  Notion: siNotion,
  Paytm: siPaytm,
  Okta: siOkta,
  Razorpay: siRazorpay,
  HackerRank: siHackerrank,
  Plane: siPlane,
  FamPay: siFampay,
  Coinbase: siCoinbase,
  Airbnb: siAirbnb,
  Temporal: siTemporal,
};

const initials = (name: string) => {
  const words = name.split(/[\s.]+|(?<=[a-z])(?=[A-Z])/).filter(Boolean);
  return (words.length > 1 ? words[0]!.charAt(0) + words[1]!.charAt(0) : name.charAt(0)).toUpperCase();
};

/** A company's logo where one is bundled, otherwise initials on a colour derived from its name. */
export function CompanyMark({ name, size = 44 }: { name: string; size?: number }) {
  const logo = LOGOS[name];
  if (logo) {
    return (
      <span className="monogram logo" style={{ width: size, height: size }} aria-hidden="true">
        <svg viewBox="0 0 24 24" fill={`#${logo.hex}`}><path d={logo.path} /></svg>
      </span>
    );
  }
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  // Two letters are unreadable in the smallest tile.
  const text = size < 26 ? name.charAt(0).toUpperCase() : initials(name);
  return (
    <span className="monogram" style={{ '--hue': hue, width: size, height: size, fontSize: size * (text.length > 1 ? 0.34 : 0.42) } as React.CSSProperties} aria-hidden="true">
      {text}
    </span>
  );
}
