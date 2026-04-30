import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardPage } from "./DashboardPage";
import type { InstallerScript } from "../types";

type UrlQuerySnapshot = {
  q: string | null;
  category: string | null;
  platform: string | null;
  verification: string | null;
  sort: string | null;
  page: string | null;
};

type UrlControlSnapshot = {
  searchQuery: string;
  category: string;
  platform: string;
  verification: string;
  sort: string;
};

type UrlStateSnapshot = {
  sourceUrl: string;
  query: UrlQuerySnapshot;
  controls: UrlControlSnapshot;
  visibleCommandCount: number;
  hasLoadMore: boolean;
};

type UrlStateExpectation = Partial<UrlStateSnapshot>;

const QUERY_KEYS: Array<keyof UrlQuerySnapshot> = [
  "q",
  "category",
  "platform",
  "verification",
  "sort",
  "page"
];
const URL_STATE_STRESS_TEST_TIMEOUT_MS = 20_000;
const URL_STATE_WAIT_TIMEOUT_MS = 5_000;

const BASE_SCRIPT: InstallerScript = {
  id: "fixture-base",
  name: "Fixture Base",
  category: "Testing",
  command: "echo fixture",
  description: "Deterministic test fixture script.",
  platformNotes: "Runs in deterministic tests.",
  trustSafetyNotes: "Fixture-only command.",
  sourceUrl: "https://example.com/fixture",
  prerequisites: ["Node.js"],
  verifyCommand: "echo verify",
  rollbackCommand: "echo rollback",
  maintainer: "Installr Core",
  lastVerifiedAt: "2026-03-01T00:00:00.000Z",
  verifiedPlatforms: ["macOS"],
  verificationStatus: "verified"
};

function makeDeterministicStressCatalog(size: number): InstallerScript[] {
  const categories = ["Testing", "Utilities", "DevOps"] as const;
  const platforms = ["macOS", "Windows", "Linux"] as const;

  return Array.from({ length: size }, (_, index) => {
    const ordinal = index + 1;
    const platform = platforms[index % platforms.length];
    const category = categories[index % categories.length];
    const isStale = index % 2 === 0;

    return {
      ...BASE_SCRIPT,
      id: `stress-${String(ordinal).padStart(3, "0")}`,
      name: `${platform} Installer ${String(ordinal).padStart(3, "0")}`,
      category,
      description: `${platform} fixture command ${String(ordinal).padStart(3, "0")}`,
      verifiedPlatforms: [platform],
      verificationStatus: isStale ? "stale" : "verified",
      lastVerifiedAt: isStale
        ? `2025-01-${String((ordinal % 28) + 1).padStart(2, "0")}T00:00:00.000Z`
        : `2026-02-${String((ordinal % 28) + 1).padStart(2, "0")}T00:00:00.000Z`
    };
  });
}

function renderDashboard(loadScripts: () => Promise<InstallerScript[]>, route = "/dashboard") {
  window.history.pushState({}, "", route);

  return render(
    <BrowserRouter>
      <Routes>
        <Route path="/dashboard" element={<DashboardPage loadScripts={loadScripts} />} />
      </Routes>
    </BrowserRouter>
  );
}

async function waitForDashboardData() {
  await waitFor(() => {
    const grid = screen.getByLabelText("Installer Scripts");
    expect(grid.querySelectorAll("h2").length).toBeGreaterThan(0);
  }, { timeout: URL_STATE_WAIT_TIMEOUT_MS });
}

function readUrlStateSnapshot(): UrlStateSnapshot {
  const searchParams = new URLSearchParams(window.location.search);
  const query = QUERY_KEYS.reduce<UrlQuerySnapshot>(
    (accumulator, key) => {
      accumulator[key] = searchParams.get(key);
      return accumulator;
    },
    {
      q: null,
      category: null,
      platform: null,
      verification: null,
      sort: null,
      page: null
    }
  );

  return {
    sourceUrl: `${window.location.pathname}${window.location.search}`,
    query,
    controls: {
      searchQuery: (screen.getByRole("searchbox") as HTMLInputElement).value,
      category: (screen.getByLabelText("Category") as HTMLSelectElement).value,
      platform: (screen.getByLabelText("Platform") as HTMLSelectElement).value,
      verification: (screen.getByLabelText("Verification status") as HTMLSelectElement).value,
      sort: (screen.getByLabelText("Sort by") as HTMLSelectElement).value
    },
    visibleCommandCount: screen
      .getByLabelText("Installer Scripts")
      .querySelectorAll("h2").length,
    hasLoadMore: screen.queryByRole("button", { name: "Load more commands" }) !== null
  };
}

function assertUrlState(
  expected: UrlStateExpectation,
  context: string,
  sourceRoute: string
) {
  const actual = readUrlStateSnapshot();

  try {
    expect(actual).toMatchObject(expected);
  } catch {
    const normalizedExpected = {
      context,
      sourceRoute,
      ...expected
    };

    throw new Error(
      [
        `URL-state assertion failed: ${context}`,
        `sourceUrl: ${actual.sourceUrl}`,
        `expected(normalized): ${JSON.stringify(normalizedExpected, null, 2)}`,
        `actual(normalized): ${JSON.stringify(actual, null, 2)}`
      ].join("\n")
    );
  }
}

async function waitForUrlState(
  expected: UrlStateExpectation,
  context: string,
  sourceRoute: string
) {
  await waitFor(() => {
    assertUrlState(expected, context, sourceRoute);
  }, { timeout: URL_STATE_WAIT_TIMEOUT_MS });
}

describe("DashboardPage URL-state stress determinism", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("covers deterministic deep-link and refresh permutations with table-driven assertions", async () => {
    const loadScripts = vi.fn().mockResolvedValue(makeDeterministicStressCatalog(180));

    const cases: Array<{
      name: string;
      route: string;
      expected: UrlStateExpectation;
    }> = [
      {
        name: "search-only",
        route: "/dashboard?q=Windows",
        expected: {
          query: {
            q: "Windows",
            category: null,
            platform: null,
            verification: null,
            sort: null,
            page: null
          },
          controls: {
            searchQuery: "Windows",
            category: "All",
            platform: "All",
            verification: "All",
            sort: "Trust state"
          },
          visibleCommandCount: 60,
          hasLoadMore: false
        }
      },
      {
        name: "category-only",
        route: "/dashboard?category=DevOps",
        expected: {
          query: {
            q: null,
            category: "DevOps",
            platform: null,
            verification: null,
            sort: null,
            page: null
          },
          controls: {
            searchQuery: "",
            category: "DevOps",
            platform: "All",
            verification: "All",
            sort: "Trust state"
          },
          visibleCommandCount: 60,
          hasLoadMore: false
        }
      },
      {
        name: "verification-plus-sort",
        route: "/dashboard?verification=stale&sort=Name%20(A-Z)",
        expected: {
          query: {
            q: null,
            category: null,
            platform: null,
            verification: "stale",
            sort: "Name (A-Z)",
            page: null
          },
          controls: {
            searchQuery: "",
            category: "All",
            platform: "All",
            verification: "stale",
            sort: "Name (A-Z)"
          },
          visibleCommandCount: 60,
          hasLoadMore: true
        }
      },
      {
        name: "pagination-only",
        route: "/dashboard?page=2",
        expected: {
          query: {
            q: null,
            category: null,
            platform: null,
            verification: null,
            sort: null,
            page: "2"
          },
          controls: {
            searchQuery: "",
            category: "All",
            platform: "All",
            verification: "All",
            sort: "Trust state"
          },
          visibleCommandCount: 120,
          hasLoadMore: true
        }
      },
      {
        name: "search-filter-sort-pagination",
        route:
          "/dashboard?q=Installer&platform=Windows&sort=Last%20verified%20(newest)&page=2",
        expected: {
          query: {
            q: "Installer",
            category: null,
            platform: "Windows",
            verification: null,
            sort: "Last verified (newest)",
            page: null
          },
          controls: {
            searchQuery: "Installer",
            category: "All",
            platform: "Windows",
            verification: "All",
            sort: "Last verified (newest)"
          },
          visibleCommandCount: 60,
          hasLoadMore: false
        }
      },
      {
        name: "invalid-values-canonicalized",
        route:
          "/dashboard?q=%20Windows%20&category=Nope&platform=Unknown&verification=invalid&sort=Broken&page=0",
        expected: {
          query: {
            q: "Windows",
            category: null,
            platform: null,
            verification: null,
            sort: null,
            page: null
          },
          controls: {
            searchQuery: "Windows",
            category: "All",
            platform: "All",
            verification: "All",
            sort: "Trust state"
          },
          visibleCommandCount: 60,
          hasLoadMore: false
        }
      }
    ];

    for (const permutation of cases) {
      const initialView = renderDashboard(loadScripts, permutation.route);
      await waitForDashboardData();

      await waitForUrlState(
        permutation.expected,
        `deep-link:${permutation.name}`,
        permutation.route
      );

      const normalizedRoute = `${window.location.pathname}${window.location.search}`;
      initialView.unmount();

      const refreshedView = renderDashboard(loadScripts, normalizedRoute);
      await waitForDashboardData();

      await waitForUrlState(
        permutation.expected,
        `refresh:${permutation.name}`,
        normalizedRoute
      );

      refreshedView.unmount();
    }
  }, URL_STATE_STRESS_TEST_TIMEOUT_MS);

  it("replays repeated back-forward navigation without URL-state divergence", async () => {
    const loadScripts = vi.fn().mockResolvedValue(makeDeterministicStressCatalog(180));
    const user = userEvent.setup();

    renderDashboard(loadScripts, "/dashboard?platform=Windows&page=2");
    await waitForDashboardData();

    const state0: UrlStateExpectation = {
      query: {
        q: null,
        category: null,
        platform: "Windows",
        verification: null,
        sort: null,
        page: null
      },
      controls: {
        searchQuery: "",
        category: "All",
        platform: "Windows",
        verification: "All",
        sort: "Trust state"
      },
      visibleCommandCount: 60,
      hasLoadMore: false
    };

    await waitForUrlState(state0, "initial-state", "/dashboard?platform=Windows");

    await user.selectOptions(screen.getByLabelText("Verification status"), "stale");
    const state1: UrlStateExpectation = {
      query: {
        q: null,
        category: null,
        platform: "Windows",
        verification: "stale",
        sort: null,
        page: null
      },
      controls: {
        searchQuery: "",
        category: "All",
        platform: "Windows",
        verification: "stale",
        sort: "Trust state"
      },
      visibleCommandCount: 30,
      hasLoadMore: false
    };
    await waitForUrlState(
      state1,
      "after-verification-filter",
      "/dashboard?platform=Windows&verification=stale"
    );

    await user.selectOptions(screen.getByLabelText("Sort by"), "Name (A-Z)");
    const state2: UrlStateExpectation = {
      query: {
        q: null,
        category: null,
        platform: "Windows",
        verification: "stale",
        sort: "Name (A-Z)",
        page: null
      },
      controls: {
        searchQuery: "",
        category: "All",
        platform: "Windows",
        verification: "stale",
        sort: "Name (A-Z)"
      },
      visibleCommandCount: 30,
      hasLoadMore: false
    };
    await waitForUrlState(
      state2,
      "after-sort",
      "/dashboard?platform=Windows&verification=stale&sort=Name%20(A-Z)"
    );

    fireEvent.change(screen.getByRole("searchbox"), {
      target: {
        value: "Windows"
      }
    });
    const state3: UrlStateExpectation = {
      query: {
        q: "Windows",
        category: null,
        platform: "Windows",
        verification: "stale",
        sort: "Name (A-Z)",
        page: null
      },
      controls: {
        searchQuery: "Windows",
        category: "All",
        platform: "Windows",
        verification: "stale",
        sort: "Name (A-Z)"
      },
      visibleCommandCount: 30,
      hasLoadMore: false
    };
    await waitForUrlState(
      state3,
      "after-search",
      "/dashboard?q=Windows&platform=Windows&verification=stale&sort=Name%20(A-Z)"
    );

    const backwardStates = [state2, state1, state0];
    const forwardStates = [state1, state2, state3];

    for (let cycle = 1; cycle <= 3; cycle += 1) {
      for (let index = 0; index < backwardStates.length; index += 1) {
        act(() => {
          window.history.back();
        });

        await waitForUrlState(
          backwardStates[index],
          `cycle-${cycle}-back-${index + 1}`,
          `${window.location.pathname}${window.location.search}`
        );
      }

      for (let index = 0; index < forwardStates.length; index += 1) {
        act(() => {
          window.history.forward();
        });

        await waitForUrlState(
          forwardStates[index],
          `cycle-${cycle}-forward-${index + 1}`,
          `${window.location.pathname}${window.location.search}`
        );
      }
    }
  }, URL_STATE_STRESS_TEST_TIMEOUT_MS);
});
