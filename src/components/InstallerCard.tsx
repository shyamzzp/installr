import { useState } from "react";
import type { InstallerScript } from "../types";
import { getTrustStateViewModel } from "../lib/trustState";
import { validateInstallerCommandPreflight } from "../lib/validateInstallerCommandPreflight";

type InstallerCardProps = {
  script: InstallerScript;
  copyToClipboard?: (command: string) => Promise<void>;
};

export function InstallerCard({ script, copyToClipboard }: InstallerCardProps) {
  const [feedback, setFeedback] = useState<string>("");
  const [isPlaybookExpanded, setIsPlaybookExpanded] = useState(false);
  const trustState = getTrustStateViewModel(script);
  const installCommandPreflight = validateInstallerCommandPreflight(script.command);
  const writeClipboard = copyToClipboard ?? ((command: string) => navigator.clipboard.writeText(command));
  const playbookPanelId = `${script.id}-playbook`;
  const preflightWarningId = `${script.id}-preflight-warning`;

  function formatProvenanceDate(lastReviewedAt: string): string {
    if (lastReviewedAt.trim().length === 0) {
      return "Unknown";
    }

    const parsedDate = new Date(lastReviewedAt);
    if (Number.isNaN(parsedDate.getTime())) {
      return "Unknown";
    }

    return parsedDate.toISOString().slice(0, 10);
  }

  function assertInstallCommandPreflight(): boolean {
    if (installCommandPreflight.status === "pass") {
      return true;
    }

    setFeedback(
      `Command blocked by preflight validator. ${installCommandPreflight.warning} Review the source and contact ${script.maintainer}.`
    );
    return false;
  }

  async function copyCommand(
    command: string,
    successMessage: string
  ) {
    try {
      await writeClipboard(command);
      setFeedback(successMessage);
      return true;
    } catch {
      setFeedback("Clipboard unavailable. Copy the command manually.");
      return false;
    }
  }

  async function copyInstallCommand() {
    if (!assertInstallCommandPreflight()) {
      return;
    }

    await copyCommand(script.command, "Install command copied to clipboard.");
  }

  async function runAffordance() {
    if (!assertInstallCommandPreflight()) {
      return;
    }

    const copied = await copyCommand(script.command, "Install command copied to clipboard.");
    if (copied) {
      setFeedback("Install command copied. Paste it in your terminal and press Enter.");
    }
  }

  async function copyVerifyCommand() {
    await copyCommand(
      script.verifyCommand,
      "Verify command copied. Paste it in your terminal and press Enter."
    );
  }

  async function copyRollbackCommand() {
    await copyCommand(
      script.rollbackCommand,
      "Rollback command copied. Paste it in your terminal and press Enter."
    );
  }

  return (
    <article className="script-card">
      <header className="script-card__header">
        <p className="script-card__category">{script.category}</p>
        <h2>{script.name}</h2>
      </header>

      <p className="script-card__description">{script.description}</p>

      <section className="script-card__trust-state" aria-label="Verification trust state">
        <p className="script-card__trust-state-label">Trust state</p>
        <p
          className={`script-card__trust-state-badge script-card__trust-state-badge--${trustState.badgeTone}`}
        >
          {trustState.badgeLabel}
        </p>
        <p className="script-card__trust-state-freshness">{trustState.freshnessLabel}</p>
      </section>

      <section className="script-card__provenance" aria-label="Command provenance">
        <p className="script-card__provenance-label">Provenance</p>
        <p className="script-card__provenance-item">
          Source:{" "}
          <a href={script.sourceUrl} target="_blank" rel="noreferrer">
            {script.sourceUrl}
          </a>
        </p>
        <p className="script-card__provenance-item">
          Reviewed: <strong>{formatProvenanceDate(script.lastVerifiedAt)}</strong>
        </p>
        <p className="script-card__provenance-item">
          Owner: <strong>{script.maintainer}</strong>
        </p>
      </section>

      <pre className="script-card__command">
        <code>{script.command}</code>
      </pre>

      {installCommandPreflight.status === "fail" ? (
        <section
          id={preflightWarningId}
          className="script-card__preflight-warning"
          role="alert"
          aria-live="polite"
        >
          Preflight validator blocked copy/run guidance for this command.{" "}
          {installCommandPreflight.warning}
        </section>
      ) : null}

      <dl className="script-card__notes">
        <div>
          <dt>Platform</dt>
          <dd>{script.platformNotes}</dd>
        </div>
        <div>
          <dt>Trust & Safety</dt>
          <dd>{script.trustSafetyNotes}</dd>
        </div>
      </dl>

      <div className="script-card__actions">
        <button
          type="button"
          onClick={copyInstallCommand}
          disabled={installCommandPreflight.status === "fail"}
          aria-describedby={installCommandPreflight.status === "fail" ? preflightWarningId : undefined}
        >
          Copy command
        </button>
        <button
          type="button"
          onClick={runAffordance}
          disabled={installCommandPreflight.status === "fail"}
          aria-describedby={installCommandPreflight.status === "fail" ? preflightWarningId : undefined}
        >
          Copy & run
        </button>
      </div>

      <button
        type="button"
        className="script-card__toggle"
        aria-expanded={isPlaybookExpanded}
        aria-controls={playbookPanelId}
        onClick={() => setIsPlaybookExpanded((isOpen) => !isOpen)}
      >
        {isPlaybookExpanded ? "Hide install playbook" : "Show install playbook"}
      </button>

      {isPlaybookExpanded ? (
        <section id={playbookPanelId} className="script-card__playbook">
          <h3>Install playbook</h3>
          <p className="script-card__playbook-label">Source provenance</p>
          <p className="script-card__playbook-text">
            <a href={script.sourceUrl} target="_blank" rel="noreferrer">
              {script.sourceUrl}
            </a>
          </p>

          <p className="script-card__playbook-label">Prerequisites</p>
          <ul className="script-card__prerequisites">
            {script.prerequisites.map((prerequisite, prerequisiteIndex) => (
              <li key={`${script.id}-prerequisite-${prerequisiteIndex}`}>{prerequisite}</li>
            ))}
          </ul>

          <p className="script-card__playbook-label">Verify install</p>
          <pre className="script-card__command">
            <code>{script.verifyCommand}</code>
          </pre>
          <button type="button" onClick={copyVerifyCommand}>
            Copy verify command
          </button>

          <p className="script-card__playbook-label">Rollback guidance</p>
          <pre className="script-card__command">
            <code>{script.rollbackCommand}</code>
          </pre>
          <button type="button" onClick={copyRollbackCommand}>
            Copy rollback command
          </button>
        </section>
      ) : null}

      {feedback ? (
        <p className="script-card__feedback" role="status">
          {feedback}
        </p>
      ) : null}
    </article>
  );
}
