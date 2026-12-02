import { defineConfig, devices } from '@playwright/test';

// Two static previews: the real build (dist/) and the fixture build (dist-fixture/, gated pages and
// owner-pending sections switched on with synthetic data). Build both first: npm run build && npm run build:fixture.
// --ignore-lock: Astro 7 otherwise allows one preview server per project.
const astro = 'node node_modules/astro/bin/astro.mjs preview --ignore-lock --port';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://localhost:4321', trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'pixel', use: { ...devices['Pixel 7'] } },
    { name: 'iphone', use: { ...devices['iPhone 14'] } },
  ],
  webServer: [
    { command: `${astro} 4321`, url: 'http://localhost:4321/', reuseExistingServer: !process.env.CI },
    {
      command: `${astro} 4322`,
      url: 'http://localhost:4322/',
      env: { PT_OUT_DIR: 'dist-fixture' },
      reuseExistingServer: !process.env.CI,
    },
  ],
});
