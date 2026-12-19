import { defineConfig } from "@playwright/test";
const live = process.env.ICC_LIVE === "1";
export default defineConfig({
  timeout: 30000,
  expect: { timeout: 3000 },
  use: {
    actionTimeout: 4500,
    baseURL: live
      ? "https://jzahm.github.io/implementation-command-center/"
      : "http://localhost:4187",
  },
  webServer: live
    ? undefined
    : { command: "npm run preview", url: "http://localhost:4187" },
  grepInvert: live ? /offline copy/ : undefined,
  projects: [
    { name: "chrome", use: { channel: "chrome" } },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
});
