import type { InstallerScript } from "../types";

export function filterInstallerScripts(
  scripts: InstallerScript[],
  searchQuery: string,
  selectedCategory: string
): InstallerScript[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return scripts.filter((script) => {
    const matchesCategory =
      selectedCategory === "All" || script.category === selectedCategory;

    if (!matchesCategory) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    const searchableText = [
      script.name,
      script.category,
      script.description,
      script.command
    ]
      .join(" ")
      .toLowerCase();

    return searchableText.includes(normalizedQuery);
  });
}
