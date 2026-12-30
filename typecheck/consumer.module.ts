// Module-import usage; only htmx 1.x and 4.x expose `HtmxConfig` for augmentation.
import htmx from 'htmx.org';
import '../types/dynamic-url';

htmx.config.dynamicUrlResolver = (name: string, element: Element) => name + element.id;
htmx.config.dynamicUrlAllowWindowFallback = true;

// @ts-expect-error resolver must be a function
htmx.config.dynamicUrlResolver = 42;
