import { useEffect, useMemo, useState } from "react";
import { type NavigateOptions, useSearchParams } from "react-router-dom";
import { installerScripts } from "../data/installerScripts";
import { persistCatalogSnapshot, readCatalogSnapshot } from "../lib/catalogSnapshot";
import {
  ALL_FILTER_OPTION,
  filterInstallerScripts,
  getPlatformFilterOptions,
  getScriptVerificationStatus,
  getVerificationStatusFilterOptions,
  LAST_VERIFIED_SORT_OPTION,
  NAME_SORT_OPTION,
  sortInstallerScripts,
  TRUST_STATE_SORT_OPTION,
  UNKNOWN_FILTER_OPTION,
  type ScriptSortOption
} from "../lib/filterScripts";
import { InstallerCard } from "../components/InstallerCard";
import type { InstallerScript } from "../types";

type DashboardPageProps = {
  loadScripts?: () => Promise<InstallerScript[]>;
};

const defaultLoadScripts = async () => installerScripts;
const SORT_OPTIONS: ScriptSortOption[] = [
  TRUST_STATE_SORT_OPTION,
  LAST_VERIFIED_SORT_OPTION,
  NAME_SORT_OPTION
];
const SCRIPT_RENDER_BATCH_SIZE = 60;

const QUERY_PARAM_KEYS = {
  searchQuery: "q",
  category: "category",
  platform: "platform",
  verificationStatus: "verification",
  sort: "sort",
  page: "page"
} as const;

type DashboardQueryState = {
  searchQuery: string;
  selectedCategory: string;
  selectedPlatform: string;
  selectedVerificationStatus: string;
  selectedSort: ScriptSortOption;
  page: number;
};

const DEFAULT_QUERY_STATE: DashboardQueryState = {
  searchQuery: "",
  selectedCategory: ALL_FILTER_OPTION,
  selectedPlatform: ALL_FILTER_OPTION,
  selectedVerificationStatus: ALL_FILTER_OPTION,
  selectedSort: TRUST_STATE_SORT_OPTION,
  page: 1
};

function getQueryParamValue(searchParams: URLSearchParams, key: string): string {
  return searchParams.get(key)?.trim() ?? "";
}

function parseSortOption(value: string): ScriptSortOption {
  if (SORT_OPTIONS.includes(value as ScriptSortOption)) {
    return value as ScriptSortOption;
  }

  return TRUST_STATE_SORT_OPTION;
}

function parsePageNumber(value: string): number {
  const parsedValue = Number.parseInt(value, 10);
  if (Number.isNaN(parsedValue) || parsedValue < 1) {
    return DEFAULT_QUERY_STATE.page;
  }

  return parsedValue;
}

function parseQueryState(searchParams: URLSearchParams): DashboardQueryState {
  return {
    searchQuery: getQueryParamValue(searchParams, QUERY_PARAM_KEYS.searchQuery),
    selectedCategory:
      getQueryParamValue(searchParams, QUERY_PARAM_KEYS.category) || ALL_FILTER_OPTION,
    selectedPlatform:
      getQueryParamValue(searchParams, QUERY_PARAM_KEYS.platform) || ALL_FILTER_OPTION,
    selectedVerificationStatus:
      getQueryParamValue(searchParams, QUERY_PARAM_KEYS.verificationStatus) || ALL_FILTER_OPTION,
    selectedSort: parseSortOption(getQueryParamValue(searchParams, QUERY_PARAM_KEYS.sort)),
    page: parsePageNumber(getQueryParamValue(searchParams, QUERY_PARAM_KEYS.page))
  };
}

function setQueryParam(
  searchParams: URLSearchParams,
  key: string,
  value: string,
  defaultValue = ""
) {
  if (value.length === 0 || value === defaultValue) {
    searchParams.delete(key);
    return;
  }

  searchParams.set(key, value);
}

function serializeQueryState(
  sourceSearchParams: URLSearchParams,
  queryState: DashboardQueryState
): URLSearchParams {
  const nextSearchParams = new URLSearchParams(sourceSearchParams);

  for (const key of Object.values(QUERY_PARAM_KEYS)) {
    nextSearchParams.delete(key);
  }

  setQueryParam(nextSearchParams, QUERY_PARAM_KEYS.searchQuery, queryState.searchQuery);
  setQueryParam(
    nextSearchParams,
    QUERY_PARAM_KEYS.category,
    queryState.selectedCategory,
    DEFAULT_QUERY_STATE.selectedCategory
  );
  setQueryParam(
    nextSearchParams,
    QUERY_PARAM_KEYS.platform,
    queryState.selectedPlatform,
    DEFAULT_QUERY_STATE.selectedPlatform
  );
  setQueryParam(
    nextSearchParams,
    QUERY_PARAM_KEYS.verificationStatus,
    queryState.selectedVerificationStatus,
    DEFAULT_QUERY_STATE.selectedVerificationStatus
  );
  setQueryParam(
    nextSearchParams,
    QUERY_PARAM_KEYS.sort,
    queryState.selectedSort,
    DEFAULT_QUERY_STATE.selectedSort
  );
  setQueryParam(
    nextSearchParams,
    QUERY_PARAM_KEYS.page,
    String(queryState.page),
    String(DEFAULT_QUERY_STATE.page)
  );

  return nextSearchParams;
}

function formatSnapshotTimestamp(timestamp: string): string {
  const parsedTimestamp = new Date(timestamp);
  if (Number.isNaN(parsedTimestamp.getTime())) {
    return "unknown time";
  }

  return parsedTimestamp.toLocaleString();
}

export function DashboardPage({ loadScripts = defaultLoadScripts }: DashboardPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [scripts, setScripts] = useState<InstallerScript[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [fallbackSnapshotTimestamp, setFallbackSnapshotTimestamp] = useState<string | null>(null);
  const [refreshCounter, setRefreshCounter] = useState(0);
  const parsedQueryState = useMemo(() => parseQueryState(searchParams), [searchParams]);

  useEffect(() => {
    let ignoreResult = false;

    async function fetchScripts() {
      setLoadState("loading");
      try {
        const nextScripts = await loadScripts();
        if (!Array.isArray(nextScripts)) {
          throw new Error("Invalid installer catalog payload");
        }

        if (!ignoreResult) {
          setScripts(nextScripts);
          persistCatalogSnapshot(nextScripts);
          setFallbackSnapshotTimestamp(null);
          setLoadState("ready");
        }
      } catch {
        if (!ignoreResult) {
          const cachedSnapshot = readCatalogSnapshot();
          if (cachedSnapshot) {
            setScripts(cachedSnapshot.scripts);
            setFallbackSnapshotTimestamp(cachedSnapshot.cachedAt);
            setLoadState("ready");
          } else {
            setScripts([]);
            setFallbackSnapshotTimestamp(null);
            setLoadState("error");
          }
        }
      }
    }

    fetchScripts();

    return () => {
      ignoreResult = true;
    };
  }, [loadScripts, refreshCounter]);

  const categories = useMemo(() => {
    const unique = new Set(scripts.map((script) => script.category));
    return [ALL_FILTER_OPTION, ...Array.from(unique).sort((a, b) => a.localeCompare(b))];
  }, [scripts]);

  const platforms = useMemo(() => getPlatformFilterOptions(scripts), [scripts]);
  const verificationStatuses = useMemo(
    () => getVerificationStatusFilterOptions(scripts),
    [scripts]
  );

  const normalizedQueryState = useMemo(() => {
    if (loadState !== "ready") {
      return parsedQueryState;
    }

    return {
      ...parsedQueryState,
      selectedCategory: categories.includes(parsedQueryState.selectedCategory)
        ? parsedQueryState.selectedCategory
        : ALL_FILTER_OPTION,
      selectedPlatform: platforms.includes(parsedQueryState.selectedPlatform)
        ? parsedQueryState.selectedPlatform
        : ALL_FILTER_OPTION,
      selectedVerificationStatus: verificationStatuses.includes(
        parsedQueryState.selectedVerificationStatus
      )
        ? parsedQueryState.selectedVerificationStatus
        : ALL_FILTER_OPTION
    };
  }, [categories, loadState, parsedQueryState, platforms, verificationStatuses]);

  const filteredScripts = useMemo(
    () =>
      filterInstallerScripts(scripts, {
        searchQuery: normalizedQueryState.searchQuery,
        selectedCategory: normalizedQueryState.selectedCategory,
        selectedPlatform: normalizedQueryState.selectedPlatform,
        selectedVerificationStatus: normalizedQueryState.selectedVerificationStatus
      }),
    [
      normalizedQueryState.searchQuery,
      normalizedQueryState.selectedCategory,
      normalizedQueryState.selectedPlatform,
      normalizedQueryState.selectedVerificationStatus,
      scripts
    ]
  );
  const sortedScripts = useMemo(
    () => sortInstallerScripts(filteredScripts, normalizedQueryState.selectedSort),
    [filteredScripts, normalizedQueryState.selectedSort]
  );
  const maxPage = useMemo(
    () => Math.max(DEFAULT_QUERY_STATE.page, Math.ceil(sortedScripts.length / SCRIPT_RENDER_BATCH_SIZE)),
    [sortedScripts.length]
  );
  const queryState = useMemo(
    () =>
      loadState === "ready"
        ? {
            ...normalizedQueryState,
            page: Math.min(normalizedQueryState.page, maxPage)
          }
        : normalizedQueryState,
    [loadState, maxPage, normalizedQueryState]
  );
  const visibleScripts = useMemo(
    () => sortedScripts.slice(0, queryState.page * SCRIPT_RENDER_BATCH_SIZE),
    [queryState.page, sortedScripts]
  );
  const hasMoreScripts = queryState.page < maxPage;

  const unavailableTrustStateCount = useMemo(
    () => scripts.filter((script) => getScriptVerificationStatus(script) === UNKNOWN_FILTER_OPTION).length,
    [scripts]
  );

  const hasActiveFilters =
    queryState.searchQuery.trim().length > 0 ||
    queryState.selectedCategory !== ALL_FILTER_OPTION ||
    queryState.selectedPlatform !== ALL_FILTER_OPTION ||
    queryState.selectedVerificationStatus !== ALL_FILTER_OPTION ||
    queryState.selectedSort !== TRUST_STATE_SORT_OPTION;

  useEffect(() => {
    const nextSearchParams = serializeQueryState(searchParams, queryState);

    if (searchParams.toString() !== nextSearchParams.toString()) {
      setSearchParams(nextSearchParams, { replace: true });
    }
  }, [queryState, searchParams, setSearchParams]);

  function updateQueryState(
    updater: (currentQueryState: DashboardQueryState) => DashboardQueryState,
    navigateOptions?: NavigateOptions
  ) {
    const nextQueryState = updater(queryState);
    const boundedQueryState = {
      ...nextQueryState,
      page: Math.min(maxPage, Math.max(DEFAULT_QUERY_STATE.page, nextQueryState.page))
    };
    const nextSearchParams = serializeQueryState(searchParams, boundedQueryState);

    if (nextSearchParams.toString() === searchParams.toString()) {
      return;
    }

    setSearchParams(nextSearchParams, navigateOptions);
  }

  function resetFilters() {
    updateQueryState(() => DEFAULT_QUERY_STATE);
  }

  function loadMoreScripts() {
    updateQueryState((currentQueryState) => ({
      ...currentQueryState,
      page: Math.min(currentQueryState.page + 1, maxPage)
    }));
  }

  if (loadState === "loading") {
    return (
      <main className="dashboard">
        <section className="dashboard__hero">
          <h1>Installr Script Marketplace</h1>
          <p>Loading curated installer commands for your local setup.</p>
        </section>
        <section className="dashboard__status-panel" role="status" aria-live="polite">
          Loading installer commands...
        </section>
      </main>
    );
  }

  if (loadState === "error") {
    return (
      <main className="dashboard">
        <section className="dashboard__hero">
          <h1>Installr Script Marketplace</h1>
          <p>
            We could not load the installer catalog right now. Retry to continue browsing
            scripts.
          </p>
        </section>
        <section className="dashboard__status-panel dashboard__status-panel--error" role="alert">
          <p>Unable to load installer commands.</p>
          <button type="button" onClick={() => setRefreshCounter((count) => count + 1)}>
            Retry
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="dashboard">
      <section className="dashboard__hero">
        <h1>Installr Script Marketplace</h1>
        <p>
          Browse vetted setup commands, copy safely, and run them in your own terminal.
        </p>
      </section>

      <section className="dashboard__filters" aria-label="Script filters">
        <label htmlFor="script-search">
          Search commands
          <input
            id="script-search"
            type="search"
            placeholder="Search by tool, command, category, or description"
            value={queryState.searchQuery}
            onChange={(event) =>
              updateQueryState((currentQueryState) => ({
                ...currentQueryState,
                searchQuery: event.target.value,
                page: DEFAULT_QUERY_STATE.page
              }))
            }
          />
        </label>

        <label htmlFor="script-category">
          Category
          <select
            id="script-category"
            value={queryState.selectedCategory}
            onChange={(event) =>
              updateQueryState((currentQueryState) => ({
                ...currentQueryState,
                selectedCategory: event.target.value,
                page: DEFAULT_QUERY_STATE.page
              }))
            }
          >
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>

        <label htmlFor="script-platform">
          Platform
          <select
            id="script-platform"
            value={queryState.selectedPlatform}
            onChange={(event) =>
              updateQueryState((currentQueryState) => ({
                ...currentQueryState,
                selectedPlatform: event.target.value,
                page: DEFAULT_QUERY_STATE.page
              }))
            }
          >
            {platforms.map((platform) => (
              <option key={platform} value={platform}>
                {platform}
              </option>
            ))}
          </select>
        </label>

        <label htmlFor="script-verification-status">
          Verification status
          <select
            id="script-verification-status"
            value={queryState.selectedVerificationStatus}
            onChange={(event) =>
              updateQueryState((currentQueryState) => ({
                ...currentQueryState,
                selectedVerificationStatus: event.target.value,
                page: DEFAULT_QUERY_STATE.page
              }))
            }
          >
            {verificationStatuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </label>

        <label htmlFor="script-sort">
          Sort by
          <select
            id="script-sort"
            value={queryState.selectedSort}
            onChange={(event) =>
              updateQueryState((currentQueryState) => ({
                ...currentQueryState,
                selectedSort: event.target.value as ScriptSortOption,
                page: DEFAULT_QUERY_STATE.page
              }))
            }
          >
            {SORT_OPTIONS.map((sortOption) => (
              <option key={sortOption} value={sortOption}>
                {sortOption}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className="dashboard__reset-button"
          onClick={resetFilters}
          disabled={!hasActiveFilters}
        >
          Reset filters
        </button>
      </section>

      {fallbackSnapshotTimestamp ? (
        <section className="dashboard__status-panel dashboard__status-panel--stale" role="status">
          <p>
            Showing a last-known-good catalog snapshot from{" "}
            <strong>{formatSnapshotTimestamp(fallbackSnapshotTimestamp)}</strong>. Data may be
            stale.
          </p>
          <button type="button" onClick={() => setRefreshCounter((count) => count + 1)}>
            Retry live catalog fetch
          </button>
        </section>
      ) : null}

      <section className="dashboard__summary" aria-live="polite">
        Showing {sortedScripts.length} of {scripts.length} command
        {scripts.length === 1 ? "" : "s"}
      </section>

      {unavailableTrustStateCount > 0 ? (
        <section className="dashboard__status-panel dashboard__status-panel--warning" role="status">
          Verification metadata is unavailable for {unavailableTrustStateCount} command
          {unavailableTrustStateCount === 1 ? "" : "s"}. Use the{" "}
          <strong>Verification status</strong> filter and select <strong>Unknown</strong> to
          review them.
        </section>
      ) : null}

      <section className="dashboard__grid" aria-label="Installer Scripts">
        {scripts.length === 0 ? (
          <article className="dashboard__empty-state" role="status">
            <h2>No installer commands available</h2>
            <p>No scripts are published yet. Add entries to the catalog and reload.</p>
          </article>
        ) : sortedScripts.length === 0 ? (
          <article className="dashboard__empty-state" role="status">
            <h2>No commands match these filters</h2>
            <p>Try a broader search or reset filters to view the full catalog.</p>
            <button type="button" onClick={resetFilters}>
              Clear filters
            </button>
          </article>
        ) : (
          visibleScripts.map((script) => <InstallerCard key={script.id} script={script} />)
        )}
      </section>

      {hasMoreScripts ? (
        <section className="dashboard__pagination" role="status" aria-live="polite">
          <p>
            Rendering {visibleScripts.length} of {sortedScripts.length} matching commands for
            responsiveness.
          </p>
          <button type="button" onClick={loadMoreScripts}>
            Load more commands
          </button>
        </section>
      ) : null}
    </main>
  );
}
