import Link from "next/link";
import type { ReactNode } from "react";

export function SitePage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-lg px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <p className="eyebrow">Open String</p>
      <h1 className="font-display mt-2 text-4xl leading-none">{title}</h1>
      <div className="mt-6 space-y-4 text-[15px] leading-7 text-muted">{children}</div>
      <p className="mt-10">
        <Link href="/" className="text-sm font-semibold text-amber">
          Back to Open String
        </Link>
      </p>
    </main>
  );
}
