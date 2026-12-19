import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const read = (path) => readFileSync("dist/" + path, "utf8");
let html = read("index.html");
const js = read(html.match(/src="([^"]+\.js)"/)[1]).replace(
  /<\/script/gi,
  "<\\/script",
);
const hash = createHash("sha256").update(js).digest("base64");
html = html
  .replace(
    "connect-src 'self'",
    "connect-src 'none'; script-src 'sha256-" + hash + "'",
  )
  .replace(
    /<link rel="stylesheet".*?href="([^"]+)"[^>]*>/,
    (_, path) => "<style>" + read(path) + "</style>",
  )
  .replace(
    /<script .*?<\/script>/,
    () => '<script type="module">' + js + "</script>",
  );
writeFileSync("Command-Center.html", html);
// Production has no API. Only Vite development needs a live connection.
writeFileSync(
  "dist/index.html",
  read("index.html").replace("connect-src 'self'", "connect-src 'none'"),
);
