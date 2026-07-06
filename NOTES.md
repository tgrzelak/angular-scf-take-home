# Notes and Future Development (NOTES.md)

This document describes the simplifications made in this project due to take-home time constraints and outlines future development plans if given more time.

---

## ✂️ What was simplified/cut for time:

1.  **Full Nx Workspace**:
    *   *Simplification*: Instead of generating a full Nx Monorepo via `npx create-nx-workspace`, we structured the folders under `libs/` using public `index.ts` entry points (barrels) to simulate module boundaries. In a production monorepo, Nx would configure ESLint rules to fail the build if import rules are violated.
2.  **GraphQL Codegen and Apollo Client**:
    *   *Simplification*: The GraphQL API and union results are simulated manually in the `MockApolloService`. In a production setting, we would set up `@graphql-codegen/cli` to auto-generate TypeScript interfaces directly from `.graphql` schema files.
3.  **End-to-End Testing (Cypress / Playwright)**:
    *   *Simplification*: Skip E2E tool setups to save package installation time. Core business rules were instead fully tested via rapid unit and integration tests using Jest.

---

## 🚀 What I would do with another day:

1.  **Full E2E Testing**:
    *   Write Cypress or Playwright tests simulating complete user interaction flows (e.g., toggling permissions, requesting financing, checking state changes, and verifying error rollbacks in the DOM).
2.  **Apollo Client & GraphQL Codegen Integration**:
    *   Bind a live Apollo Client instance and generate strongly-typed hooks based on GraphQL queries.
3.  **Strict ESLint Module Boundaries**:
    *   Configure ESLint boundaries to programmatically restrict imports, ensuring UI libraries never directly read from data access stores.
4.  **UI Components Library (e.g., Taiga UI / Angular Material)**:
    *   Integrate a complete component library for polished tables, paging controls, and toast notifications.
