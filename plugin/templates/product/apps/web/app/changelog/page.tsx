import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { site } from "@/lib/site";

export const metadata = { title: "What's new" };
export const dynamic = "force-static";

// Read from the repo's CHANGELOG.md when the site is built, so release notes are written once ("release it" writes them).
type Release = { title: string; items: string[] };

function releases(): Release[] {
  const file = [join(process.cwd(), "../../CHANGELOG.md"), join(process.cwd(), "CHANGELOG.md")].find((f) => existsSync(f));
  if (!file) return [];
  const out: Release[] = [];
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const heading = line.match(/^##\s+(.+)/);
    const item = line.match(/^\s*[-*]\s+(.+)/);
    if (heading) out.push({ title: heading[1].trim(), items: [] });
    else if (item && out.length) out[out.length - 1].items.push(item[1].replace(/\*\*|`/g, "").trim());
  }
  return out.filter((r) => r.items.length && !/^unreleased$/i.test(r.title));
}

export default function ChangelogPage() {
  const list = releases();
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-semibold">What&rsquo;s new</h1>
      <p className="mt-4 text-neutral-600">Changes to {site.name}, newest first.</p>
      {list.length === 0 && <p className="mt-8">There are no releases yet.</p>}
      {list.map((r) => (
        <section key={r.title} className="mt-8">
          <h2 className="text-lg font-semibold">{r.title}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {r.items.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
