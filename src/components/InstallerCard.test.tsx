import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { InstallerCard } from "./InstallerCard";
import type { InstallerScript } from "../types";

const script: InstallerScript = {
  id: "paperclip-onboard",
  name: "Paperclip",
  category: "Developer Tools",
  command: "npx paperclipai onboard --yes",
  description: "Bootstrap and onboard a local Paperclip workspace with defaults.",
  platformNotes: "Works on macOS, Linux, and Windows with Node.js 18+.",
  trustSafetyNotes: "Review package source and lock Node version before production rollout.",
  sourceUrl: "https://www.npmjs.com/package/paperclipai",
  prerequisites: [
    "Node.js 18+ installed and available in PATH.",
    "Run the command from a writable project directory."
  ],
  verifyCommand: "paperclipai --version",
  rollbackCommand: "npm uninstall -g paperclipai",
  maintainer: "Installr Core",
  lastVerifiedAt: "2026-03-15T00:00:00.000Z",
  verifiedPlatforms: ["macOS", "Linux", "Windows"],
  verificationStatus: "verified"
};

describe("InstallerCard run action", () => {
  it("renders provenance metadata directly on the installer card", () => {
    render(<InstallerCard script={script} copyToClipboard={vi.fn()} />);

    expect(screen.getByText("Provenance")).toBeInTheDocument();
    expect(screen.getByText("Reviewed:")).toBeInTheDocument();
    expect(screen.getByText("2026-03-15")).toBeInTheDocument();
    expect(screen.getByText("Owner:")).toBeInTheDocument();
    expect(screen.getByText("Installr Core")).toBeInTheDocument();

    const sourceLink = screen.getByRole("link", { name: script.sourceUrl });
    expect(sourceLink).toHaveAttribute("href", script.sourceUrl);
  });

  it("renders unknown provenance reviewed timestamp when metadata is missing", () => {
    render(
      <InstallerCard
        script={{
          ...script,
          lastVerifiedAt: ""
        }}
        copyToClipboard={vi.fn()}
      />
    );

    expect(screen.getByText(/Reviewed:/)).toHaveTextContent("Reviewed: Unknown");
  });

  it("renders trust-state badge and freshness copy for verified metadata", () => {
    render(<InstallerCard script={script} copyToClipboard={vi.fn()} />);

    expect(screen.getByText("Trust state")).toBeInTheDocument();
    expect(screen.getByText("Verified")).toBeInTheDocument();
    expect(screen.getByText(/Last verified 2026-03-15/)).toBeInTheDocument();
  });

  it("renders stale trust-state messaging for stale metadata", () => {
    render(
      <InstallerCard
        script={{
          ...script,
          verificationStatus: "stale",
          lastVerifiedAt: "2025-10-01T00:00:00.000Z"
        }}
        copyToClipboard={vi.fn()}
      />
    );

    expect(screen.getByText("Stale")).toBeInTheDocument();
    expect(screen.getByText(/Re-verify this script before use\./)).toBeInTheDocument();
  });

  it("renders unknown trust-state messaging when verification metadata is unavailable", () => {
    render(
      <InstallerCard
        script={
          {
            ...script,
            verificationStatus: "verified",
            lastVerifiedAt: ""
          } as InstallerScript
        }
        copyToClipboard={vi.fn()}
      />
    );

    const trustStateSection = screen.getByLabelText("Verification trust state");
    expect(within(trustStateSection).getByText("Unknown")).toBeInTheDocument();
    expect(
      screen.getByText("Verification metadata unavailable. Re-validate before running.")
    ).toBeInTheDocument();
  });

  it("shows run guidance when clipboard write succeeds", async () => {
    const copyToClipboard = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();

    render(<InstallerCard script={script} copyToClipboard={copyToClipboard} />);
    await user.click(screen.getByRole("button", { name: "Copy & run" }));

    expect(copyToClipboard).toHaveBeenCalledWith(script.command);
    expect(
      await screen.findByText("Install command copied. Paste it in your terminal and press Enter.")
    ).toBeInTheDocument();
  });

  it("blocks copy/run guidance when install command fails preflight validation", async () => {
    const copyToClipboard = vi.fn().mockResolvedValue(undefined);
    render(
      <InstallerCard
        script={{
          ...script,
          command: "rm -rf /"
        }}
        copyToClipboard={copyToClipboard}
      />
    );

    expect(
      screen.getByText(/Preflight validator blocked copy\/run guidance for this command\./)
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy command" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Copy & run" })).toBeDisabled();
    expect(copyToClipboard).not.toHaveBeenCalled();
  });

  it("keeps failure feedback when clipboard write fails", async () => {
    const copyToClipboard = vi.fn().mockRejectedValue(new Error("denied"));
    const user = userEvent.setup();

    render(<InstallerCard script={script} copyToClipboard={copyToClipboard} />);
    await user.click(screen.getByRole("button", { name: "Copy & run" }));

    expect(copyToClipboard).toHaveBeenCalledWith(script.command);
    expect(
      await screen.findByText("Clipboard unavailable. Copy the command manually.")
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Install command copied. Paste it in your terminal and press Enter.")
    ).not.toBeInTheDocument();
  });

  it("supports keyboard activation on run button", async () => {
    const copyToClipboard = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();

    render(<InstallerCard script={script} copyToClipboard={copyToClipboard} />);

    const runButton = screen.getByRole("button", { name: "Copy & run" });
    runButton.focus();
    await user.keyboard("{Enter}");

    expect(copyToClipboard).toHaveBeenCalledWith(script.command);
    expect(
      await screen.findByText("Install command copied. Paste it in your terminal and press Enter.")
    ).toBeInTheDocument();
  });

  it("toggles install playbook panel with semantic aria state", async () => {
    const user = userEvent.setup();
    render(<InstallerCard script={script} copyToClipboard={vi.fn()} />);

    const toggle = screen.getByRole("button", { name: "Show install playbook" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    await user.click(toggle);
    expect(screen.getByRole("heading", { name: "Install playbook" })).toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    await user.click(screen.getByRole("button", { name: "Hide install playbook" }));
    expect(screen.queryByRole("heading", { name: "Install playbook" })).not.toBeInTheDocument();
  });

  it("copies verify and rollback commands from playbook", async () => {
    const copyToClipboard = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<InstallerCard script={script} copyToClipboard={copyToClipboard} />);

    await user.click(screen.getByRole("button", { name: "Show install playbook" }));
    await user.click(screen.getByRole("button", { name: "Copy verify command" }));
    expect(copyToClipboard).toHaveBeenCalledWith(script.verifyCommand);
    expect(
      await screen.findByText("Verify command copied. Paste it in your terminal and press Enter.")
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Copy rollback command" }));
    expect(copyToClipboard).toHaveBeenCalledWith(script.rollbackCommand);
    expect(
      await screen.findByText("Rollback command copied. Paste it in your terminal and press Enter.")
    ).toBeInTheDocument();
  });

  it("keeps fallback feedback for verify and rollback copy failures", async () => {
    const copyToClipboard = vi.fn().mockRejectedValue(new Error("clipboard-disabled"));
    const user = userEvent.setup();
    render(<InstallerCard script={script} copyToClipboard={copyToClipboard} />);

    await user.click(screen.getByRole("button", { name: "Show install playbook" }));
    await user.click(screen.getByRole("button", { name: "Copy verify command" }));

    expect(copyToClipboard).toHaveBeenCalledWith(script.verifyCommand);
    expect(await screen.findByText("Clipboard unavailable. Copy the command manually.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Copy rollback command" }));
    expect(copyToClipboard).toHaveBeenCalledWith(script.rollbackCommand);
    expect(await screen.findByText("Clipboard unavailable. Copy the command manually.")).toBeInTheDocument();
  });
});
