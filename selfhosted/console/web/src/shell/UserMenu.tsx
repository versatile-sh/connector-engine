import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import type { Role, SessionUser } from "../api";
import { useT } from "../i18n/I18nProvider";
import { LanguageSwitch } from "../LanguageSwitch";
import { ThemeSwitch } from "../ThemeSwitch";
import { navigate } from "../router";
import { Icon } from "../ui/Icon";
import { place, within } from "../ui/popup";
import { PRESS, TOUCH } from "../ui/styles";
import { initialOf } from "./shell";

type UserMenuProps = {
  user: SessionUser | undefined;
  role: Role | undefined;
  rail: boolean;
  signingOut: boolean;
  onSignOut(): void;
  onNavigate(): void;
};

const ITEM = `relative flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm text-muted hover:bg-paper/10 hover:text-paper focus-visible:bg-paper/10 focus-visible:text-paper disabled:opacity-50 ${TOUCH} ${PRESS}`;

/** The signed-in user at the foot of the sidebar: a round mark with their name and role, opening a small panel with Account and Sign out under the language and the theme. It closes on Escape, giving focus back to its button, and on a press or focus outside it. */
export function UserMenu({
  user,
  role,
  rail,
  signingOut,
  onSignOut,
  onNavigate,
}: UserMenuProps) {
  const t = useT();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const name = user?.username ?? t("nav.account");

  const show = () => {
    const list = popup.current;
    const button = trigger.current;
    if (!list || !button) return;
    list.showPopover();
    place(list, button);
    setOpen(true);
    list.querySelector<HTMLElement>("a")?.focus();
  };
  const hide = () => {
    popup.current?.hidePopover();
    setOpen(false);
  };
  const close = () => {
    hide();
    trigger.current?.focus();
  };

  const dismiss = useEffectEvent((event: Event) => {
    if (!within(event.target, popup.current, trigger.current)) hide();
  });
  const resize = useEffectEvent(() => hide());
  useEffect(
    function closeOnOutsideActivity() {
      if (!open) return;
      const controller = new AbortController();
      const signal = controller.signal;
      document.addEventListener("pointerdown", dismiss, {
        capture: true,
        signal,
      });
      document.addEventListener("focusin", dismiss, { signal });
      window.addEventListener("resize", resize, { signal });
      return () => controller.abort();
    },
    [open],
  );

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label={t("shell.userMenu", { name })}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => (open ? close() : show())}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !open) return;
          event.preventDefault();
          close();
        }}
        className={`group/user relative flex h-12 w-full items-center gap-3 rounded-xl px-1.5 text-left hover:bg-paper/[0.06] aria-expanded:bg-paper/[0.06] group-data-rail/side:justify-center group-data-rail/side:px-0 ${TOUCH} ${PRESS}`}
      >
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-[0.7rem] bg-linear-to-br from-paper/20 to-paper/[0.04] text-sm font-semibold text-paper ring-1 ring-paper/15 ring-inset"
        >
          {initialOf(name)}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 transition-opacity duration-250 group-data-rail/side:hidden">
          <span
            className="truncate text-sm leading-tight font-medium text-paper"
            translate="no"
          >
            {name}
          </span>
          {role ? (
            <span
              title={t("shell.role")}
              className="truncate text-xs leading-tight text-muted"
            >
              {t(`role.${role}`)}
            </span>
          ) : null}
        </span>
        <Icon
          name="chevron"
          className="size-4 text-muted transition-[rotate,opacity] duration-250 ease-(--ease-glide) group-hover/user:text-paper group-aria-expanded/user:rotate-180 group-data-rail/side:hidden"
        />
      </button>
      <div
        ref={popup}
        id={id}
        popover="manual"
        role="group"
        aria-label={t("shell.userMenu", { name })}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          close();
        }}
        className="select-list vignette-top inset-auto m-0 w-60 max-w-80 flex-col gap-0.5 overflow-hidden rounded-xl border border-line-strong bg-ink-raised p-1 text-paper shadow-xl shadow-black/40 open:flex max-sm:inset-x-2 max-sm:bottom-2 max-sm:w-auto max-sm:max-w-none max-sm:rounded-2xl max-sm:backdrop:bg-ink-sunken/60 sm:top-(--select-top) sm:bottom-(--select-bottom) sm:left-(--select-left) sm:max-h-[min(20rem,var(--select-room,20rem))] sm:w-(--select-width)"
      >
        <div className="flex flex-col gap-2 border-b border-line px-2.5 pt-2 pb-2.5">
          {rail ? (
            <p
              className="truncate text-sm font-medium text-paper"
              translate="no"
            >
              {name}
            </p>
          ) : null}
          <div className="flex items-center gap-1.5">
            <LanguageSwitch className="flex-1" />
            <ThemeSwitch />
          </div>
        </div>
        <a
          href="/account"
          className={ITEM}
          onClick={(event) => {
            if (
              event.button !== 0 ||
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            )
              return;
            event.preventDefault();
            hide();
            navigate("/account");
            onNavigate();
          }}
        >
          <Icon name="user" className="size-4" />
          {t("nav.account")}
        </a>
        <button
          type="button"
          disabled={signingOut}
          className={ITEM}
          onClick={onSignOut}
        >
          <Icon name="logout" className="size-4" />
          {t("shell.signOut")}
        </button>
      </div>
    </>
  );
}
