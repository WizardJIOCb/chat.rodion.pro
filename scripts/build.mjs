import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

await import("./generate-assets.mjs");

const root = process.cwd();
const dist = join(root, "dist");
const assets = join(dist, "assets");

rmSync(dist, { recursive: true, force: true });
mkdirSync(assets, { recursive: true });

cpSync(join(root, "public", "assets"), assets, { recursive: true });
cpSync(join(root, "src", "app.js"), join(assets, "app.js"));

const css = readFileSync(join(root, "src", "styles.css"), "utf8").replaceAll(
  'url("../public/assets/',
  'url("./',
);
writeFileSync(join(assets, "app.css"), css);

writeFileSync(
  join(dist, "index.html"),
  `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#229ed9" />
    <title>Telegram Style Chat</title>
    <link rel="stylesheet" href="./assets/app.css" />
  </head>
  <body>
    <div id="root"></div>
    <script src="./assets/app.js"></script>
  </body>
</html>
`,
);

console.log("Built dist/");
