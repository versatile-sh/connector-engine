import type { ReactNode } from "react";
import { InHero } from "../shell/HeroSlot";
import { Display } from "./Display";
import { Marked } from "./Marked";
import { LEAD } from "./styles";

type PageHeaderProps = { title: string; count?: number | undefined; scope?: string | undefined; actions?: ReactNode; children?: ReactNode };

/** A page's header, centred on the page's own ground over the content surface as the landing site's heroes are, so the surface holds only the content: the lit serif title with its lime word and the count as a quiet mono chip on its baseline, the lead, then the page's primary actions in one centred row. */
export function PageHeader({ title, count, scope, actions, children }: PageHeaderProps) {
  return (
    <InHero>
      <header className="text-center">
        <div className="flex flex-wrap items-baseline justify-center gap-x-3 gap-y-2">
          <Display id="page-title">
            <Marked text={title} />
          </Display>
          {count === undefined ? null : <span className="rounded-full bg-paper/10 px-2.5 py-0.5 font-mono text-xs text-muted tabular-nums">{scope ? `${scope} · ${count}` : count}</span>}
        </div>
        {children ? <div className={`${LEAD} mx-auto mt-4`}>{children}</div> : null}
        {actions ? <div className="mt-6 flex flex-wrap items-center justify-center gap-2">{actions}</div> : null}
      </header>
    </InHero>
  );
}
