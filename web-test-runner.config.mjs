import { playwrightLauncher } from '@web/test-runner-playwright';

const htmxVersion = process.env.HTMX_VERSION || 'v1';
if (!['v1', 'v2', 'v4'].includes(htmxVersion)) {
  throw new Error(`Unsupported HTMX_VERSION '${htmxVersion}' (expected v1, v2 or v4)`);
}
const extFile = process.env.EXT_FILE || 'src';
if (!['src', 'min'].includes(extFile)) {
  throw new Error(`Unsupported EXT_FILE '${extFile}' (expected src or min)`);
}

const htmxPath = `/node_modules/htmx-${htmxVersion}/dist/htmx.js`;
const extPath = extFile === 'min' ? '/dist/dynamic-url.min.js' : '/src/dynamic-url.js';

const allBrowsers = ['chromium', 'firefox', 'webkit'];
const requested = (process.env.BROWSER || '').trim().toLowerCase();
if (requested && !allBrowsers.includes(requested)) {
  throw new Error(`Unsupported BROWSER '${requested}' (expected one of ${allBrowsers.join(', ')})`);
}
const browsers = requested ? [requested] : allBrowsers;

console.log(`[WTR Config] HTMX ${htmxVersion}: ${htmxPath}`);
console.log(`[WTR Config] Extension: ${extPath}`);
console.log(`[WTR Config] Browsers: ${browsers.join(', ')}`);

export default {
  files: ['test/test.js'],
  nodeResolve: true,
  concurrency: 1,
  browsers: browsers.map((product) => playwrightLauncher({ product })),
  // HTMX and the extension are classic scripts that must run, in this order,
  // before the test module (and the mocha framework module) execute.
  testRunnerHtml: (testFramework) => `<!DOCTYPE html>
<html>
  <head><meta charset="utf-8"></head>
  <body>
    <script src="${htmxPath}"></script>
    <script src="${extPath}"></script>
    <script type="module" src="${testFramework}"></script>
  </body>
</html>`,
  testFramework: { config: { ui: 'bdd' } },
};
