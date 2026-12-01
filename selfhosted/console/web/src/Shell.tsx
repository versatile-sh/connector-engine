import { useMutation, useQuery } from "@tanstack/react-query";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Footer } from "./Footer";
import type { MessageKey } from "./i18n";
import { useT } from "./i18n/I18nProvider";
import { signOut } from "./mutations";
import { useViewer } from "./people/useViewer";
import { roleBadgeOf } from "./people/viewer";
import { approvalsQuery, sessionQuery } from "./queries";
import { navigate, useLocation } from "./router";
import { Sidebar } from "./shell/Sidebar";
import type { Section } from "./shell/shell";
import { TopStrip } from "./shell/TopStrip";
import { useShell } from "./shell/useShell";
import { BarSlot, HeroSlot } from "./shell/HeroSlot";
import { Notice } from "./ui/Notice";
import { button } from "./ui/styles";

export type { Section } from "./shell/shell";

const OAUTH: Record<string, MessageKey> = {
  connected: "oauth.connected",
  refused: "oauth.refused",
  unknown_state: "oauth.unknown_state",
  issuer_mismatch: "oauth.issuer_mismatch",
  failed: "oauth.failed",
  wrong_user: "oauth.wrong_user",
};

/** The frame of every signed-in page: the site's grid and light, a floating sidebar card (a drawer on a narrow screen, with a strip over the page holding its button), each page's header on the page's ground over the content, and the content alone on an inset raised surface; the header and the surface scroll together while the sidebar stays; an OAuth result floats over the corner; the site's footer closes only the Account page. The sidebar and the strip never remount between pages. */
export function Shell({
  section,
  children,
}: {
  section: Section;
  children: ReactNode;
}) {
  const t = useT();
  const { path, query } = useLocation();
  const waiting = useQuery(approvalsQuery).data?.length ?? 0;
  const user = useQuery(sessionQuery).data?.user;
  const role = roleBadgeOf(useViewer());
  const logout = useMutation(signOut);
  const shell = useShell(`${path}?${query}`);
  const sidebarId = useId();
  const sidebar = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const surface = useRef<HTMLElement>(null);
  const [hero, setHero] = useState<HTMLElement | null>(null);
  const [bar, setBar] = useState<HTMLElement | null>(null);
  const oauth = query.get("oauth");
  const oauthKey = oauth ? OAUTH[oauth] : undefined;
  const shown = useRef(section);
  useLayoutEffect(
    function startEachSectionAtTheTop() {
      const page = surface.current;
      if (!page) return;
      page.scrollTo({ top: 0 });
      if (shown.current === section) return;
      shown.current = section;
      const held = document.activeElement;
      if (!held || held === document.body || sidebar.current?.contains(held))
        page.focus({ preventScroll: true });
    },
    [section],
  );
  useEffect(
    function keepFocusInTheDrawer() {
      if (!shell.drawer) return;
      const root = sidebar.current;
      const opener = menu.current;
      (
        root?.querySelector<HTMLElement>('[aria-current="page"]') ?? root
      )?.focus();
      return () => {
        const held = document.activeElement;
        if (!held || held === document.body || root?.contains(held))
          opener?.focus();
      };
    },
    [shell.drawer],
  );
  return (
    <div data-shell="" className="relative isolate flex h-dvh overflow-hidden">
      <div
        aria-hidden="true"
        className="grid-base2 pointer-events-none absolute inset-x-0 top-0 -z-10 h-[40rem]"
      />
      <div
        aria-hidden="true"
        className="light-beam pointer-events-none absolute inset-x-0 top-0 -z-10 h-[32rem]"
      />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-ink-raised focus:px-3 focus:py-2"
      >
        {t("app.skip")}
      </a>
      <div
        aria-hidden="true"
        onClick={shell.closeDrawer}
        className={`fixed inset-0 z-30 bg-ink-sunken/80 transition-[opacity,visibility] duration-250 ease-(--ease-glide) lg:hidden ${shell.drawer ? "visible opacity-100" : "invisible opacity-0"}`}
      />
      <Sidebar
        id={sidebarId}
        ref={sidebar}
        section={section}
        waiting={waiting}
        user={user}
        role={role}
        rail={shell.rail}
        modal={shell.drawer}
        signingOut={logout.isPending}
        onToggleRail={shell.toggleRail}
        onNavigate={shell.closeDrawer}
        onClose={shell.closeDrawer}
        onSignOut={() => logout.mutate()}
      />
      <div inert={shell.drawer} className="flex min-w-0 flex-1 flex-col">
        <TopStrip
          section={section}
          sidebar={sidebarId}
          drawer={shell.drawer}
          menuRef={menu}
          onOpenMenu={shell.openDrawer}
        />
        <main
          id="main"
          ref={surface}
          tabIndex={-1}
          className="shell-surface flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain [scrollbar-gutter:stable] focus-visible:outline-offset-0"
        >
          <div className="shrink-0 lg:mr-3">
            <div
              key={section}
              ref={setHero}
              className="swap-in mx-auto w-full max-w-7xl px-5 pt-2 pb-6 empty:hidden sm:px-8 lg:px-10 lg:pt-8 lg:pb-5 2xl:px-12"
            />
          </div>
          <div className="vignette-top relative flex flex-1 flex-col border border-line bg-ink-raised max-lg:border-x-0 max-lg:border-b-0 lg:mt-3 lg:mr-3 lg:mb-3 lg:rounded-2xl">
            <div
              key={section}
              ref={setBar}
              className="sticky top-0 z-20 border-b border-line bg-ink-raised empty:hidden lg:rounded-t-[15px]"
            />
            <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-5 pt-8 pb-16 sm:px-8 lg:px-10 lg:pt-10 2xl:px-12">
              {oauth ? (
                <div
                  role="status"
                  className="arrive fixed right-6 bottom-6 z-40 w-[min(28rem,calc(100vw-3rem))] shadow-2xl shadow-black/50"
                >
                  <Notice
                    tone={oauth === "connected" ? "lime" : "amber"}
                    action={
                      <button
                        type="button"
                        className={button({ variant: "quiet", size: "xs" })}
                        onClick={() => navigate(path, { replace: true })}
                      >
                        {t("oauth.dismiss")}
                      </button>
                    }
                  >
                    {oauthKey ? t(oauthKey) : oauth}
                  </Notice>
                </div>
              ) : null}
              <HeroSlot value={hero}>
                <BarSlot value={bar}>
                  <div key={section} className="swap-in flex flex-1 flex-col">
                    {children}
                  </div>
                </BarSlot>
              </HeroSlot>
            </div>
            {section === "account" ? <Footer /> : null}
          </div>
        </main>
      </div>
    </div>
  );
}
