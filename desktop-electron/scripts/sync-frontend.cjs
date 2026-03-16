const fs = require("fs");
const path = require("path");

const projectRoot = path.join(__dirname, "..");
const sourceDir = path.join(projectRoot, "frontend-app", "dist");
const targetDir = path.join(projectRoot, "renderer-dist");

if (!fs.existsSync(sourceDir)) {
  console.error(`Frontend dist not found: ${sourceDir}`);
  process.exit(1);
}

fs.cpSync(sourceDir, targetDir, { recursive: true, force: true });
console.log(`Synced frontend build -> ${targetDir}`);
