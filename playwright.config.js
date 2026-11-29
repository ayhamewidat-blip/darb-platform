const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  workers: 1,
  use: {
    baseURL: 'http://localhost:3100',
    headless: false,
    launchOptions: { slowMo: 1200 },
  },
  webServer: {
    command: 'node server.js',
    url: 'http://localhost:3100',
    env: { PORT: '3100', DB_FILE: 'test.db' },
  },
});