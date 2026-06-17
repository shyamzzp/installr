import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import App from "./App";
import { installerScripts } from "./data/installerScripts";

function renderApp() {
  return render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <App />
    </MemoryRouter>
  );
}

describe("Installer marketplace dashboard", () => {
  it("renders loading state then seeded scripts including paperclip onboard command", async () => {
    renderApp();
    const categoryCount = new Set(installerScripts.map((script) => script.category)).size;

    expect(screen.getByText("Loading installer commands...")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Paperclip" })).toBeInTheDocument();
    expect(
      screen.getByText("npx paperclipai onboard --yes", { exact: false })
    ).toBeInTheDocument();
    expect(installerScripts.length).toBeGreaterThanOrEqual(12);
    expect(categoryCount).toBeGreaterThanOrEqual(4);
    expect(
      screen.getByText(
        `Showing ${installerScripts.length} of ${installerScripts.length} commands`,
        { exact: false }
      )
    ).toBeInTheDocument();
  });

  it("filters scripts by category and search text", async () => {
    renderApp();
    const user = userEvent.setup();
    await screen.findByRole("heading", { name: "Paperclip" });

    const category = screen.getByLabelText("Category");
    await user.selectOptions(category, "Python");

    expect(screen.getByRole("heading", { name: "Python via pipx" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "uv" })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Paperclip" })
    ).not.toBeInTheDocument();

    const search = screen.getByRole("searchbox");
    await user.type(search, "uv");

    expect(screen.getByRole("heading", { name: "uv" })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Python via pipx" })
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(`Showing 1 of ${installerScripts.length} commands`, { exact: false })
    ).toBeInTheDocument();
  });

  it("shows an actionable empty result state and lets user clear filters", async () => {
    renderApp();
    const user = userEvent.setup();
    await screen.findByRole("heading", { name: "Paperclip" });

    const search = screen.getByRole("searchbox");
    await user.type(search, "no-match-term");

    expect(screen.getByRole("heading", { name: "No commands match these filters" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(await screen.findByRole("heading", { name: "Paperclip" })).toBeInTheDocument();
    expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("");
    expect((screen.getByLabelText("Category") as HTMLSelectElement).value).toBe("All");
    expect((screen.getByLabelText("Platform") as HTMLSelectElement).value).toBe("All");
    expect((screen.getByLabelText("Verification status") as HTMLSelectElement).value).toBe(
      "All"
    );
  });
});
