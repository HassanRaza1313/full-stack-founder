// The product's public details, shared by the help, changelog, privacy and terms pages.
// Product setup fills the name, operator and date. The legal pages show a draft notice until `legalReviewed` is true:
// set it only after "write the legal pages" has matched them to the product and someone has reviewed them.
export const site = {
  name: "{{NAME}}",
  operator: "{{OWNER_NAME}}",
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "",
  jurisdiction: "", // for example "England and Wales"; empty means the operator's home country
  lastUpdated: "{{DATE}}",
  legalReviewed: false,
  // Keep only the services the product really uses.
  processors: [
    { name: "Supabase", purpose: "database, sign-in and file storage" },
    { name: "Cloudflare", purpose: "hosting and bot protection (Turnstile)" },
    { name: "Stripe", purpose: "payments and invoices" },
    { name: "Resend", purpose: "account and service emails" },
    { name: "Sentry", purpose: "error reports" },
    { name: "PostHog", purpose: "product analytics" },
    { name: "Upstash", purpose: "rate limiting" },
  ],
};

export const contactLine = site.contactEmail
  ? `email ${site.contactEmail}`
  : "use the contact details published on this website";
