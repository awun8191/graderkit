import Link from "next/link";

export function Wordmark({ onClick }: { onClick?: () => void }) {
  return (
    <Link
      href="/"
      onClick={onClick}
      className="inline-flex items-baseline font-mono text-[15px] font-medium leading-none tracking-[0.06em] text-ink"
    >
      graderkit<span className="text-accent">.</span>
    </Link>
  );
}
