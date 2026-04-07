# Installr

Installer scripts marketplace dashboard.

## Quick Start

```bash
npm install
npm run dev
```

App route:

- `http://localhost:5173/#/dashboard`

## Scripts

```bash
npm run dev
npm run test
npm run test:coverage
npm run typecheck
npm run lint
npm run build
npm run preview
npm run check
```

## Quality Standards

- Type safety: strict TypeScript enforced through `npm run typecheck`.
- Linting: ESLint with TypeScript, React Hooks, and accessibility checks.
- Formatting: Prettier plus `.editorconfig` for consistent formatting.
- Test coverage: Vitest coverage thresholds set to:
  - lines/statements/functions: 80%
  - branches: 70%
- CI gate: `npm run check` runs typecheck, lint, coverage, and build.

## Data Model

Installer scripts are defined in `src/data/installerScripts.ts`.

Each script entry must include:

- `id`: stable key
- `name`: tool display name
- `category`: filter group label
- `command`: install command string
- `description`: short user-facing summary
- `platformNotes`: OS/runtime notes
- `trustSafetyNotes`: security/trust guidance

Example shape:

```ts
{
  id: "paperclip-onboard",
  name: "Paperclip",
  category: "Developer Tools",
  command: "npx paperclipai onboard --yes",
  description: "Bootstrap and onboard a local Paperclip workspace with defaults.",
  platformNotes: "Works on macOS, Linux, and Windows with Node.js 18+.",
  trustSafetyNotes: "Review package source and lock Node version before production rollout."
}
```

## Adding a New Script Card

1. Add a new object in `src/data/installerScripts.ts` following the data model.
2. Ensure `id` is unique and `category` uses the desired filter label.
3. Run `npm run test` to verify rendering and filter behavior.
4. Run `npm run build` before shipping.
