// Builds the site against the test catalog (tests/fixtures/catalog.fixture.json) into dist-fixture/,
// so e2e tests can cover the gated route and destination pages, packages, FAQ and GBP block that the
// real catalog keeps hidden (§15 Phase 1). Never deployed.
import { spawnSync } from 'node:child_process';

const env = { ...process.env, PT_CATALOG: 'tests/fixtures/catalog.fixture.json', PT_OUT_DIR: 'dist-fixture' };
const run = (args) => {
  const r = spawnSync(process.execPath, args, { stdio: 'inherit', env });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
run(['node_modules/astro/bin/astro.mjs', 'build']);
run(['scripts/check-dist.mjs']);
