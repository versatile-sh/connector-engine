import type { MouseEvent, ReactNode } from "react";
import { ConnectorIcon } from "../connectors/ConnectorIcon";
import { useT } from "../i18n/I18nProvider";
import { openLink } from "../router";
import { Icon } from "../ui/Icon";
import { LIT_CARD, SKELETON_LINE, SURFACE } from "../ui/styles";

/** Where a card leads: the in-console review of the entry, the installed item, or the hub page for a viewer who may not add it. */
export type CardTarget = { kind: "review" | "installed"; href: string } | { kind: "hub"; href: string };

type CardProps = { title: string; subtitle: string; description?: string; icon?: string; target: CardTarget; compact?: boolean; children?: ReactNode };

function Action({ target, title }: { target: CardTarget; title: string }) {
  const t = useT();
  if (target.kind === "installed") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-muted">
        <Icon name="check" className="size-3.5 text-lime" />
        {t("discover.installed")}
      </span>
    );
  }
  if (target.kind === "hub") return <Icon name="external" className="mt-1 size-4 shrink-0 text-muted transition-colors duration-250 group-hover:text-paper" />;
  return (
    <span
      aria-hidden="true"
      title={t("discover.add", { title })}
      className="grid size-8 shrink-0 place-items-center rounded-full border border-line-strong text-muted transition-[color,border-color,background-color,rotate] duration-250 ease-glide group-hover:rotate-90 group-hover:border-paper/50 group-hover:bg-paper/10 group-hover:text-paper"
    >
      <Icon name="plus" className="size-4" />
    </span>
  );
}

/** One catalog entry as a card with the site's anatomy: logo, name, owner, summary, facts at the foot; the whole card opens its review in the console, or the installed item once it is added. */
export function CatalogCard({ title, subtitle, description, icon, target, compact = false, children }: CardProps) {
  const t = useT();
  const external = target.kind === "hub";
  const label = target.kind === "installed" ? t("discover.openInstalled", { title }) : target.kind === "review" ? t("discover.add", { title }) : title;
  const onClick = external ? undefined : (event: MouseEvent) => openLink(target.href)(event);
  return (
    <li className="[contain-intrinsic-size:auto_9rem] [content-visibility:auto]">
      <a
        href={target.href}
        onClick={onClick}
        aria-label={label}
        {...(external ? { target: "_blank", rel: "noopener" } : {})}
        className={`group ${LIT_CARD} flex h-full flex-col ${compact ? "p-4" : "p-5"}`}
      >
        <div className={`flex gap-3.5 ${compact ? "items-center" : "items-start"}`}>
          <ConnectorIcon src={icon} title={title} size={compact ? "sm" : "md"} />
          <div className="min-w-0 flex-1">
            <h3 className="truncate leading-snug font-medium">{title}</h3>
            <p className="truncate font-mono text-xs text-muted" translate="no">
              {subtitle}
            </p>
          </div>
          <Action target={target} title={title} />
        </div>
        {compact ? null : <p className="mt-3 line-clamp-2 min-h-10 text-sm text-muted">{description}</p>}
        {children ? <div className={`${compact ? "mt-2.5" : "mt-auto pt-4"} flex flex-wrap gap-x-3 gap-y-0.5`}>{children}</div> : null}
      </a>
    </li>
  );
}

/** The shape of a catalog card while the catalog loads. */
export function CatalogCardSkeleton() {
  return (
    <li aria-hidden="true" className={`${SURFACE} p-5`}>
      <div className="flex items-center gap-3.5">
        <div className="shimmer size-11 rounded-xl" />
        <div className="flex-1">
          <div className={`${SKELETON_LINE} h-5 w-32`} />
          <div className={`${SKELETON_LINE} mt-2 h-3 w-20`} />
        </div>
      </div>
      <div className={`${SKELETON_LINE} mt-4 h-3 w-full`} />
      <div className={`${SKELETON_LINE} mt-2 h-3 w-2/3`} />
      <div className={`${SKELETON_LINE} mt-5 h-3 w-1/2`} />
    </li>
  );
}

