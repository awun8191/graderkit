import { ApiStatus } from "@/components/app/api-status";

const DOCS = [
  { href: "https://github.com/awun8191/graderkit/blob/main/docs/plan.md", label: "Plan" },
  { href: "https://github.com/awun8191/graderkit/blob/main/docs/erd.md", label: "ERD" },
  { href: "https://github.com/awun8191/graderkit/blob/main/docs/openapi.yaml", label: "API" },
  {
    href: "https://github.com/awun8191/graderkit/blob/main/docs/design-guide.md",
    label: "Design",
  },
];

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-hairline">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between px-6">
          <span className="font-mono text-[15px] font-medium tracking-[0.06em]">
            graderkit<span className="text-accent">.</span>
          </span>
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
            Spec / V0.1
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col justify-center px-6 py-24">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-accent">
          Local LLM evaluation
        </p>
        <h1 className="mt-5 max-w-[15ch] text-[clamp(3rem,7vw,5.75rem)] font-bold leading-[0.95] tracking-[-0.03em] text-balance">
          Score AI answers against your own rules.
        </h1>
        <p className="mt-8 max-w-[62ch] text-[17px] leading-[1.6] text-ink-soft">
          GraderKit keeps your dataset, rubrics and scores on one machine. Add a provider key,
          import a CSV, and run a judge model against your system instructions.
        </p>

        <nav aria-label="Documents" className="mt-12 flex flex-wrap gap-x-8 gap-y-3">
          {DOCS.map((doc) => (
            <a
              key={doc.label}
              href={doc.href}
              className="border-b border-transparent font-mono text-[12px] uppercase tracking-[0.12em] text-ink transition-colors duration-150 ease-ui hover:border-accent hover:text-accent"
            >
              {doc.label}
            </a>
          ))}
        </nav>
      </main>

      <footer className="border-t border-hairline">
        <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-3 px-6 py-4">
          <ApiStatus />
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
            MIT / Python 3.14 / Next.js 16
          </p>
        </div>
      </footer>
    </div>
  );
}
