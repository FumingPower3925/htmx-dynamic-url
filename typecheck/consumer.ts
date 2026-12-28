// Consumer-side type test for ../types/dynamic-url.d.ts (not published).
import '../types/dynamic-url';

// Global `htmx` (script-tag usage) is typed on every supported htmx version.
htmx.config.dynamicUrlResolver = (name, element) => {
  const n: string = name;
  const el: Element = element;
  return n + el.tagName;
};
htmx.config.dynamicUrlAllowWindowFallback = true;

const cfg: HtmxDynamicUrlConfig = {
  dynamicUrlResolver: () => undefined,
  dynamicUrlAllowWindowFallback: false,
};
void cfg;

// @ts-expect-error resolver must be a function
htmx.config.dynamicUrlResolver = 'not a function';
// @ts-expect-error fallback flag must be a boolean
htmx.config.dynamicUrlAllowWindowFallback = 'yes';
