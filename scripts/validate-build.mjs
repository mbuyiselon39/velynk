import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const indexPath = resolve(root, "index.html");
const entryPath = resolve(root, "main.tsx");
const packagePath = resolve(root, "package.json");

const fail = (message) => {
  console.error(`[Velynk build preflight] ${message}`);
  process.exit(1);
};

if (!existsSync(indexPath)) fail("index.html is missing.");
if (!existsSync(entryPath)) fail("main.tsx is missing.");
if (!existsSync(packagePath)) fail("package.json is missing.");

const index = readFileSync(indexPath, "utf8");

if (/src=["']\/src\/main\.tsx["']/.test(index)) {
  fail("index.html still references /src/main.tsx. The repository entry point is /main.tsx.");
}

if (!/src=["']\/main\.tsx["']/.test(index)) {
  fail("index.html does not reference /main.tsx.");
}

console.log("[Velynk build preflight] OK — Cloudflare/Vite entry points are consistent.");
