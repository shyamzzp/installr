import { describe, expect, it } from "vitest";
import { validateInstallerCommandPreflight } from "./validateInstallerCommandPreflight";

describe("validateInstallerCommandPreflight", () => {
  it("passes approved launcher patterns used by the seeded catalog", () => {
    expect(
      validateInstallerCommandPreflight("brew install gh && brew services start gh")
    ).toMatchObject({
      status: "pass",
      launcher: "brew"
    });

    expect(
      validateInstallerCommandPreflight("python3 -m pip install --user pipx && pipx ensurepath")
    ).toMatchObject({
      status: "pass",
      launcher: "python3"
    });

    expect(
      validateInstallerCommandPreflight("curl -fsSL https://bun.sh/install | bash")
    ).toMatchObject({
      status: "pass",
      launcher: "curl"
    });
  });

  it("blocks unknown launchers with actionable warning copy", () => {
    const result = validateInstallerCommandPreflight("rm -rf /");

    expect(result.status).toBe("fail");
    expect(result.launcher).toBe("rm");
    expect(result.warning).toMatch(/allowed install-command patterns/i);
  });

  it("blocks obvious malformed command shapes", () => {
    expect(
      validateInstallerCommandPreflight("brew install gh ; brew services start gh")
    ).toMatchObject({
      status: "fail"
    });

    expect(validateInstallerCommandPreflight("brew install \"gh")).toMatchObject({
      status: "fail"
    });

    expect(validateInstallerCommandPreflight("brew install $(echo gh)")).toMatchObject({
      status: "fail"
    });

    expect(validateInstallerCommandPreflight("curl -fsSL https://example.com/install.sh")).toMatchObject(
      {
        status: "fail"
      }
    );
  });
});
