import { contactLine, site } from "@/lib/site";

export const metadata = { title: "Terms of service" };

// A standard starting point, not legal advice. "Write the legal pages" (/founder:legal docs) matches it to the
// product's real payments, data and regions; have it reviewed before taking payments, then set site.legalReviewed.
export default function TermsPage() {
  const law = site.jurisdiction ? `the laws of ${site.jurisdiction}` : `the laws of the country where ${site.operator} is established`;
  return (
    <main className="mx-auto max-w-2xl p-8 prose">
      <h1>Terms of service</h1>
      <p>Last updated: {site.lastUpdated}</p>
      {!site.legalReviewed && <p><strong>Draft: these terms have not yet been reviewed.</strong></p>}

      <h2>1. Agreement</h2>
      <p>
        These terms govern your use of {site.name}, provided by {site.operator} (&ldquo;we&rdquo;, &ldquo;us&rdquo;). By creating an
        account or using {site.name}, you agree to them. If you use {site.name} for an organisation, you confirm that you may
        accept these terms on its behalf.
      </p>

      <h2>2. Your account</h2>
      <ul>
        <li>You must be at least 16 years old, or the age of digital consent where you live if that is higher.</li>
        <li>Provide accurate information and keep your sign-in details secure.</li>
        <li>You are responsible for activity under your account. Tell us promptly if you suspect unauthorised use.</li>
      </ul>

      <h2>3. Acceptable use</h2>
      <p>You must not:</p>
      <ul>
        <li>break the law, or infringe the rights of others;</li>
        <li>attempt to access accounts or data that are not yours, or to bypass security or usage limits;</li>
        <li>disrupt the service, or send malware, spam or automated traffic beyond normal use;</li>
        <li>resell or copy the service without our written permission.</li>
      </ul>

      <h2>4. Your content</h2>
      <p>
        You keep ownership of the content you add. You grant us a limited licence to store and process it only to provide
        {" "}{site.name} to you. You are responsible for having the right to add it.
      </p>

      <h2>5. Paid plans</h2>
      <ul>
        <li>Paid plans are billed in advance through our payment provider, Stripe, and renew automatically until cancelled.</li>
        <li>You may cancel at any time. Cancellation takes effect at the end of the current billing period.</li>
        <li>Refunds are given where the law requires, or where stated at the time of purchase.</li>
        <li>We give at least 30 days&rsquo; notice of any price change, which applies from your next billing period.</li>
      </ul>

      <h2>6. Changes to the service</h2>
      <p>
        We may change, add or remove features. We aim to keep {site.name} available and reliable, but we do not guarantee
        uninterrupted service.
      </p>

      <h2>7. Ending your use</h2>
      <p>
        You may close your account at any time from your account settings. We may suspend or close an account that breaches
        these terms, and will tell you why unless the law prevents it. After closure, your data is deleted as described in
        our <a href="/privacy">privacy policy</a>.
      </p>

      <h2>8. Disclaimer and liability</h2>
      <p>
        To the extent the law allows, {site.name} is provided &ldquo;as is&rdquo;. We are not liable for indirect or consequential
        losses, and our total liability for any claim is limited to the amount you paid us in the 12 months before it.
        Nothing in these terms limits liability that cannot be limited by law, or your rights as a consumer.
      </p>

      <h2>9. Changes to these terms</h2>
      <p>
        We will notify you of material changes by email or in the product at least 30 days before they take effect.
        Continuing to use {site.name} after that date means you accept the updated terms.
      </p>

      <h2>10. Governing law</h2>
      <p>These terms are governed by {law}, unless the law where you live gives you the right to rely on its own.</p>

      <h2>11. Contact</h2>
      <p>For questions about these terms, {contactLine}.</p>
    </main>
  );
}
