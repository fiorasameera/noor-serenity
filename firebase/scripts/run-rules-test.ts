import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";

function getJavaMajorVersion(javaExe: string): number {
  const res = spawnSync(javaExe, ["-version"], { encoding: "utf8" });
  const combined = `${res.stdout ?? ""}\n${res.stderr ?? ""}`;
  return parseJavaMajor(combined);
}

function parseJavaMajor(versionOutput: string): number {
  const match = versionOutput.match(/version\s+"(\d+)(?:\.(\d+))?/);
  if (!match) return 0;
  const first = Number(match[1]);
  return first === 1 ? Number(match[2] ?? 0) : first;
}

function findJdk21Home(): string | undefined {
  const candidates: string[] = [];
  if (process.env.JAVA_HOME) candidates.push(process.env.JAVA_HOME);

  const roots = [
    join(homedir(), ".jdks"),
    "C:\\Program Files\\Microsoft",
    "C:\\Program Files\\Eclipse Adoptium",
    "C:\\Program Files\\Java",
    "/usr/lib/jvm",
  ];

  for (const root of roots) {
    if (!existsSync(root)) continue;
    for (const entry of readdirSync(root, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        candidates.push(join(root, entry.name));
      }
    }
  }

  const javaBin = process.platform === "win32" ? "java.exe" : "java";
  for (const home of candidates) {
    const exe = join(home, "bin", javaBin);
    if (existsSync(exe) && getJavaMajorVersion(exe) >= 21) {
      return home;
    }
  }
  return undefined;
}

const env: NodeJS.ProcessEnv = { ...process.env };
const jdkHome = findJdk21Home();
if (jdkHome) {
  const jdkBin = join(jdkHome, "bin");
  env.JAVA_HOME = jdkHome;
  const pathKey = Object.keys(env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
  env[pathKey] = `${jdkBin}${delimiter}${env[pathKey] ?? ""}`;
}

const result =
  process.platform === "win32"
    ? spawnSync(
        "cmd.exe",
        ["/c", "npx", "firebase", "emulators:exec", "--only", "database", "npx vitest run"],
        { stdio: "inherit", env },
      )
    : spawnSync(
        "npx",
        ["firebase", "emulators:exec", "--only", "database", "npx vitest run"],
        { stdio: "inherit", env },
      );

process.exit(result.status ?? 1);
