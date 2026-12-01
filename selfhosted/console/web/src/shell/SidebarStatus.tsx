import { useQuery } from "@tanstack/react-query";
import type { MessageKey } from "../i18n";
import { useT } from "../i18n/I18nProvider";
import { useSetup } from "../onboarding/useSetup";
import { useViewer } from "../people/useViewer";
import { sessionQuery } from "../queries";
import { navigate } from "../router";
import { PRESS } from "../ui/styles";

const KEY_STATUS: Partial<Record<string, { short: MessageKey; long: MessageKey }>> = {
  plaintext: { short: "shell.keysPlaintextShort", long: "shell.keysPlaintext" },
  locked: { short: "shell.keysLockedShort", long: "shell.keysLocked" },
};

const ROW = `relative flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs group-data-rail/side:justify-center group-data-rail/side:px-0 ${PRESS}`;

/** The first-run progress as a sidebar row of step dots, opening the Dashboard where the guide lives; only while a step is left and for those who manage connectors. */
export function SetupStatus({ onNavigate }: { onNavigate(): void }) {
  const t = useT();
  const setup = useSetup();
  const manage = useViewer().can("connectors.manage");
  if (!setup.visible || !manage) return null;
  const label = t("shell.setup", { done: setup.done, total: setup.total });
  return (
    <button
      type="button"
      title={label}
      onClick={() => {
        onNavigate();
        navigate("/");
      }}
      className={`${ROW} arrive border border-line text-muted hover:border-line-strong hover:text-paper`}
    >
      <span aria-hidden="true" className="flex shrink-0 gap-1">
        {setup.steps.map((step) => (
          <span key={step.id} className={`size-1.5 rounded-full transition-colors duration-250 ${step.done ? "bg-lime" : "bg-line-strong"}`} />
        ))}
      </span>
      <span className="truncate font-mono group-data-rail/side:sr-only">{label}</span>
    </button>
  );
}

/** How the saved secrets are kept, as one quiet amber row when they need care; the full instruction is its tooltip and its accessible description. */
export function KeyStatus() {
  const t = useT();
  const status = KEY_STATUS[useQuery(sessionQuery).data?.key_protection ?? ""];
  if (!status) return null;
  return (
    <p role="status" title={t(status.long)} className={`${ROW} cursor-help border border-amber-400/30 bg-amber-400/5 text-amber-400`}>
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-amber-400" />
      <span className="truncate group-data-rail/side:sr-only">{t(status.short)}</span>
      <span className="sr-only">{t(status.long)}</span>
    </p>
  );
}
