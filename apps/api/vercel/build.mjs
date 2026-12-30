// Writes the API as one bundled Vercel Function (Build Output API v3). Bundling
// keeps the workspace packages' TypeScript sources out of the running function.
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const output = at('../.vercel/output');
const func = `${output}/functions/index.func`;
const json = (path, value) => writeFile(path, JSON.stringify(value, null, 2));

await rm(output, { recursive: true, force: true });
await mkdir(`${func}/src`, { recursive: true });
await build({
  entryPoints: [at('../src/serverless.ts')],
  outfile: `${func}/src/index.mjs`,
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  // Some bundled dependencies are CommonJS and call require for Node's own modules.
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
});
// The migration runner reads these relative to its own file.
await cp(at('../../../packages/db/migrations'), `${func}/migrations`, { recursive: true });
await json(`${func}/.vc-config.json`, {
  runtime: 'nodejs22.x', handler: 'src/index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false,
  // Next to the database.
  regions: ['sin1'],
});
await json(`${func}/package.json`, { type: 'module' });
await json(`${output}/config.json`, { version: 3, routes: [{ src: '/(.*)', dest: '/index' }] });
