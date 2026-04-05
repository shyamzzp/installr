import { render, screen } from "@testing-library/react";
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
  trustSafetyNotes: "Review package source and lock Node version before production rollout."
};

describe("InstallerCard run action", () => {
  it("shows run guidance when clipboard write succeeds", async () => {
    const copyToClipboard = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();

    render(<InstallerCard script={script} copyToClipboard={copyToClipboard} />);
    await user.click(screen.getByRole("button", { name: "Run" }));

    expect(copyToClipboard).toHaveBeenCalledWith(script.command);
    expect(
      await screen.findByText("Command copied. Paste in terminal to run.")
    ).toBeInTheDocument();
  });

  it("keeps failure feedback when clipboard write fails", async () => {
    const copyToClipboard = vi.fn().mockRejectedValue(new Error("denied"));
    const user = userEvent.setup();

    render(<InstallerCard script={script} copyToClipboard={copyToClipboard} />);
    await user.click(screen.getByRole("button", { name: "Run" }));

    expect(copyToClipboard).toHaveBeenCalledWith(script.command);
    expect(await screen.findByText("Clipboard unavailable. Copy manually.")).toBeInTheDocument();
    expect(
      screen.queryByText("Command copied. Paste in terminal to run.")
    ).not.toBeInTheDocument();
  });
});
