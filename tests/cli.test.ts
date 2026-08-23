import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { after, describe, it } from "node:test";

const testDirectory = dirname(fileURLToPath(import.meta.url));
const cli = resolve(testDirectory, "../src/cli.js");
const temporaryDirectory = mkdtempSync(join(tmpdir(), "repeatcut-cli-"));

after(() => rmSync(temporaryDirectory, { recursive: true, force: true }));

function runCli(...arguments_: string[]) {
  return spawnSync(process.execPath, [cli, ...arguments_], {
    cwd: resolve("."),
    encoding: "utf8"
  });
}

describe("repeatcut CLI", () => {
  it("writes JSON, HTML, and SVG for a ready project", () => {
    const json = join(temporaryDirectory, "ready.json");
    const html = join(temporaryDirectory, "ready.html");
    const svg = join(temporaryDirectory, "ready.svg");
    const result = runCli(
      "plan",
      resolve("examples/half-drop.json"),
      "--json",
      json,
      "--html",
      html,
      "--svg",
      svg
    );

    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(readFileSync(json, "utf8")).status, "ready");
    assert.match(readFileSync(html, "utf8"), /<!doctype html>/i);
    assert.match(readFileSync(svg, "utf8"), /<svg/);
  });

  it("returns exit 1 and still writes evidence for a shortage", () => {
    const json = join(temporaryDirectory, "shortage.json");
    const result = runCli("plan", resolve("examples/shortage.json"), "--json", json);

    assert.equal(result.status, 1, result.stderr);
    assert.equal(JSON.parse(readFileSync(json, "utf8")).status, "shortage");
    assert.match(result.stdout, /SHORTAGE/);
  });

  it("returns exit 1 for a strip longer than the roll", () => {
    const result = runCli("plan", resolve("examples/overlong.json"));

    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stdout, /IMPOSSIBLE/);
  });

  it("returns exit 2 with a repairable code for invalid input", () => {
    const invalid = join(temporaryDirectory, "invalid.json");
    writeFileSync(invalid, JSON.stringify({ schemaVersion: 1 }), "utf8");
    const result = runCli("validate", invalid);

    assert.equal(result.status, 2);
    assert.match(result.stderr, /MISSING_FIELD/);
  });

  it("prints the package version", () => {
    const result = runCli("version");

    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), "repeatcut 0.1.0");
  });
});
