import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const npmCli = process.env.npm_execpath;
assert.ok(npmCli, "run this gate with npm run check");

run("lint", process.execPath, ["scripts/lint.mjs"]);
run("type check", process.execPath, [npmCli, "run", "typecheck", "--silent"]);
run("build", process.execPath, [npmCli, "run", "build", "--silent"]);

const tests = ["cli", "contract", "planner", "report"].map((name) => `dist/tests/${name}.test.js`);
run("test", process.execPath, ["--test", ...tests]);
run("fixture acceptance", process.execPath, ["scripts/acceptance.mjs"]);
run("dependency audit", process.execPath, [
  npmCli,
  "audit",
  "--audit-level=high",
  "--registry=https://registry.npmjs.org/"
]);

const packageDirectory = mkdtempSync(join(tmpdir(), "repeatcut-package-"));
try {
  const pack = spawnSync(
    process.execPath,
    [npmCli, "pack", "--json", "--pack-destination", packageDirectory],
    { encoding: "utf8" }
  );
  assert.equal(pack.status, 0, pack.stderr);
  const packed = JSON.parse(pack.stdout);
  assert.equal(packed.length, 1);
  const tarball = join(packageDirectory, packed[0].filename);

  const installDirectory = join(packageDirectory, "clean-install");
  writeFileSync(
    join(packageDirectory, "package.json"),
    '{"name":"repeatcut-package-check","private":true}\n',
    "utf8"
  );
  run("clean package install", process.execPath, [
    npmCli,
    "install",
    "--ignore-scripts",
    "--no-audit",
    "--no-fund",
    tarball
  ], packageDirectory);

  const installedExample = join(packageDirectory, "node_modules", "repeatcut", "examples", "half-drop.json");
  const installedOutput = join(installDirectory, "plan.json");
  run("installed CLI", process.execPath, [
    npmCli,
    "exec",
    "--",
    "repeatcut",
    "plan",
    installedExample,
    "--json",
    installedOutput
  ], packageDirectory);
  assert.equal(JSON.parse(readFileSync(installedOutput, "utf8")).status, "ready");
  process.stdout.write(`[check] package: ${packed[0].filename} installs and runs cleanly\n`);
} finally {
  rmSync(packageDirectory, { recursive: true, force: true });
}

process.stdout.write("[check] RepeatCut release gate passed.\n");

function run(label, command, arguments_, cwd = resolve(".")) {
  process.stdout.write(`[check] ${label}\n`);
  const result = spawnSync(command, arguments_, { cwd, encoding: "utf8" });
  if (result.stdout) {
    process.stdout.write(result.stdout);
  }
  if (result.stderr) {
    process.stderr.write(result.stderr);
  }
  assert.equal(result.status, 0, `${label} failed with exit ${result.status}`);
}
