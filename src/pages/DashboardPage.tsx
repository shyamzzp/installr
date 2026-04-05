import { useMemo, useState } from "react";
import { installerScripts } from "../data/installerScripts";
import { filterInstallerScripts } from "../lib/filterScripts";
import { InstallerCard } from "../components/InstallerCard";

export function DashboardPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  const categories = useMemo(() => {
    const unique = new Set(installerScripts.map((script) => script.category));
    return ["All", ...unique];
  }, []);

  const filteredScripts = useMemo(
    () => filterInstallerScripts(installerScripts, searchQuery, selectedCategory),
    [searchQuery, selectedCategory]
  );

  return (
    <main className="dashboard">
      <section className="dashboard__hero">
        <h1>Installer Marketplace</h1>
        <p>
          Discover vetted install commands, copy safely, and run them in your own
          terminal environment.
        </p>
      </section>

      <section className="dashboard__filters" aria-label="Script Filters">
        <label>
          Search scripts
          <input
            type="search"
            placeholder="Search by tool, command, or category"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
        </label>

        <label>
          Category
          <select
            value={selectedCategory}
            onChange={(event) => setSelectedCategory(event.target.value)}
          >
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>
      </section>

      <section className="dashboard__summary" aria-live="polite">
        Showing {filteredScripts.length} of {installerScripts.length} scripts
      </section>

      <section className="dashboard__grid" aria-label="Installer Scripts">
        {filteredScripts.map((script) => (
          <InstallerCard key={script.id} script={script} />
        ))}
      </section>
    </main>
  );
}
