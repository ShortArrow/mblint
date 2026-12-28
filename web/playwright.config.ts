import { defineConfig } from "@playwright/test";

const IN_EVERY_BROWSER = /(widths|dialogs|theme|rig-editor)\.e2e\.ts$/;
const BY_TOUCH = /touch\.e2e\.ts$/;

/**
 * Tests that need a browser's layout: run against the dev server on a screen wide enough for both sidebars. All but those of `touch.e2e.ts`
 * run in Chromium with a mouse; those of the sidebars' widths, the dialogs, the theme and the rig's editor run in Firefox and WebKit as well, and
 * those of `touch.e2e.ts` in Chromium with a touch screen.
 */
export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts",
  workers: 2,
  use: { baseURL: "http://localhost:4175", viewport: { width: 1440, height: 900 } },
  projects: [
    { name: "chromium", use: { browserName: "chromium" }, testIgnore: BY_TOUCH },
    { name: "firefox", use: { browserName: "firefox" }, testMatch: IN_EVERY_BROWSER },
    { name: "webkit", use: { browserName: "webkit" }, testMatch: IN_EVERY_BROWSER },
    { name: "touch", use: { browserName: "chromium", hasTouch: true }, testMatch: BY_TOUCH },
  ],
  webServer: { command: "node node_modules/vite/bin/vite.js --port 4175 --strictPort", url: "http://localhost:4175", reuseExistingServer: false },
});
