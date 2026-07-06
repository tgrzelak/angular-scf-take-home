# Invoice Financing Project (Supply Chain Finance)

This project represents a slice of a Supply Chain Finance (SCF) platform, allowing suppliers to view their invoices, filter them by buyer and status, and request early financing for approved invoices (`APPROVED`).

---

## 🛠️ How to Run and Test the Project

The application is built using the latest **Angular 19/22** in **Zoneless** mode (100% signal-based change detection) and uses the **Jest** test runner.

### Local Setup:
1. Install dependencies:
   ```bash
   npm install --legacy-peer-deps
   ```
   *(The `--legacy-peer-deps` flag is needed due to peer dependency conflicts between `@ngrx/signals` v21 and Angular v22).*
2. Start the local development server:
   ```bash
   npm start
   ```
3. Open your browser at: [http://localhost:4200](http://localhost:4200)

### Running Tests:
Run the unit test suite via Jest:
```bash
npm test
```

### Building for Production:
```bash
npm run build
```

---

## 📐 Module Boundaries Configuration (Nx Module Boundaries)

The project mimics an Nx layer-based monorepo structure. The code is divided into components inside the `libs/` directory:
1.  `libs/auth/data-access`
2.  `libs/invoicing/domain`
3.  `libs/invoicing/data-access`
4.  `libs/invoicing/ui`
5.  `libs/invoicing/feature-list`

### Configuring `@nx/enforce-module-boundaries`
In a real Nx monorepo, we would attach tags in each library's `project.json` file:
*   `libs/auth/data-access` -> tags: `["scope:auth", "type:data-access"]`
*   `libs/invoicing/domain` -> tags: `["scope:invoicing", "type:domain"]`
*   `libs/invoicing/data-access` -> tags: `["scope:invoicing", "type:data-access"]`
*   `libs/invoicing/ui` -> tags: `["scope:invoicing", "type:ui"]`
*   `libs/invoicing/feature-list` -> tags: `["scope:invoicing", "type:feature"]`

In `.eslintrc.json`, the dependency constraint rules would be defined as:
```json
"@nx/enforce-module-boundaries": [
  "error",
  {
    "enforceBuildableLibDependency": true,
    "allow": [],
    "depConstraints": [
      {
        "sourceTag": "type:domain",
        "onlyDependOnLibsWithTags": []
      },
      {
        "sourceTag": "type:ui",
        "onlyDependOnLibsWithTags": ["type:domain"]
      },
      {
        "sourceTag": "type:data-access",
        "onlyDependOnLibsWithTags": ["type:domain"]
      },
      {
        "sourceTag": "type:feature",
        "onlyDependOnLibsWithTags": ["type:data-access", "type:ui", "type:domain"]
      }
    ]
  }
]
```

### Linting failures on dependency violations:
1.  **UI library attempts to import a service/store**: If a file in `libs/invoicing/ui/` imports `InvoiceStore` from `libs/invoicing/data-access`, ESLint flags:
    *`A project tagged with "type:ui" can only depend on projects tagged with "type:domain"`*.
2.  **Domain library imports outside domain**: If a domain file imports a UI component or service, ESLint flags:
    *`A project tagged with "type:domain" cannot depend on any other projects`*.
3.  **Bypassing public API barrels (`index.ts`)**: Importing deep files (e.g. `import { Store } from '../data-access/src/invoice.store'`) triggers:
    *`Deep import into library is not allowed. Import only through its public index.ts entrypoint.`*

---

## 💾 State Ownership Decision

*   **Current User Session & Permissions (`AuthStore`)**:
    The logged-in user profile and permissions (e.g., `supplier:financing`) live in a dedicated global `AuthStore` (registered as a root service `providedIn: 'root'`). User sessions represent cross-cutting concerns accessed by multiple modules (invoicing, payments, navbar). Signals in the global store allow instant reactive adjustments to user switches.
*   **Invoice Collection & Filters (`InvoiceStore`)**:
    Encapsulated inside the invoicing bounded context under `libs/invoicing/data-access`. This store handles invoice fetching, status/search filters, and the request process. Encapsulating this state prevents leakages to other domains like payments, which should not have visibility over active invoice list filters.

---

## 🔒 Type Safety and Business Invariants

1.  **Constrained Invoice States**: We used a discriminated union for `Invoice` shapes. The `ApprovedInvoice` state guarantees the presence of the `financingOffer` object, whereas other states make it unavailable on type level.
2.  **Branded Permissions Token**: To block unauthorized financing request attempts, we created a branded `SupplierFinancingPermission` token. The token cannot be declared manually and is only resolved through a successful validation in `checkSupplierFinancingPermission`. The `InvoiceStore` request signature requires this token as an argument.
3.  **Exhaustive Response Handling**: Mutations return a GraphQL union result handled via switch statements ending in `const _exhaustive: never = result.code`. If a new error code is added to the enum, typescript halts build compilation until the case is covered.
