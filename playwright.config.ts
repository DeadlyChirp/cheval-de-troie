import { defineConfig } from '@playwright/test';

// The page is tested as built: `npm run build` first.
export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  use: { baseURL: 'http://localhost:8821', channel: 'chrome' },
  webServer: { command: 'npx vite preview --port 8821 --strictPort', url: 'http://localhost:8821', reuseExistingServer: false },
});
