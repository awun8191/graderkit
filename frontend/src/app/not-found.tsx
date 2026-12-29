import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-col gap-6">
      <div className="border-b border-hairline pb-6">
        <p className="font-mono text-[11px] uppercase leading-[1.4] tracking-[0.14em] text-accent">
          Not found
        </p>
        <h1 className="mt-2 text-[32px] font-bold leading-[1.05] tracking-[-0.02em] text-ink">
          This page does not exist.
        </h1>
        <p className="mt-2 max-w-[68ch] text-[15px] leading-[1.6] text-ink-soft">
          Check the address or return to the project list.
        </p>
      </div>
      <div>
        <Link
          href="/projects"
          className="inline-flex h-9 items-center rounded-lg bg-accent px-4 font-mono text-[12px] uppercase tracking-[0.12em] text-canvas transition-colors duration-150 ease-ui hover:bg-accent-bright"
        >
          View projects
        </Link>
      </div>
    </div>
  );
}
