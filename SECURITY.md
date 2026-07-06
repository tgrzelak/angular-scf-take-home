# Application Security (SECURITY.md)

This document contains a security analysis for a Single Page Application (SPA) operating in the Supply Chain Finance (SCF) Fintech domain.

---

## 1. Session Token (Access Token) Storage

Storing authorization secrets (e.g., JWT) in a client-side SPA represents a trade-off between XSS (Cross-Site Scripting) exposure and CSRF (Cross-Site Request Forgery) exposure.

| Storage Method | Pros | Cons |
| :--- | :--- | :--- |
| **localStorage / sessionStorage** | • Simple implementation.<br>• Works out of the box with CORS.<br>• Easy to fetch and append in Authorization headers to subdomains. | • Highly vulnerable to XSS. Any malicious script executed in the browser can instantly read the storage and exfiltrate tokens. |
| **In-Memory (Variable)** | • Secure against exfiltration. Malicious scripts cannot easily inspect closed closures or private memory properties. | • Token is lost on browser page refreshes (F5). Requires silent refresh mechanisms (e.g., iframe or background `/refresh` calls). |
| **HttpOnly & Secure Cookies** | • Total protection against token exfiltration via XSS (JavaScript cannot access HttpOnly cookies). | • Vulnerable to CSRF attacks. Requires solid anti-CSRF defenses (e.g., CSRF tokens, `X-Requested-With` headers, and `SameSite=Strict/Lax`). |

### My stance on Refresh Tokens on the frontend:
Storing long-lived `Refresh Tokens` directly in browser-accessible storage (like localStorage) is a major security flaw in a financial context. Instead, the Refresh Token should be stored **exclusively in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie** bound to the `/api/auth/refresh` endpoint. The frontend does not need to know or read the refresh token value—when the access token (held in memory) expires, a simple POST request to the refresh endpoint will automatically carry the secure cookie, returning a new short-lived access token.

---

## 2. XSS Vulnerabilities in Angular (Despite Default Escaping)

While Angular automatically encodes expressions bound in interpolation bindings `{{ }}`, XSS attacks can still bypass this protection via:

1.  **Improper use of `DomSanitizer` to trust unsafe values**:
    *   *Mechanism*: Developers trying to render rich-text data (e.g. invoice comments) may invoke methods like `bypassSecurityTrustHtml` or `bypassSecurityTrustScript`. This bypasses Angular's built-in sanitizer.
    *   *Mitigation*: Avoid using `bypassSecurityTrust...` APIs. If HTML rendering is required, run the markup through an external sanitization library (such as **DOMPurify**) before passing it to the view.
2.  **Direct DOM mutations using `ElementRef` and raw JS**:
    *   *Mechanism*: Injecting `ElementRef` and updating properties directly: `this.elementRef.nativeElement.innerHTML = inputSource`.
    *   *Mitigation*: Do not bypass Angular's templates. Use safe declarative bindings (`[textContent]`, `@if`, `@for`). If DOM access is required, write mutations safely using `Renderer2`.

---

## 3. Startup CSP (Content Security Policy) Design

For a Fintech application, I recommend the following starter CSP header (passed in HTTP responses):

```http
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://api.scf.example; frame-ancestors 'none'; upgrade-insecure-requests; block-all-mixed-content;
```

### What usually breaks when CSP is turned on?
1.  **Inline CSS and Javascript blocks**: Direct `<style>` or `<script>` tags in `index.html` will be blocked. Event handlers like `onclick="..."` will fail.
2.  **External CDNs**: Dynamic resources (such as Google Fonts or FontAwesome) will fail to load if their domains are missing from the `connect-src` or `script-src` rules.
3.  **Dynamic code evaluation**: Old libraries relying on `eval()` or `Function()` will fail unless `'unsafe-eval'` is declared (which should be avoided).

### How to roll out CSP to production without downtime?
Adopt a **Report-Only** strategy before enforcement:
1.  Deploy the policy using the `Content-Security-Policy-Report-Only` header pointing to a collector URL: `report-uri /api/csp-report`.
2.  The browser will load resources normally but send JSON payload alerts whenever a rule is violated.
3.  Collect and analyze reports for 2-4 weeks, adding valid domains to the allowed lists.
4.  Once violations drop to zero, promote the header to full enforcement using `Content-Security-Policy`.

---

## 4. Frontend Permission Checks: "Frontend permission checks are UX, not a security control."

### Explanation:
A user has complete control over the JavaScript files running in their browser. They can open Chrome DevTools, override state variables (such as setting `hasFinancingPermission` to `true`), modify code execution flows, or enable disabled buttons manually in the DOM. Consequently, frontend restrictions are purely user experience optimizations (UX)—hiding options users cannot perform to keep the UI clean. **True access control must always be enforced on the backend** before executing the database transactions.

### Synchronizing Frontend and Backend Permissions:
1.  **Single Source of Truth**: User permissions are resolved by the server during login or via a profile endpoint (e.g. `permissions: ["supplier:financing"]`).
2.  **Global Reactive Auth Stores**: The frontend updates its global `AuthStore` with these credentials on initialization.
3.  **Cryptographically Signed Tokens (JWT)**: Include permissions within the claims of a signed JWT token. The backend verifies the cryptographic signature on every incoming request. If the user overrides claims on the client, the backend detects the mismatch because the JWT signature becomes invalid.

---

## 5. Two Most Relevant OWASP Top 10 Vulnerabilities for this SPA

1.  **A01:2021 – Broken Access Control**
    *   *Why*: In an SCF platform, it is critical that Supplier A cannot view or request financing for invoices owned by Supplier B. Because financing is requested via a simple identifier `requestFinancing(invoiceId)`, the API is exposed to IDOR (Insecure Direct Object Reference). The backend must validate that the authenticated session is indeed the issuer or buyer linked to the requested `invoiceId`.
2.  **A03:2021 – Injection (Specifically Stored XSS)**
    *   *Why*: The platform accepts data input from suppliers (e.g., company names, invoice numbers, routing references). If these strings are rendered unsanitized in the financier's management console, an attacker could hijack the session of an administrator approving cash allocations, leading to unauthorized withdrawals.
