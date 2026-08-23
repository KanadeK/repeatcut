import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const cli = resolve("dist/src/cli.js");
const temporaryDirectory = mkdtempSync(join(tmpdir(), "repeatcut-acceptance-"));
const fixtures = [
  { name: "random", status: "ready", exit: 0, strips: 3 },
  { name: "straight", status: "ready", exit: 0, strips: 6 },
  { name: "half-drop", status: "ready", exit: 0, strips: 9 },
  { name: "mixed-height", status: "ready", exit: 0, strips: 8 },
  { name: "shortage", status: "shortage", exit: 1, strips: 9 },
  { name: "overlong", status: "impossible", exit: 1, strips: 2 }
];

try {
  for (const fixture of fixtures) {
    const jsonPath = join(temporaryDirectory, `${fixture.name}.json`);
    const htmlPath = join(temporaryDirectory, `${fixture.name}.html`);
    const svgPath = join(temporaryDirectory, `${fixture.name}.svg`);
    const result = spawnSync(
      process.execPath,
      [
        cli,
        "plan",
        resolve(`examples/${fixture.name}.json`),
        "--json",
        jsonPath,
        "--html",
        htmlPath,
        "--svg",
        svgPath
      ],
      { encoding: "utf8" }
    );
    assert.equal(result.status, fixture.exit, result.stderr);

    const plan = JSON.parse(readFileSync(jsonPath, "utf8"));
    assert.equal(plan.status, fixture.status);
    assert.equal(plan.summary.strips, fixture.strips);
    if (plan.status !== "impossible") {
      assert.equal(plan.summary.totalRollLengthUm,
        plan.summary.cutMaterialUm +
          plan.summary.headWasteUm +
          plan.summary.alignmentWasteUm +
          plan.summary.reusableTailUm);
    }
    for (const roll of plan.rolls) {
      assert.equal(roll.usedUm + roll.tailUm, roll.lengthUm);
      assert.ok(roll.cuts.every((cut) => cut.startUm >= 0 && cut.endUm <= roll.lengthUm));
    }

    const html = readFileSync(htmlPath, "utf8");
    const svg = readFileSync(svgPath, "utf8");
    assert.match(html, /<!doctype html>/i);
    assert.doesNotMatch(html, /<script/i);
    assert.match(svg, /<svg/u);
    assert.doesNotMatch(svg, /<script/i);
  }
  process.stdout.write(`Accepted ${fixtures.length} fixtures across ready, shortage, and impossible outcomes.\n`);
} finally {
  rmSync(temporaryDirectory, { recursive: true, force: true });
}
