import { useState } from "react";
import type { InstallerScript } from "../types";

type InstallerCardProps = {
  script: InstallerScript;
  copyToClipboard?: (command: string) => Promise<void>;
};

export function InstallerCard({ script, copyToClipboard }: InstallerCardProps) {
  const [feedback, setFeedback] = useState<string>("");
  const writeClipboard = copyToClipboard ?? ((command: string) => navigator.clipboard.writeText(command));

  async function copyCommand() {
    try {
      await writeClipboard(script.command);
      setFeedback("Command copied.");
      return true;
    } catch {
      setFeedback("Clipboard unavailable. Copy manually.");
      return false;
    }
  }

  async function runAffordance() {
    const copied = await copyCommand();
    if (copied) {
      setFeedback("Command copied. Paste in terminal to run.");
    }
  }

  return (
    <article className="script-card">
      <header className="script-card__header">
        <p className="script-card__category">{script.category}</p>
        <h2>{script.name}</h2>
      </header>

      <p className="script-card__description">{script.description}</p>

      <pre className="script-card__command">
        <code>{script.command}</code>
      </pre>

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
        <button type="button" onClick={copyCommand}>
          Copy
        </button>
        <button type="button" onClick={runAffordance}>
          Run
        </button>
      </div>

      {feedback ? <p className="script-card__feedback">{feedback}</p> : null}
    </article>
  );
}
