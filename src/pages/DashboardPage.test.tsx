import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { beforeEach, vi } from "vitest";
import { CATALOG_SNAPSHOT_STORAGE_KEY } from "../lib/catalogSnapshot";
import { DashboardPage } from "./DashboardPage";
import type { InstallerScript } from "../types";

const singleScript: InstallerScript = {
  id: "test-script",
  name: "Test Script",
  category: "Testing",
  command: "echo test",
  description: "A script used by tests.",
  platformNotes: "Runs everywhere.",
  trustSafetyNotes: "Safe for unit tests.",
  sourceUrl: "https://example.com/install",
  prerequisites: ["Node.js installed."],
  verifyCommand: "echo verify",
  rollbackCommand: "echo rollback",
  maintainer: "Installr Core",
  lastVerifiedAt: "2026-03-15T00:00:00.000Z",
  verifiedPlatforms: ["macOS"],
  verificationStatus: "verified"
};

const governanceScripts: InstallerScript[] = [
  {
    ...singleScript,
    id: "macos-verified",
    name: "macOS Verified Script",
    platformNotes: "Legacy platform note for macOS users.",
    verifiedPlatforms: ["macOS"],
    verificationStatus: "verified"
  },
  {
    ...singleScript,
    id: "windows-stale",
    name: "Windows Stale Script",
    platformNotes: "Legacy platform note for Windows users.",
    verifiedPlatforms: ["Windows"],
    lastVerifiedAt: "2025-11-15T00:00:00.000Z",
    verificationStatus: "stale"
  },
  {
    ...singleScript,
    id: "linux-verified",
    name: "Linux Verified Script",
    platformNotes: "Linux only guidance.",
    verifiedPlatforms: ["Linux"]
  },
  {
    ...singleScript,
    id: "unknown-metadata",
    name: "Unknown Metadata Script",
    verificationStatus: "verified",
    lastVerifiedAt: ""
  }
];

function renderDashboard(
  loadScripts: () => Promise<InstallerScript[]>,
  route = "/dashboard"
) {
  window.history.pushState({}, "", route);

  return render(
    <BrowserRouter>
      <Routes>
        <Route path="/dashboard" element={<DashboardPage loadScripts={loadScripts} />} />
      </Routes>
    </BrowserRouter>
  );
}

function makeLargeCatalog(size: number): InstallerScript[] {
  return Array.from({ length: size }, (_, index) => ({
    ...singleScript,
    id: `catalog-item-${index + 1}`,
    name: `Catalog Item ${String(index + 1).padStart(3, "0")}`,
    category: index % 2 === 0 ? "Testing" : "Utilities"
  }));
}

function getRenderedScriptCardCount(grid: HTMLElement): number {
  return grid.querySelectorAll("h2").length;
}

async function waitForRenderedScriptCardCount(grid: HTMLElement, expectedCount: number) {
  await waitFor(() => {
    expect(getRenderedScriptCardCount(grid)).toBe(expectedCount);
  }, { timeout: 5000 });
}

describe("DashboardPage state handling", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("persists a last-known-good snapshot after a successful load", async () => {
    const loadScripts = vi.fn().mockResolvedValue([singleScript]);

    renderDashboard(loadScripts);

    expect(await screen.findByRole("heading", { name: "Test Script" })).toBeInTheDocument();
    const persistedSnapshot = window.localStorage.getItem(CATALOG_SNAPSHOT_STORAGE_KEY);
    expect(persistedSnapshot).not.toBeNull();

    const parsedSnapshot = JSON.parse(persistedSnapshot ?? "{}");
    expect(parsedSnapshot.scripts).toEqual([singleScript]);
    expect(typeof parsedSnapshot.cachedAt).toBe("string");
    expect(Number.isNaN(Date.parse(parsedSnapshot.cachedAt))).toBe(false);
  });

  it("recovers from cached snapshot on failure and allows retrying live fetch", async () => {
    const loadScripts = vi
      .fn<() => Promise<InstallerScript[]>>()
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce([
        {
          ...singleScript,
          id: "fresh-script",
          name: "Fresh Script"
        }
      ]);
    const user = userEvent.setup();
    const cachedScript: InstallerScript = {
      ...singleScript,
      id: "cached-script",
      name: "Cached Script"
    };

    window.localStorage.setItem(
      CATALOG_SNAPSHOT_STORAGE_KEY,
      JSON.stringify({
        scripts: [cachedScript],
        cachedAt: "2026-04-01T10:30:00.000Z"
      })
    );

    renderDashboard(loadScripts);

    expect(await screen.findByRole("heading", { name: "Cached Script" })).toBeInTheDocument();
    expect(
      screen.getByText(/Showing a last-known-good catalog snapshot from/i)
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry live catalog fetch" }));

    expect(await screen.findByRole("heading", { name: "Fresh Script" })).toBeInTheDocument();
    expect(screen.queryByText(/Showing a last-known-good catalog snapshot from/i)).not.toBeInTheDocument();
    expect(loadScripts).toHaveBeenCalledTimes(2);
  });

  it("renders hard error state when load fails and no cached snapshot exists", async () => {
    const loadScripts = vi.fn().mockRejectedValue(new Error("network"));

    renderDashboard(loadScripts);

    expect(await screen.findByText("Unable to load installer commands.")).toBeInTheDocument();
    expect(
      screen.queryByText(/Showing a last-known-good catalog snapshot from/i)
    ).not.toBeInTheDocument();
  });

  it("renders hard error state when load succeeds with a malformed payload", async () => {
    const loadScripts = vi
      .fn<() => Promise<InstallerScript[]>>()
      .mockResolvedValue(undefined as unknown as InstallerScript[]);

    renderDashboard(loadScripts);

    expect(await screen.findByText("Unable to load installer commands.")).toBeInTheDocument();
    expect(
      screen.queryByText(/Showing a last-known-good catalog snapshot from/i)
    ).not.toBeInTheDocument();
  });

  it("renders catalog empty state when no scripts exist", async () => {
    const loadScripts = vi.fn().mockResolvedValue([]);

    renderDashboard(loadScripts);

    expect(await screen.findByText("No installer commands available")).toBeInTheDocument();
    expect(screen.getByText("Showing 0 of 0 commands")).toBeInTheDocument();
  });

  it("filters by platform and verification status with all filters defaulting to All", async () => {
    const loadScripts = vi.fn().mockResolvedValue(governanceScripts);
    const user = userEvent.setup();

    renderDashboard(loadScripts);

    expect(await screen.findByRole("heading", { name: "macOS Verified Script" })).toBeInTheDocument();

    const category = screen.getByLabelText("Category") as HTMLSelectElement;
    const platform = screen.getByLabelText("Platform") as HTMLSelectElement;
    const verificationStatus = screen.getByLabelText("Verification status") as HTMLSelectElement;
    const sortBy = screen.getByLabelText("Sort by") as HTMLSelectElement;

    expect(category.value).toBe("All");
    expect(platform.value).toBe("All");
    expect(verificationStatus.value).toBe("All");
    expect(sortBy.value).toBe("Trust state");

    await user.selectOptions(platform, "Windows");
    expect(screen.getByRole("heading", { name: "Windows Stale Script" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "macOS Verified Script" })).not.toBeInTheDocument();

    await user.selectOptions(platform, "All");
    await user.selectOptions(verificationStatus, "stale");
    expect(screen.getByRole("heading", { name: "Windows Stale Script" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Linux Verified Script" })).not.toBeInTheDocument();

    await user.selectOptions(verificationStatus, "verified");
    expect(screen.getByRole("heading", { name: "Linux Verified Script" })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Windows Stale Script" })
    ).not.toBeInTheDocument();
  });

  it("shows warning state for unavailable trust metadata and supports deterministic sorting", async () => {
    const loadScripts = vi.fn().mockResolvedValue(governanceScripts);
    const user = userEvent.setup();

    renderDashboard(loadScripts);

    expect(await screen.findByText(/Verification metadata is unavailable for 1 command/)).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Sort by"), "Last verified (newest)");

    const grid = screen.getByLabelText("Installer Scripts");
    const orderedHeadings = within(grid).getAllByRole("heading", { level: 2 });
    expect(orderedHeadings.map((heading) => heading.textContent)).toEqual([
      "Linux Verified Script",
      "macOS Verified Script",
      "Windows Stale Script",
      "Unknown Metadata Script"
    ]);
  });

  it("hydrates filter and sort state from URL query params", async () => {
    const loadScripts = vi.fn().mockResolvedValue(governanceScripts);

    renderDashboard(
      loadScripts,
      "/dashboard?q=Windows&platform=Windows&verification=stale&sort=Name%20(A-Z)"
    );

    expect(await screen.findByRole("heading", { name: "Windows Stale Script" })).toBeInTheDocument();
    expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("Windows");
    expect((screen.getByLabelText("Platform") as HTMLSelectElement).value).toBe("Windows");
    expect((screen.getByLabelText("Verification status") as HTMLSelectElement).value).toBe("stale");
    expect((screen.getByLabelText("Sort by") as HTMLSelectElement).value).toBe("Name (A-Z)");
    expect(screen.queryByRole("heading", { name: "Linux Verified Script" })).not.toBeInTheDocument();
  });

  it("writes active filters to the URL and clears params on reset", async () => {
    const loadScripts = vi.fn().mockResolvedValue(governanceScripts);
    const user = userEvent.setup();

    renderDashboard(loadScripts);
    await screen.findByRole("heading", { name: "macOS Verified Script" });

    await user.type(screen.getByRole("searchbox"), "Linux");
    await user.selectOptions(screen.getByLabelText("Platform"), "Linux");
    await user.selectOptions(screen.getByLabelText("Verification status"), "verified");
    await user.selectOptions(screen.getByLabelText("Sort by"), "Last verified (newest)");

    await waitFor(() => {
      const searchParams = new URLSearchParams(window.location.search);
      expect(searchParams.get("q")).toBe("Linux");
      expect(searchParams.get("platform")).toBe("Linux");
      expect(searchParams.get("verification")).toBe("verified");
      expect(searchParams.get("sort")).toBe("Last verified (newest)");
    });

    await user.click(screen.getByRole("button", { name: "Reset filters" }));

    await waitFor(() => {
      const searchParams = new URLSearchParams(window.location.search);
      expect(searchParams.get("q")).toBeNull();
      expect(searchParams.get("platform")).toBeNull();
      expect(searchParams.get("verification")).toBeNull();
      expect(searchParams.get("sort")).toBeNull();
    });
  });

  it("restores filter state deterministically on browser back and forward", async () => {
    const loadScripts = vi.fn().mockResolvedValue(governanceScripts);
    const user = userEvent.setup();

    renderDashboard(loadScripts);
    expect(await screen.findByRole("heading", { name: "macOS Verified Script" })).toBeInTheDocument();

    const platform = screen.getByLabelText("Platform") as HTMLSelectElement;
    await user.selectOptions(platform, "Windows");

    await waitFor(() => {
      const searchParams = new URLSearchParams(window.location.search);
      expect(searchParams.get("platform")).toBe("Windows");
      expect(platform.value).toBe("Windows");
    });
    expect(screen.getByRole("heading", { name: "Windows Stale Script" })).toBeInTheDocument();

    await user.selectOptions(platform, "All");

    await waitFor(() => {
      const searchParams = new URLSearchParams(window.location.search);
      expect(searchParams.get("platform")).toBeNull();
      expect(platform.value).toBe("All");
    });

    act(() => {
      window.history.back();
    });

    await waitFor(() => {
      const searchParams = new URLSearchParams(window.location.search);
      expect(searchParams.get("platform")).toBe("Windows");
      expect(platform.value).toBe("Windows");
    });
    expect(screen.getByRole("heading", { name: "Windows Stale Script" })).toBeInTheDocument();

    act(() => {
      window.history.forward();
    });

    await waitFor(() => {
      const searchParams = new URLSearchParams(window.location.search);
      expect(searchParams.get("platform")).toBeNull();
      expect(platform.value).toBe("All");
    });
    expect(screen.getByRole("heading", { name: "macOS Verified Script" })).toBeInTheDocument();
  });

  it(
    "progressively renders large catalogs with a load more control",
    async () => {
    const loadScripts = vi.fn().mockResolvedValue(makeLargeCatalog(130));
    const user = userEvent.setup();

    renderDashboard(loadScripts);
    expect(await screen.findByRole("heading", { name: "Catalog Item 001" })).toBeInTheDocument();

    const grid = screen.getByLabelText("Installer Scripts");
    await waitForRenderedScriptCardCount(grid, 60);
    expect(screen.getByText("Showing 130 of 130 commands")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Load more commands" }));
    await waitForRenderedScriptCardCount(grid, 120);
    await waitFor(() => {
      expect(new URLSearchParams(window.location.search).get("page")).toBe("2");
    });

    await user.click(screen.getByRole("button", { name: "Load more commands" }));
    await waitForRenderedScriptCardCount(grid, 130);
    await waitFor(() => {
      expect(new URLSearchParams(window.location.search).get("page")).toBe("3");
    });
    expect(screen.queryByRole("button", { name: "Load more commands" })).not.toBeInTheDocument();
    },
    10000
  );

  it("roundtrips pagination URL state for deep-link, navigation, and refresh", async () => {
    const loadScripts = vi.fn().mockResolvedValue(makeLargeCatalog(130));
    const user = userEvent.setup();

    const view = renderDashboard(loadScripts, "/dashboard?page=2");
    expect(await screen.findByRole("heading", { name: "Catalog Item 001" })).toBeInTheDocument();

    const grid = screen.getByLabelText("Installer Scripts");
    await waitForRenderedScriptCardCount(grid, 120);
    expect(new URLSearchParams(window.location.search).get("page")).toBe("2");

    await user.click(screen.getByRole("button", { name: "Load more commands" }));
    await waitFor(() => {
      const searchParams = new URLSearchParams(window.location.search);
      expect(searchParams.get("page")).toBe("3");
    });
    await waitForRenderedScriptCardCount(grid, 130);
    expect(screen.queryByRole("button", { name: "Load more commands" })).not.toBeInTheDocument();

    act(() => {
      window.history.back();
    });
    await waitFor(() => {
      const searchParams = new URLSearchParams(window.location.search);
      expect(searchParams.get("page")).toBe("2");
    });
    await waitForRenderedScriptCardCount(grid, 120);

    act(() => {
      window.history.forward();
    });
    await waitFor(() => {
      const searchParams = new URLSearchParams(window.location.search);
      expect(searchParams.get("page")).toBe("3");
    });
    await waitForRenderedScriptCardCount(grid, 130);

    const refreshRoute = `${window.location.pathname}${window.location.search}`;
    view.unmount();

    renderDashboard(loadScripts, refreshRoute);
    expect(await screen.findByRole("heading", { name: "Catalog Item 001" })).toBeInTheDocument();
    const refreshedGrid = screen.getByLabelText("Installer Scripts");
    await waitForRenderedScriptCardCount(refreshedGrid, 130);
    expect(screen.queryByRole("button", { name: "Load more commands" })).not.toBeInTheDocument();
  });

  it("canonicalizes invalid query params into deterministic URL state", async () => {
    const loadScripts = vi.fn().mockResolvedValue(governanceScripts);

    renderDashboard(
      loadScripts,
      "/dashboard?q=%20Windows%20&category=Invalid&platform=Nope&verification=bad&sort=Unknown&page=0"
    );

    expect(await screen.findByRole("heading", { name: "Windows Stale Script" })).toBeInTheDocument();

    await waitFor(() => {
      const searchParams = new URLSearchParams(window.location.search);
      expect(searchParams.get("q")).toBe("Windows");
      expect(searchParams.get("category")).toBeNull();
      expect(searchParams.get("platform")).toBeNull();
      expect(searchParams.get("verification")).toBeNull();
      expect(searchParams.get("sort")).toBeNull();
      expect(searchParams.get("page")).toBeNull();
    });
    expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("Windows");
    expect((screen.getByLabelText("Category") as HTMLSelectElement).value).toBe("All");
    expect((screen.getByLabelText("Platform") as HTMLSelectElement).value).toBe("All");
    expect((screen.getByLabelText("Verification status") as HTMLSelectElement).value).toBe("All");
    expect((screen.getByLabelText("Sort by") as HTMLSelectElement).value).toBe("Trust state");
  });
});
