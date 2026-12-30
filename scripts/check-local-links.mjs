import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const htmlFiles = [];
const missing = [];

function collectHtml(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) collectHtml(fullPath);
    else if (entry.isFile() && entry.name.endsWith(".html")) htmlFiles.push(fullPath);
  }
}

function checkReference(reference, sourceFile) {
  const value = reference.trim();
  if (!value || value.startsWith("#") || /^(?:[a-z]+:|\/\/)/i.test(value)) return;

  const cleanPath = decodeURIComponent(value.split(/[?#]/, 1)[0]);
  if (!cleanPath) return;

  const target = cleanPath.startsWith("/")
    ? path.join(projectRoot, cleanPath.slice(1))
    : path.resolve(path.dirname(sourceFile), cleanPath);

  if (!fs.existsSync(target)) {
    missing.push({ source: path.relative(projectRoot, sourceFile), target: cleanPath });
  }
}

collectHtml(projectRoot);

for (const htmlFile of htmlFiles) {
  const html = fs.readFileSync(htmlFile, "utf8");
  for (const match of html.matchAll(/\\b(?:href|src)=["']([^"']+)["']/gi)) {
    checkReference(match[1], htmlFile);
  }
}

for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  for (const match of html.matchAll(/<link\\b[^>]*href=["']([^"']+\\.css(?:\\?[^"']*)?)["']/gi)) {
    const cssPath = match[1].split(/[?#]/, 1)[0];
    const resolved = cssPath.startsWith("/")
      ? path.join(projectRoot, cssPath.slice(1))
      : path.resolve(path.dirname(file), cssPath);
    if (!fs.existsSync(resolved)) continue;
    const css = fs.readFileSync(resolved, "utf8");
    for (const asset of css.matchAll(/url\\(["']?([^)"']+)["']?\\)/gi)) {
      checkReference(asset[1], resolved);
    }
  }
}

if (missing.length) {
  console.error("Missing local references:");
  for (const item of missing) console.error(`- ${item.source} -> ${item.target}`);
  process.exitCode = 1;
} else {
  console.log(`Checked local HTML links and CSS assets across ${htmlFiles.length} pages: no missing references.`);
}
