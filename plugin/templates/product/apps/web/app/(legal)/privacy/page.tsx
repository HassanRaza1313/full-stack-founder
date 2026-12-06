import { contactLine, site } from "@/lib/site";

export const metadata = { title: "Privacy policy" };

// A standard starting point, not legal advice. "Write the legal pages" (/founder:legal docs) matches it to the data the
// product really collects and the services it really uses; have it reviewed before launch, then set site.legalReviewed.
export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl p-8 prose">
      <h1>Privacy policy</h1>
      <p>Last updated: {site.lastUpdated}</p>
      {!site.legalReviewed && <p><strong>Draft: this policy has not yet been reviewed.</strong></p>}

      <h2>Who we are</h2>
      <p>{site.name} is provided by {site.operator}, which is responsible for your personal data under this policy.</p>

      <h2>What we collect</h2>
      <ul>
        {/* founder:auth { */}
        <li><strong>Account details:</strong> your email address, name and sign-in method.</li>
        {/* founder:} */}
        {/* founder:db { */}
        <li><strong>Your content:</strong> what you create or upload in {site.name}.</li>
        {/* founder:} */}
        {/* founder:!db { */}
        <li><strong>Your content:</strong> what you enter in {site.name} stays in your browser, on your device. We don't receive it.</li>
        {/* founder:} */}
        {/* founder:analytics { */}
        <li><strong>Usage and device data:</strong> pages visited, actions taken, browser type and IP address.</li>
        {/* founder:} */}
        {/* founder:!analytics { */}
        <li><strong>Request data:</strong> our host keeps standard request logs (such as IP address and browser type) for a short time, to run the service and keep it secure.</li>
        {/* founder:} */}
        {/* founder:db { */}
        <li><strong>Feedback you send:</strong> your message, the page you sent it from, your browser type and, if you give it, your email address.</li>
        {/* founder:} */}
        {/* founder:payments { */}
        <li><strong>Payment details:</strong> handled by Stripe. We do not see or store your full card number.</li>
        {/* founder:} */}
      </ul>

      <h2>Why we use it</h2>
      <ul>
        {/* founder:auth { */}
        <li>To provide {site.name} and your account (performance of our contract with you).</li>
        {/* founder:} */}
        {/* founder:!auth { */}
        <li>To provide {site.name} (performance of our contract with you).</li>
        {/* founder:} */}
        <li>To keep the service secure, prevent abuse and fix errors (our legitimate interests).</li>
        {/* founder:analytics { */}
        <li>To understand and improve how {site.name} is used (our legitimate interests, or your consent where required).</li>
        {/* founder:} */}
        {/* founder:payments { */}
        <li>To process payments and keep the records the law requires (legal obligation).</li>
        {/* founder:} */}
      </ul>
      <p>We do not sell your personal data or use it for advertising.</p>

      <h2>Who processes it</h2>
      <p>We share data only with the service providers that run {site.name} for us, under data-processing agreements:</p>
      <ul>
        {site.processors.map((p) => (
          <li key={p.name}>{p.name}: {p.purpose}</li>
        ))}
      </ul>
      <p>Some providers process data outside your country, under safeguards such as the EU Standard Contractual Clauses.</p>

      <h2>How long we keep it</h2>
      {/* founder:auth { */}
      <p>
        We keep your data while your account is open. When you delete your account, we delete your personal data within
        30 days, apart from billing records we must keep by law. Copies in backups are removed when those backups expire.
      </p>
      {/* founder:} */}
      {/* founder:!auth { */}
      <p>
        We keep your data only as long as we need it to provide {site.name}, apart from records we must keep by law.
        Copies in backups are removed when those backups expire.
      </p>
      {/* founder:} */}

      <h2>Cookies</h2>
      <p>
        {/* founder:auth { */}
        We use cookies that are necessary to keep you signed in.
        {/* founder:} */}
        {/* founder:!auth,!analytics { */}
        {site.name} doesn&apos;t set cookies.
        {/* founder:} */}
        {/* founder:!auth,analytics { */}
        We use only the cookies {site.name} needs to work.
        {/* founder:} */}
        {/* founder:analytics { */}
        Analytics cookies are used only with your consent where the law requires it.
        {/* founder:} */}
      </p>

      <h2>Your rights</h2>
      <p>
        {/* founder:auth { */}
        You may access, correct, export or delete your data, and delete your account, from your account settings.
        {/* founder:} */}
        {/* founder:!auth { */}
        You may ask us to access, correct, export or delete your data, using the contact details below.
        {/* founder:} */}
        You may also object to or restrict certain uses, and complain to your data protection authority.
      </p>

      <h2>Children</h2>
      <p>{site.name} is not intended for anyone under 16, and we do not knowingly collect their data.</p>

      <h2>Changes and contact</h2>
      <p>
        We will notify you of material changes to this policy by email or in the product. For privacy questions or
        requests, {contactLine}.
      </p>
    </main>
  );
}
