import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const required = [
  "dist/index.html",
  "dist/assets/app.css",
  "dist/assets/app.js",
  "dist/assets/wallpaper.png",
  "dist/assets/sample-photo.png",
  "dist/assets/avatar-alina.png",
  "dist/assets/avatar-design.png",
  "dist/assets/avatar-family.png",
  "dist/assets/avatar-nikita.png",
];

for (const file of required) {
  const path = join(root, file);
  if (!existsSync(path)) {
    throw new Error(`Missing ${file}`);
  }
  if (statSync(path).size <= 0) {
    throw new Error(`Empty ${file}`);
  }
}

const html = readFileSync(join(root, "dist/index.html"), "utf8");
if (!html.includes("./assets/app.js") || !html.includes("./assets/app.css")) {
  throw new Error("dist/index.html does not reference built assets");
}

const app = readFileSync(join(root, "dist/assets/app.js"), "utf8");
for (const marker of ["Telechat", "doLogin", "startDirectChat", "user-search", "toggle-reaction"]) {
  if (!app.includes(marker)) throw new Error(`Missing app marker: ${marker}`);
}

console.log("Smoke OK: dist contains the static chat app and required assets.");
