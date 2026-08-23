import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseProject } from "../src/contract.js";
import { planProject } from "../src/planner.js";
import { renderHtml, renderJson, renderSvg, renderTerminal } from "../src/report.js";

function hostilePlan() {
  return planProject(
    parseProject({
      schemaVersion: 1,
      project: '<img src=x onerror="alert(1)">',
      unit: "mm",
      roll: { width: 500, length: 10_000, available: 1, headAllowance: 0 },
      pattern: { match: "random" },
      trim: { top: 0, bottom: 0 },
      walls: [{ id: "<script>alert(1)</script>", width: 500, height: 2_000 }]
    })
  );
}

function impossiblePlan() {
  return planProject(
    parseProject({
      schemaVersion: 1,
      project: "Overlong wall",
      unit: "mm",
      roll: { width: 500, length: 2_000, available: 2, headAllowance: 0 },
      pattern: { match: "random" },
      trim: { top: 0, bottom: 0 },
      walls: [{ id: "wall", width: 500, height: 2_001 }]
    })
  );
}

describe("report rendering", () => {
  it("escapes project and wall labels in script-free HTML", () => {
    const html = renderHtml(hostilePlan());

    assert.doesNotMatch(html, /<script/i);
    assert.doesNotMatch(html, /<img src=x/i);
    assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.match(html, /Content-Security-Policy/);
  });

  it("escapes labels in standalone SVG", () => {
    const svg = renderSvg(hostilePlan());

    assert.doesNotMatch(svg, /<script/i);
    assert.match(svg, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  });

  it("emits stable JSON without timestamps or absolute source paths", () => {
    const plan = hostilePlan();
    const first = renderJson(plan);
    const second = renderJson(plan);

    assert.equal(first, second);
    assert.doesNotMatch(first, /generatedAt|D:\\\\/);
    assert.equal(JSON.parse(first).schemaVersion, 1);
  });

  it("summarizes readiness and roll counts in the terminal", () => {
    const terminal = renderTerminal(hostilePlan());

    assert.match(terminal, /READY/);
    assert.match(terminal, /Rolls needed: 1/);
  });

  it("labels an impossible HTML plan as unplanned rather than heuristic", () => {
    const html = renderHtml(impossiblePlan());

    assert.match(html, /unplanned; resolve blocking issues/i);
    assert.doesNotMatch(html, /heuristic; not claimed optimal/i);
  });
});
