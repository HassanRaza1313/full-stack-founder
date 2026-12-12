import { serverEnv } from "@repo/shared";

const env = serverEnv();

// The product's public details, shared by the help, changelog, privacy and terms pages.
// Product setup fills the name, operator and date. The legal pages show a draft notice until `legalReviewed` is true:
// set it only after "write the legal pages" has matched them to the product and someone has reviewed them.
export const site = {
  name: "{{NAME}}",
  // Shown in search results and link previews. The launch check writes it from the plan's promise.
  description: "",
  url: env.APP_URL,
  operator: "{{OWNER_NAME}}",
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "",
  jurisdiction: "", // for example "England and Wales"; empty means the operator's home country
  lastUpdated: "{{DATE}}",
  legalReviewed: false,
  // Keep only the services the product really uses.
  processors: [
    { name: "Supabase", purpose: "database, sign-in and file storage" }, // founder:db,auth
    { name: "Supabase", purpose: "database and file storage" }, // founder:db,!auth
    { name: "Cloudflare", purpose: "hosting and bot protection (Turnstile)" }, // founder:captcha
    { name: "Cloudflare", purpose: "hosting" }, // founder:!captcha
    { name: "Stripe", purpose: "payments and invoices" }, // founder:payments
    { name: "Resend", purpose: "account and service emails" }, // founder:email
    ...(env.SENTRY_DSN ? [{ name: "Sentry", purpose: "error reports" }] : []), // listed only once error reports are on
    { name: "PostHog", purpose: "product analytics" }, // founder:analytics
    { name: "Upstash", purpose: "rate limiting" }, // founder:ratelimit
  ],
};

export const contactLine = site.contactEmail
  ? `email ${site.contactEmail}`
  : "use the contact details published on this website";
