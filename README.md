# Dynamic URL Extension (`dynamic-url`) for HTMX

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)

**Resolve `{placeholders}` in HTMX request URLs based on your application's JavaScript state.**

This extension allows you to use placeholder variables (`{myVar}`) within URL paths defined in `hx-*` attributes (like `hx-get`, `hx-post`, `hx-action`, etc.). It dynamically resolves these variables against a configured JavaScript function just before the HTTP request is made, keeping your HTML clean and declarative. It supports **HTMX 1.x, 2.x, and 4.x**.

## Table of Contents

* [Motivation](#motivation)
* [Features](#features)
* [Installation](#installation)
    * [CDN (Recommended)](#cdn-recommended)
    * [Local File](#local-file)
* [Usage](#usage)
* [Configuration](#configuration)
    * [`htmx.config.dynamicUrlResolver`](#htmxconfigdynamicurlresolver-recommended)
    * [`htmx.config.dynamicUrlAllowWindowFallback`](#htmxconfigdynamicurlallowwindowfallback-optional)
* [Comparison with `htmx-ext-path-params`](#comparison-with-htmx-ext-path-params)
* [Placeholder Resolution Logic](#placeholder-resolution-logic)
* [Examples](#examples)
    * [Running the Examples](#running-the-examples)
* [Security Considerations](#security-considerations)
    * [CSP Compliance](#csp-compliance)
    * [Input Handling & URL Encoding](#input-handling--url-encoding)
    * [Regex Safety](#regex-safety)
    * [Subresource Integrity (SRI)](#subresource-integrity-sri)
* [Testing](#testing)
* [Contributing](#contributing)
* [License](#license)

## Motivation

When using HTMX, you often need to make requests to URLs that depend on the current client-side state (e.g., the ID of the currently selected user, the active theme, etc.). Traditionally, this might involve:

* Writing JavaScript listeners for `htmx:configRequest` (HTMX 1.x/2.x) or `htmx:config:request` (HTMX 4) to manually modify `evt.detail.path` or `evt.detail.parameters`.
* Embedding state directly into HTML attributes, which can become messy.

The `dynamic-url` extension provides a cleaner, declarative approach. You define your URLs with intuitive placeholders directly in your `hx-*` attributes, and configure a central resolver function to supply the dynamic values from your application's state, regardless of how you manage that state (vanilla JS, Nano Stores, Zustand, Signals, etc.).

## Features

* **Declarative URLs:** Use simple `{placeholder}` syntax within `hx-*` URL attributes.
* **Centralized Logic:** Define a single JavaScript resolver function (`dynamicUrlResolver`) to fetch dynamic values.
* **State Agnostic:** Works with any JavaScript state management approach (global variables, modules, stores, atoms, signals, etc.).
* **Optional Fallback:** Can optionally fallback to resolving variables against the global `window` object (use with caution).
* **Multiple Placeholders:** Supports resolving multiple placeholders within a single URL (e.g., `/users/{userId}/items/{itemId}`).
* **Secure:** CSP compliant, uses safe placeholder detection, and applies standard URL encoding.

## Installation

Include the extension script **after** HTMX has been loaded.

### CDN (Recommended)

Use the jsDelivr CDN to load the extension. The examples below pin an immutable version tag (`@v1.3.0`) together with its SRI hash. HTMX 1.x, 2.x and 4.x are supported (the example loads HTMX 2.0.11); swap the HTMX script for the major line you use. Never reference `@main` with an `integrity` attribute: the file behind a branch changes, so the hash would break.

**Minified (Recommended for Production):**
```html
<script src="https://unpkg.com/htmx.org@2.0.11/dist/htmx.min.js" integrity="sha384-2OatzQy1H+Zd/IIrjr1TcuDGqLXeHhbooAyJY1KdQMKnr4LZ22k31GBLdYKHmVjg" crossorigin="anonymous"></script>

<script src="https://cdn.jsdelivr.net/gh/FumingPower3925/htmx-dynamic-url@v1.3.0/dist/dynamic-url.min.js" integrity="sha384-DBH+DX4xlS07ponyC57xRiDEiXqg/x6e4XIxfcG6fAM9VwZgXVPJ1QbIoCToQvR4" crossorigin="anonymous"></script>
```

**Source (for debugging):**
```html
<script src="https://unpkg.com/htmx.org@2.0.11/dist/htmx.js" integrity="sha384-gmJEF2eAKY4e+FDN+qtKIivWyb6ANwDB7JUdUybKgQspPKyEX/pIRZG/0uaRoW2C" crossorigin="anonymous"></script>

<script src="https://cdn.jsdelivr.net/gh/FumingPower3925/htmx-dynamic-url@v1.3.0/src/dynamic-url.js" integrity="sha384-ShqpVmoavZorlsxq3hy9k5B+5La14/cIp1BLVXNnhD8askWNCwvL6iiJDShooXox" crossorigin="anonymous"></script>
```
> **Note:** The SRI hashes above are for the exact `v1.3.0` and HTMX 2.0.11 files. When you change a version, regenerate the hash (e.g., via [srihash.org](https://www.srihash.org/) or `openssl dgst -sha384 -binary FILE | openssl base64 -A`). Release assets also include a `SHA384SUMS` file with hex digests for `sha384sum -c SHA384SUMS` (these are not the base64 `sha384-...` values used in `integrity` attributes).

### Local File

Alternatively, download the file from the `dist/` or `src/` directory of this repository and include it locally:

**Minified:**
```html
<script src="path/to/htmx.min.js"></script>
<script src="path/to/your/vendor/dynamic-url.min.js"></script>
```
**Source:**
```html
<script src="path/to/htmx.js"></script>
<script src="path/to/your/vendor/dynamic-url.js"></script>
```

## Usage

1.  **Activate the Extension:**
    * **HTMX 1.x / 2.x:** Add the `hx-ext="dynamic-url"` attribute to a parent element (like `<body>`) or directly on elements using dynamic URLs.
      ```html
      <body hx-ext="dynamic-url">
        ...
      </body>
      ```
    * **HTMX 4.x:** Extensions are active globally once the script is loaded (`hx-ext` was removed in HTMX 4). You do not need `hx-ext`, though existing `hx-ext="dynamic-url"` attributes remain harmless during migration. To restrict which extensions may register, whitelist `'dynamic-url'` in your HTMX config meta tag:
      ```html
      <meta name="htmx-config" content='{"extensions": "dynamic-url"}'>
      ```

2.  **Use Placeholders:** Use curly braces (`{}`) to denote placeholders in your `hx-*` URL attributes. The text inside the braces is the variable name your resolver function will receive.
    ```html
    <button hx-get="/api/users/{userId}" hx-target="#details">
      Load User {userId}
    </button>

    <a hx-post="/api/documents/{docId}/versions/{versionId}/activate"
       hx-swap="outerHTML">
       Activate Version {versionId}
    </a>

    <!-- HTMX 4 also supports hx-action + hx-method, hx-query, and htmx.ajax() -->
    <button hx-action="/api/items/{itemId}" hx-method="PATCH">
      Update Item
    </button>
    ```
    > **Note:** The extension *only* resolves placeholders within request URLs (such as `hx-get`, `hx-post`, `hx-put`, `hx-patch`, `hx-delete`, `hx-query`, `hx-action`, and `htmx.ajax()`). In HTMX 4, `js:` / `javascript:` actions and `DIALOG` methods are automatically skipped so inline JavaScript object literals are never modified. It does **not** automatically update placeholders found in regular text content (like the button text `Load User {userId}`). If you need to update visible text based on the same state, you'll need separate JavaScript logic. See the [Examples](#examples) for patterns.

## Configuration

Configure the extension by setting properties on the global `htmx.config` object. This configuration **must** be done *before* HTMX initializes or processes the elements that rely on this extension. Usually, this means setting it in a `<script>` tag after HTMX is loaded but before your main application logic or DOM content that uses the extension.

### `htmx.config.dynamicUrlResolver` **(Recommended)**

This is the **preferred** and most flexible way to configure the extension.

* **Type:** `function`
* **Signature:** `(variableName: string, element: Element) => string | number | boolean | undefined`
* **Description:** Assign a JavaScript function that takes the placeholder variable name (the string inside `{}`) and the triggering DOM element as inputs. The function should return the corresponding value from your application's state.
* **Return Value:**
    * Return the resolved `string`, `number`, or `boolean` value. These will be URL-encoded before substitution.
    * Return `undefined` if the `variableName` cannot be resolved by your logic. The extension will log a warning, and the placeholder will remain unchanged in the URL path.

```javascript
// --- Example: Using a simple state object ---

const appState = {
  currentUserId: 'usr_123',
  selectedItemId: 'item-xyz',
  apiVersion: 'v2'
};

function myResolver(varName) {
  console.log(`[Resolver] Looking for: {${varName}}`);
  // Check if the variable exists in our state object
  if (varName in appState) {
    return appState[varName]; // Return the value
  }
  // IMPORTANT: Return undefined for unhandled variables
  return undefined;
}

// Assign the resolver function to htmx config
htmx.config.dynamicUrlResolver = myResolver;

// --- Example: Integrating with a state store (like Nano Stores) ---
// import { userIdAtom, settingsAtom } from './my-stores.js';
//
// function storeResolver(varName) {
//   if (varName === 'userId') {
//     return userIdAtom.get();
//   }
//   if (varName === 'theme') {
//     return settingsAtom.get().theme;
//   }
//   return undefined;
// }
// htmx.config.dynamicUrlResolver = storeResolver;
```
See the [Examples](#examples) section for integrations with various state management libraries.

### `htmx.config.dynamicUrlAllowWindowFallback` **(Optional)**

Provides a fallback mechanism if the `dynamicUrlResolver` is not sufficient or not configured. **Use with caution.**

* **Type:** `boolean`
* **Default:** `false`
* **Description:** If set to `true`, the extension will attempt to resolve variables via the global `window` object **only if**:
    1.  `htmx.config.dynamicUrlResolver` is *not* configured, OR
    2.  The configured `dynamicUrlResolver` returns `undefined` for a given `variableName`.

When fallback is enabled, the extension attempts to resolve `{varName}` by:

1.  Checking `window[varName]`.
2.  If `varName` contains dots (e.g., `{myApp.user.id}`), it traverses properties starting from `window` (e.g., `window.myApp`, then `window.myApp.user`, then `window.myApp.user.id`).
3.  If the resolved property on `window` has a `.get()` method (a common pattern for stores like Nano Stores exposed globally), it calls `.get()` to retrieve the value. Otherwise, it uses the property value directly.

```javascript
// Example: Enable fallback (generally discouraged)
htmx.config.dynamicUrlAllowWindowFallback = true;

// Now, if `dynamicUrlResolver` doesn't resolve `{userId}`,
// the extension might look for `window.userId` or `window.appData.userId`, etc.
```

**Why avoid the fallback?** Relying on global `window` variables makes code harder to reason about, test, and maintain, especially in larger applications or when using modules. The explicit `dynamicUrlResolver` is much more robust although arguably more verbose.

## Comparison with `htmx-ext-path-params`

Both `dynamic-url` and the `htmx-ext-path-params` extension use a similar `{placeholder}` syntax to substitute values into the URL path before a request is made. However, they differ significantly in **where they source the values** for these placeholders:

* **`htmx-dynamic-url` (This Extension):**
    * Retrieves values by calling the configured `htmx.config.dynamicUrlResolver` JavaScript function.
    * Your resolver function accesses your application's **JavaScript state** (variables, stores, signals, etc.) to find the correct value for a given placeholder name.
    * It does **not** interact with or modify standard HTMX request parameters (`hx-vals`, included form fields, etc.).

* **`htmx-ext-path-params`:**
    * Retrieves values directly from **HTMX request parameters** (e.g., values defined in `hx-vals`, `hx-include`, or inherited parameters).
    * It finds a parameter matching the placeholder name, uses its value for substitution, and then **removes** that parameter from the final request data (so it's not sent as a query parameter or in the request body).

**When to Choose Which:**

* Use **`dynamic-url`** when the dynamic parts of your URL come from broader application state managed in JavaScript.
* Use **`path-params`** when the dynamic parts of your URL correspond directly to parameters being submitted with the HTMX request itself (often from form inputs or `hx-vals`).

Choose the extension that best matches the source of your dynamic data. While they might technically coexist, using both simultaneously could lead to unexpected behavior depending on configuration and execution order.

## Placeholder Resolution Logic

For each `{placeholder}` found in an `hx-*` URL attribute just before an HTMX request is made:

1.  **Resolver Check:** If `htmx.config.dynamicUrlResolver` is configured, call `resolver(placeholderName, element)`. If it returns a value other than `undefined`, that value is selected (and fallback is not attempted).
2.  **Fallback Check:** If the resolver was not configured, or it returned `undefined`, *and* `htmx.config.dynamicUrlAllowWindowFallback` is `true`, attempt to resolve `placeholderName` via own properties on `window` (including dot notation and the `.get()` pattern). If the property or `.get()` returns a value other than `undefined`, that value is selected.
3.  **Dot-Segment Guard:** If the selected value converts to exactly `.` or `..`, it is rejected: a warning is logged and the original `{placeholder}` remains unchanged so it cannot trigger path-traversal normalization.
4.  **Encode & Substitute:** Otherwise, URL-encode the selected value with `encodeURIComponent()` and substitute it for the `{placeholder}` in the URL path.
5.  **Resolution Failed:** If no value was resolved (or if fallback was disabled), log a warning to the console. The original `{placeholder}` text will remain unchanged in the URL path, which will likely lead to a 404 or other server error.

## Examples

This repository includes a comprehensive set of examples demonstrating how to integrate `dynamic-url` with various state management approaches:

➡️ **[View Examples](./examples/)**

The examples cover:

* [Vanilla JavaScript](./examples/1-vanilla-js/) (simple objects/variables)
* [Nano Stores](./examples/2-nanostores/)
* [Zustand (Vanilla)](./examples/3-zustand/)
* [Jotai (Vanilla)](./examples/4-jotai-vanilla/)
* [@preact/signals-core](./examples/5-preact-signals/)
* [Valtio](./examples/6-valtio/)
* [HTMX 4](./examples/7-htmx-4/) (global extension activation and `hx-action`/`hx-method`)

### Running the Examples

Each example is self-contained and loads the extension from the repository build (`../../dist/dynamic-url.min.js`, so run `npm install && npm run build` first if `dist/` is stale) and loads HTMX and the state library from CDNs. Serve the repository root (e.g. `python -m http.server 8000` from the root and open `/examples/1-vanilla-js/`) so the relative path resolves.

1.  Clone this repository: `git clone https://github.com/FumingPower3925/htmx-dynamic-url.git`
2.  Navigate to the root directory: `cd htmx-dynamic-url`
3.  Build the extension: `npm install && npm run build`
4.  Start a simple local web server from the repository root. If you have Python 3:
    ```bash
    python -m http.server 8000
    ```
    (Or use `npx serve`, etc.)
5.  Open your web browser and go to `http://localhost:8000/examples/1-vanilla-js/` (or any other example directory).
6.  Open the browser's developer console (F12) to see logs from the resolver and HTMX. Use the Network tab to inspect the requested URLs – they should have the placeholders correctly replaced. (Requests will likely 404, which is expected with a simple static server).

## Security Considerations

### CSP Compliance

This extension is designed to be compliant with strict Content Security Policy (CSP) environments that disallow `'unsafe-eval'` and `'unsafe-inline'`. It operates solely through:

* Standard JavaScript property access (`htmx.config`).
* Function calls (the user-provided resolver).
* Safe string manipulation and standard URL encoding (`encodeURIComponent`).

Ensure HTMX itself and this extension script are loaded in a CSP-compliant manner (e.g., using nonces, hashes, or appropriate `script-src` directives).

### Input Handling & URL Encoding

* The responsibility for sanitizing or validating state values lies *before* they are put into the state that your `dynamicUrlResolver` reads.
* The `dynamicUrlResolver` should return the intended data (`string`, `number`, `boolean`).
* The extension automatically applies `encodeURIComponent()` to the resolved value *after* it's returned by the resolver (or fallback) and *before* it's substituted into the URL path. This prevents values containing special characters (like `/`, `?`, `&`) from breaking the URL structure.

* Resolved values equal to `.` or `..` (after string conversion) are rejected by the extension: a warning is logged and the `{placeholder}` is left unchanged rather than substituted, preventing browsers and `new URL()` from normalizing path-traversal segments (such as `/users/../admin`). Note that WHATWG URL parsers also normalize percent-encoded dot segments (`%2E` / `%2E%2E`), so refusing them outright is required to block traversal.

### Regex Safety

The internal mechanism for finding `{placeholders}` uses safe string methods or a non-vulnerable regular expression pattern. It does not execute user-provided patterns or introduce regex-based vulnerabilities (ReDoS).

### Subresource Integrity (SRI)

When loading this extension (or HTMX itself) from a CDN, it is highly recommended to use the `integrity` attribute on the `<script>` tag. This ensures the browser only executes the script if its content matches the expected hash, protecting against CDN compromises. Remember to generate the correct hash for the specific version you are using.

```html
<script src="https://cdn.jsdelivr.net/gh/FumingPower3925/htmx-dynamic-url@v1.3.0/dist/dynamic-url.min.js"
        integrity="sha384-DBH+DX4xlS07ponyC57xRiDEiXqg/x6e4XIxfcG6fAM9VwZgXVPJ1QbIoCToQvR4"
        crossorigin="anonymous"></script>
```

## Testing

This project uses [@web/test-runner](https://modern-web.dev/docs/test-runner/overview/) with [Playwright](https://playwright.dev/) and [Chai](https://www.chaijs.com/) to run tests in Chromium, Firefox, and WebKit against different versions of HTMX (v1, v2, and v4), using both the source (`src/dynamic-url.js`) and minified (`dist/dynamic-url.min.js`) versions of the extension.

**Prerequisites:**

1.  Node.js 22 or newer for the development and test tooling (`@web/test-runner` prints `EBADENGINE` warnings on Node 20). This only applies to running the tests and build locally: the extension itself is plain browser JavaScript with no Node.js dependency.
2.  Clone the repository: `git clone https://github.com/FumingPower3925/htmx-dynamic-url.git`
3.  Navigate to the root directory: `cd htmx-dynamic-url`
4.  Install development dependencies: `npm install`
5.  Install the Playwright browsers: `npx playwright install chromium firefox webkit` (on Linux, add `--with-deps` to also install the required system libraries).

**Running Tests:**

* **Run all tests (Recommended):**
    ```bash
    npm test
    ```
    This command will first build the minified version (`npm run build`), then run the complete test suite against HTMX v1, v2, and v4 using both the source and minified extension files.

* **Typecheck the TypeScript declarations:**
    ```bash
    npm run typecheck
    ```
    This runs `tsc` in `noEmit` mode (type checking only, no output files) on small consumer files (`typecheck/`) against the `types/dynamic-url.d.ts` declarations with HTMX v1, v2, and v4.

* **Run tests only for the source file (HTMX v1, v2, & v4):**
    ```bash
    npm run test:src
    ```

* **Run tests only for the minified file (HTMX v1, v2, & v4):**
    ```bash
    npm run test:min
    ```

* **Run specific test combinations:**
    You can run tests for a specific HTMX version and extension build type using granular commands:
    * `npm run test:v1:src` (HTMX v1, Source File)
    * `npm run test:v1:min` (HTMX v1, Minified File)
    * `npm run test:v2:src` (HTMX v2, Source File)
    * `npm run test:v2:min` (HTMX v2, Minified File)
    * `npm run test:v4:src` (HTMX v4, Source File)
    * `npm run test:v4:min` (HTMX v4, Minified File)

* **Run a single browser:**
    Set the `BROWSER` environment variable to `chromium`, `firefox`, or `webkit` (all three run by default):
    ```bash
    BROWSER=webkit npm run test:v4:src
    ```

* **Watch Mode for Development:**
    To automatically re-run tests when files change, use the corresponding `watch` scripts:
    * `npm run test:watch:v1:src`
    * `npm run test:watch:v1:min`
    * `npm run test:watch:v2:src`
    * `npm run test:watch:v2:min`
    * `npm run test:watch:v4:src`
    * `npm run test:watch:v4:min`
    Press `Ctrl+C` to stop watch mode.

The tests use `cross-env` to set environment variables (`HTMX_VERSION`, `EXT_FILE`) (plus the optional `BROWSER`) read by the test runner configuration (`web-test-runner.config.mjs`).

## Contributing

Contributions are welcome! Please feel free to open an Issue to report bugs, suggest features, or ask questions.

If you'd like to submit code changes:

1.  Fork the repository.
2.  Create a new branch for your feature or bugfix.
3.  Make your changes.
4.  Ensure tests pass (`npm test`).
5.  Consider adding new tests for your changes if applicable.
6.  Submit a Pull Request against the `main` branch.

Please follow standard coding practices and try to match the existing code style.

## License

This project is licensed under the **MIT License**. See the [LICENSE](./LICENSE) file for details.
