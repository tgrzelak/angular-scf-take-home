# Architectural Notes (ARCHITECTURE.md)

This document contains answers to the architectural questions asked in the take-home task.

---

## 1. Why split into `data-access` / `util (domain)` / `feature` / `ui`?
This division (aligned with DDD recommendations and Nx workspace patterns) enforces directional dependencies and strict separation of concerns:
*   **util (domain)**: Pure business logic, invariants, value objects, and types. Imports nothing (0 dependencies).
*   **data-access**: Infrastructure layer handling API communication (GraphQL/Apollo) and state management. Depends only on the domain.
*   **ui**: Pure presentational components. Depend only on domain types. Do not inject services or stores.
*   **feature**: Smart containers binding UI presentational layers to state layers.

### One concrete bug the "ui imports no services" rule prevents:
**Subscription leaks and hidden states (Side Effects/Memory Leaks) during component re-rendering.**
If a presentational component (e.g., an invoice list row) directly injects an HTTP service or store to fetch e.g., real-time exchange rates on initialization, re-rendering this component inside a list (`@for`) would trigger multiple redundant network requests in the background. Moreover, it creates memory leaks if these subscriptions are not carefully destroyed. It also makes unit testing the presentational layout impossible without mock-injecting the entire DI container hierarchy.

---

## 2. State Ownership: Global Store vs SignalStore vs Local Signal
My rule of thumb for choosing state management:
1.  **Global Store (e.g., NgRx Global Store / Global SignalStore)**: Data that must be shared across multiple independent application domains and persists throughout the user session (e.g., logged-in user profile, global permission tokens, shopping cart contents, locale config).
2.  **Feature SignalStore (module-scoped store)**: State specific to a particular domain/screen that lives only as long as the user resides in that section (e.g., invoice collection, search criteria, loading indicators in the Invoicing module).
3.  **Local Signal (component-scoped)**: Purely local state controlling UI behavior that does not interest any external module (e.g., panel expansion `isExpanded = signal(false)`, focus states, local form validations).

### Where does each go in this feature?
*   **Global SignalStore (`AuthStore`)**: Handles current user profile and permission strings (`supplier:financing`). This is cross-cutting data required by invoicing, payments, and navigation.
*   **Feature SignalStore (`InvoiceStore`)**: Manages the invoice list, active filters, and financing action status.
*   **Local Signal (or input/output bindings)**: UI components (`InvoiceFilterComponent` and `InvoiceListUiComponent`) do not use stores. They use simple inputs and bubble up modifications using `output()`.

### Where do teams usually get it wrong?
Teams often **over-globalize local states** (e.g., saving a simple search query string or tooltip visibility flag in the global NgRx store), which generates massive boilerplate and degrades performance. Alternatively, they **create local stateful services with incorrect lifecycles** (e.g., declaring the invoice store as `providedIn: 'root'`, causing search filters and stale records to persist when a user leaves the invoicing module and returns later. The correct solution is to declare the store in the feature component's `providers: [InvoiceStore]` array).

---

## 3. Working in Zoneless Mode (without Zone.js)
In this project, Angular was initialized using the `--zoneless=true` flag. This removes the `zone.js` library entirely and shifts the change detection cycle to rely 100% on Signals notifications.

### What changes in our code?
The application no longer relies on automatic dirty checking of the entire component tree on every asynchronous event (setTimeout, clicks, network responses). Interfacial updates are triggered directly by signals pushing notifications, or RxJS streams mapped into the templates. We use `ChangeDetectionStrategy.OnPush` throughout, resulting in highly performant rendering cycles.

### What breaks in legacy applications during a zoneless migration?
1.  **Direct object mutations without signals**: Codes like `this.invoices.push(newInvoice)` inside an HTTP subscription will not trigger change detection if `invoices` is a plain array field. Under Zoneless, the UI will not refresh.
2.  **External JS libraries unaware of Angular**: Events triggered by jQuery plugins, charting libraries, or mapping tools that mutate component data will go unnoticed by Angular.
3.  **Missing `async` pipe in templates**: Subscribing to RxJS streams inside TS components and assigning outputs to plain instance fields without manually invoking `ChangeDetectorRef.markForCheck()`.

### How to locate these spots?
*   Disable Zone.js temporarily in the application bootstrap (`provideExperimentalZonelessChangeDetection()`) and execute Cypress/Playwright integration tests. Any user interaction that fails to update the viewport identifies a lack of signal reactivity.
*   Apply ESLint rules that enforce the use of Signals or flag plain mutations of component state properties inside async callbacks.

---

## 4. Sharing Data Without Circular Dependencies
Scenario: A new `payments` domain requires the supplier's identity (from `auth`) and some invoice summary details (from `invoicing`).

### How to solve this cleanly?
To avoid circular dependency chains (`invoicing` <-> `payments` or `auth` <-> `invoicing`) and prevent bloating into a "god-library":
1.  **Extract shared models to a lightweight Util library (e.g., `libs/shared/domain`)**:
    Create a shared library holding pure interfaces/types like `SupplierIdentity` and `InvoiceSummary`. Both `invoicing`, `auth`, and `payments` import from this shared library.
2.  **Communicate via events or a mediator pattern**:
    The `payments` domain should not import the internal stores of `invoicing`. We should implement a shell mediator/orchestrator component that reads from the invoicing store and dispatches payloads to the payments store, or use a global Event Bus.
3.  **Design decoupled aggregates (DDD Bounded Contexts)**:
    An invoice in the `payments` context is not the same entity as an invoice in `invoicing`. The payment system only cares about the payable amount, currency, and destination account. Declare a custom `PaymentInvoice` interface inside the `payments` library, and perform structural mapping at boundaries.
