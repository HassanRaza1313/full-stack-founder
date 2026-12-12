import { serverEnv } from "@repo/shared"; // founder:db
import { FeedbackForm } from "@/components/feedback-form"; // founder:db
import { contactLine, site } from "@/lib/site";

export const metadata = { title: "Help" };

// The common tasks (accounts, plans, your data) of the parts this product has. Build adds the product's own top tasks first, from
// product/discovery/04-product/user-journey.md, and keeps each answer to the steps a user actually follows.
const topics: { title: string; steps: string[] }[] = [
  // founder:auth {
  {
    title: "Create an account",
    steps: [
      "Select Sign up and enter your email address, or continue with Google.",
      "Open the confirmation email and select the link to activate your account.",
    ],
  },
  {
    title: "Reset your password",
    steps: [
      "On the sign-in page, select Forgot password and enter your email address.",
      "Follow the link in the email to choose a new password.",
    ],
  },
  // founder:}
  // founder:payments {
  {
    title: "Manage a paid plan",
    steps: [
      "Open Account settings, then Billing, to upgrade, change your payment method or download invoices.",
      "Cancelling takes effect at the end of the current billing period.",
    ],
  },
  // founder:}
  // founder:auth {
  {
    title: "Export or delete your data",
    steps: [
      "Open Account settings to download a copy of your data.",
      "Select Delete account to close your account and delete your data, as described in the privacy policy.",
    ],
  },
  // founder:}
];

// founder:db {
// The form needs somewhere to save messages: without the database settings it would fail on every message, so the
// section then offers the contact line alone.
const feedbackOn = Boolean(serverEnv().NEXT_PUBLIC_SUPABASE_URL && serverEnv().SUPABASE_SERVICE_ROLE_KEY);
// founder:}

export default function HelpPage() {
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-semibold">Help</h1>
      <p className="mt-4 text-neutral-600">Answers to the most common questions about {site.name}.</p>
      {topics.map((t) => (
        <section key={t.title} className="mt-8">
          <h2 className="text-lg font-semibold">{t.title}</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            {t.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </section>
      ))}
      <section id="feedback" className="mt-12 border-t pt-8">
        <h2 className="text-lg font-semibold">Send feedback</h2>
        <p className="mt-2 text-neutral-600">A problem, an idea or a question. To reach us directly, {contactLine}.</p>
        {/* founder:db { */}
        {feedbackOn && (
          <div className="mt-4">
            <FeedbackForm />
          </div>
        )}
        {/* founder:} */}
      </section>
    </main>
  );
}
