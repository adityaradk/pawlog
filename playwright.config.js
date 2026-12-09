import { defineConfig } from '@playwright/test'

// Run with: npm run build && npm run test:e2e
// Starts the real Express API + an in-memory MongoDB, serving the built app
export default defineConfig({
  testDir: './e2e',
  timeout: 60000,
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4321/pawlog/' },
  webServer: {
    command: 'node server/test-server.js',
    url: 'http://localhost:4321/pawlog/',
    reuseExistingServer: true,
    timeout: 180000,
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 } },
  ],
})
