import type { ReactNode } from 'react';

/** Gemeinsame Huelle fuer Datenschutz und Nutzungsbedingungen. */
export function LegalPage({ title, updated, note, children }: { title: string; updated: string; note?: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-muted">{updated}</p>
      {note && <p className="mt-4 rounded-lg border border-border bg-surface px-4 py-2 text-sm text-muted">{note}</p>}
      <div className="mt-8 space-y-4 text-muted [&_a]:text-brand-light [&_a]:underline [&_code]:rounded [&_code]:bg-surface-2 [&_code]:px-1.5 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-text [&_h3]:mt-6 [&_h3]:font-semibold [&_h3]:text-text [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-text">
        {children}
      </div>
    </article>
  );
}
