import { defineConfig } from "@playwright/test";
export default defineConfig({
  timeout: 30000,
  expect: { timeout: 3000 },
  use: { actionTimeout: 4500, baseURL: "http://localhost:4187" },
  webServer: { command: "npm run preview", url: "http://localhost:4187" },
  projects: [
    { name: "chrome", use: { channel: "chrome" } },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
});
