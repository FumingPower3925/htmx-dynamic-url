export {};

declare module 'htmx.org' {
  interface HtmxConfig {
    /**
     * Resolves a `{placeholder}` name found in a request path to its value.
     * Return `undefined` to leave the placeholder unresolved.
     */
    dynamicUrlResolver?: (name: string, element: Element) => unknown;
    /**
     * When true, unresolved placeholders fall back to `window[name]`.
     * Defaults to false.
     */
    dynamicUrlAllowWindowFallback?: boolean;
  }
}
