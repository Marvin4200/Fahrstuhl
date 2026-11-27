import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import '@fontsource-variable/inter';
import './globals.css';
import { avatarUrl } from '@/lib/discord.ts';
import { env, inviteUrl, withBase } from '@/lib/env.ts';
import { getDict } from '@/lib/i18n.ts';
import { getSession } from '@/lib/session.ts';
import { setLanguage } from './actions.ts';

export const metadata: Metadata = {
  metadataBase: new URL(env.url.replace(/\/bonk$/, '') || 'https://txxle.de'),
  title: { default: 'Bonk – Discord fun bot', template: '%s · Bonk' },
  description: 'Bonk is a free Discord bot for voice trolls like Elevator and Ghost, with shields and a web dashboard.',
  icons: { icon: withBase('/favicon.svg') },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { d, lang } = await getDict();
  const session = await getSession();
  const linkCls = 'rounded-full px-3 py-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-text';
  return (
    <html lang={lang}>
      <body className="min-h-screen">
        <div className="glow" aria-hidden />
        <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-brand focus:px-3 focus:py-2">{d.nav.skip}</a>
        <header className="sticky top-0 z-10 border-b border-border bg-bg/80 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
            <Link href="/" className="flex shrink-0 items-center gap-2.5 text-lg font-semibold tracking-tight">
              <img src={withBase('/favicon.svg')} alt="" className="h-8 w-8 rounded-lg" />
              Bonk
            </Link>
            <div className="hidden flex-1 justify-center md:flex">
              <nav aria-label="Main" className="flex items-center gap-1 rounded-full border border-border bg-surface/70 p-1 text-sm">
                <Link href="/#features" className={linkCls}>{d.nav.features}</Link>
                <Link href="/commands" className={linkCls}>{d.nav.commands}</Link>
                <Link href="/servers" className={linkCls}>{d.nav.dashboard}</Link>
                <a href={env.supportUrl} className={linkCls} target="_blank" rel="noopener">{d.nav.support}</a>
              </nav>
            </div>
            <div className="ml-auto flex items-center gap-2 text-sm md:ml-0">
              <details className="relative">
                <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-text" aria-label={d.nav.language}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" /></svg>
                  <span className="uppercase">{lang}</span>
                </summary>
                <form action={setLanguage} className="absolute right-0 top-9 z-20 w-40 rounded-xl border border-border bg-surface p-1 shadow-lg">
                  {([['de', 'Deutsch'], ['en', 'English']] as const).map(([l, name]) => (
                    <button key={l} name="lang" value={l} lang={l} aria-current={l === lang ? 'true' : undefined} className={`block w-full rounded-lg px-3 py-2 text-left hover:bg-surface-2 ${l === lang ? 'text-text' : 'text-muted'}`}>
                      {name}
                    </button>
                  ))}
                </form>
              </details>
              {session ? (
                <details className="relative">
                  <summary className="flex cursor-pointer list-none items-center rounded-full border border-border p-0.5 hover:bg-surface-2" aria-label={session.user.global_name ?? session.user.username}>
                    <img src={avatarUrl(session.user)} alt="" className="h-8 w-8 rounded-full" />
                  </summary>
                  <div className="absolute right-0 top-11 z-20 w-48 rounded-xl border border-border bg-surface p-1 shadow-lg">
                    <p className="truncate px-3 py-2 text-xs text-muted">{session.user.global_name ?? session.user.username}</p>
                    <Link href="/servers" className="block rounded-lg px-3 py-2 hover:bg-surface-2">{d.nav.servers}</Link>
                    <a href={withBase('/auth/logout')} className="block rounded-lg px-3 py-2 text-muted hover:bg-surface-2 hover:text-text">{d.nav.logout}</a>
                  </div>
                </details>
              ) : (
                <>
                  <a href={withBase('/auth/login')} className="hidden rounded-full px-3 py-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-text sm:inline">{d.nav.login}</a>
                  <a href={inviteUrl()} className="btn btn-primary hidden whitespace-nowrap px-4 py-1.5 text-sm sm:inline-flex">{d.nav.invite}</a>
                </>
              )}
            </div>
          </div>
        </header>
        <main id="content" className="mx-auto max-w-6xl px-4 py-8">{children}</main>
        <footer className="mt-24 border-t border-border">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm text-muted sm:grid-cols-3">
            <div>
              <p className="flex items-center gap-2 font-semibold text-text">
                <img src={withBase('/favicon.svg')} alt="" className="h-7 w-7 rounded-md" />
                Bonk
              </p>
              <p className="mt-3">{d.nav.tagline}</p>
            </div>
            <nav aria-label={d.nav.product} className="flex flex-col gap-2">
              <p className="font-medium text-text">{d.nav.product}</p>
              <Link href="/#features" className="hover:text-text">{d.nav.features}</Link>
              <Link href="/commands" className="hover:text-text">{d.nav.commands}</Link>
              <Link href="/servers" className="hover:text-text">{d.nav.dashboard}</Link>
              <a href={env.supportUrl} className="hover:text-text" target="_blank" rel="noopener">{d.nav.support}</a>
            </nav>
            <nav aria-label={d.nav.legal} className="flex flex-col gap-2">
              <p className="font-medium text-text">{d.nav.legal}</p>
              <Link href="/privacy" className="hover:text-text">{d.nav.privacy}</Link>
              <Link href="/terms" className="hover:text-text">{d.nav.terms}</Link>
            </nav>
          </div>
          <div className="border-t border-border">
            <div className="mx-auto max-w-6xl px-4 py-4 text-xs text-muted">
              © {new Date().getFullYear()} Bonk · {d.nav.by} <a href="/" className="hover:text-text">txxle.de</a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
