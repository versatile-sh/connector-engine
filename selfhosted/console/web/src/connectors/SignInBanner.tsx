import type { Connector } from "../api";
import { useT } from "../i18n/I18nProvider";
import { openLink } from "../router";
import { Notice } from "../ui/Notice";
import { QUIET_LINK } from "../ui/styles";
import { ConnectorIcon } from "./ConnectorIcon";
import { authState } from "./summary";

const LIMIT = 5;

/** A calm note over the grid naming the installed connectors that still need the viewer's sign-in or key, each one a link to its page; nothing when none does. */
export function SignInBanner({ connectors }: { connectors: Connector[] }) {
  const t = useT();
  const waiting = connectors.filter((connector) => {
    const state = authState(connector);
    return !connector.blocked && (state === "key" || state === "signIn");
  });
  if (waiting.length === 0) return null;
  const shown = waiting.slice(0, LIMIT);
  const more = waiting.length - shown.length;
  return (
    <Notice live={false}>
      <p>{t("connectors.attention.title", { count: waiting.length })}</p>
      <ul className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
        {shown.map((connector) => {
          const href = `/connectors/${encodeURIComponent(connector.id)}`;
          return (
            <li key={connector.id}>
              <a href={href} onClick={openLink(href)} className={`${QUIET_LINK} inline-flex items-center gap-2 text-paper`}>
                <ConnectorIcon size="xs" src={connector.icon} title={connector.title} />
                {connector.title}
              </a>
            </li>
          );
        })}
        {more > 0 ? <li className="text-muted">{t("connectors.attention.more", { count: more })}</li> : null}
      </ul>
    </Notice>
  );
}
