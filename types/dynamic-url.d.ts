import 'htmx.org';

declare global {
  /** Shape of the `dynamic-url` options added to `htmx.config`. */
  interface HtmxDynamicUrlConfig {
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

declare module 'htmx.org' {
  // htmx 1.x and 4.x type `htmx.config` as the `HtmxConfig` interface.
  interface HtmxConfig extends HtmxDynamicUrlConfig {}
}

declare global {
  /**
   * Global `htmx` (script-tag usage). htmx 2.x types `htmx.config` as a
   * namespace of `let` bindings that is not exported by name, so a module
   * augmentation cannot reach it; this global namespace covers the global
   * `htmx` object instead. For `import htmx from 'htmx.org'` on htmx 2.x the two
   * options are not visible to TypeScript; cast `htmx.config` or use the global.
   */
  namespace htmx {
    namespace config {
      let dynamicUrlResolver: HtmxDynamicUrlConfig['dynamicUrlResolver'];
      let dynamicUrlAllowWindowFallback: HtmxDynamicUrlConfig['dynamicUrlAllowWindowFallback'];
    }
  }
}
