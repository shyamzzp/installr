import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import App from "./App";

function renderApp() {
  return render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <App />
    </MemoryRouter>
  );
}

describe("Installer marketplace dashboard", () => {
  it("renders seeded scripts including paperclip onboard command", () => {
    renderApp();

    expect(
      screen.getByText("npx paperclipai onboard --yes", { exact: false })
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Paperclip" })).toBeInTheDocument();
    expect(
      screen.getByText("Showing 4 of 4 scripts", { exact: false })
    ).toBeInTheDocument();
  });

  it("filters scripts by category and search text", async () => {
    renderApp();
    const user = userEvent.setup();

    const category = screen.getByRole("combobox");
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
      screen.getByText("Showing 1 of 4 scripts", { exact: false })
    ).toBeInTheDocument();
  });
});
