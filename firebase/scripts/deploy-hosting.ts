import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const firebaseDir = join(__dirname, "..");
const webDistDir = join(firebaseDir, "..", "web-portal", "dist");
const demoOutDir = process.env.DEMO_OUT_DIR ?? join(firebaseDir, "..", "web-public", "out");
const tvUpdatesDir = join(firebaseDir, "tv-updates");
const stagingDir = join(firebaseDir, "hosting-dist");

if (!existsSync(webDistDir)) {
  throw new Error(`Build directory not found at ${webDistDir}. Run "npm run build" in web-portal first.`);
}

rmSync(stagingDir, { recursive: true, force: true });
cpSync(webDistDir, stagingDir, { recursive: true });
if (existsSync(demoOutDir)) {
  cpSync(demoOutDir, join(stagingDir, "demo"), { recursive: true });
}
const tvManifestPath = join(tvUpdatesDir, "latest.json");
if (existsSync(tvManifestPath)) {
  const targetTvUpdatesDir = join(stagingDir, "tv-updates");
  mkdirSync(targetTvUpdatesDir, { recursive: true });
  copyFileSync(tvManifestPath, join(targetTvUpdatesDir, "latest.json"));
}

const res =
  process.platform === "win32"
    ? spawnSync("cmd.exe", ["/c", "npx", "firebase", "deploy", "--only", "hosting", "--project", "signage-project-masjid2"], {
        cwd: firebaseDir,
        stdio: "inherit",
      })
    : spawnSync("npx", ["firebase", "deploy", "--only", "hosting", "--project", "signage-project-masjid2"], {
        cwd: firebaseDir,
        stdio: "inherit",
      });

process.exit(res.status ?? 1);
