#!/usr/bin/env node

import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { InputError, parseProject } from "./contract.js";
import { planProject } from "./planner.js";
import { renderHtml, renderJson, renderSvg, renderTerminal } from "./report.js";
import { VERSION } from "./version.js";

const MAX_INPUT_BYTES = 1_048_576;

interface OutputArguments {
  json?: string;
  html?: string;
  svg?: string;
}

export function run(arguments_: readonly string[]): number {
  const command = arguments_[0];
  if (command === undefined || command === "help" || command === "--help" || command === "-h") {
    process.stdout.write(helpText());
    return 0;
  }
  if (command === "version" || command === "--version" || command === "-v") {
    process.stdout.write(`repeatcut ${VERSION}\n`);
    return 0;
  }
  if (command === "validate") {
    if (arguments_.length !== 2 || arguments_[1] === undefined) {
      throw new InputError("USAGE", "validate requires exactly one project JSON path");
    }
    const project = loadProject(arguments_[1]);
    process.stdout.write(`VALID ${project.project} (${project.walls.length} wall run(s))\n`);
    return 0;
  }
  if (command === "plan") {
    const inputPath = arguments_[1];
    if (inputPath === undefined || inputPath.startsWith("--")) {
      throw new InputError("USAGE", "plan requires a project JSON path");
    }
    const outputs = parseOutputArguments(arguments_.slice(2));
    const plan = planProject(loadProject(inputPath));
    writeReports(plan, outputs);
    process.stdout.write(renderTerminal(plan));
    return plan.status === "ready" ? 0 : 1;
  }
  throw new InputError("USAGE", `unknown command: ${command}`);
}

function loadProject(path: string) {
  const absolutePath = resolve(path);
  let text: string;
  try {
    const size = statSync(absolutePath).size;
    if (size > MAX_INPUT_BYTES) {
      throw new InputError(
        "INPUT_TOO_LARGE",
        `project JSON is ${size} bytes; maximum is ${MAX_INPUT_BYTES}`
      );
    }
    text = readFileSync(absolutePath, "utf8");
  } catch (error: unknown) {
    if (error instanceof InputError) {
      throw error;
    }
    const message = error instanceof Error ? error.message : String(error);
    throw new InputError("INPUT_IO", `cannot read project JSON: ${message}`);
  }

  let input: unknown;
  try {
    input = JSON.parse(text) as unknown;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    throw new InputError("INVALID_JSON", `project file is not valid JSON: ${message}`);
  }
  return parseProject(input);
}

function parseOutputArguments(arguments_: readonly string[]): OutputArguments {
  const outputs: OutputArguments = {};
  for (let index = 0; index < arguments_.length; index += 2) {
    const flag = arguments_[index];
    const path = arguments_[index + 1];
    if (path === undefined || path.startsWith("--")) {
      throw new InputError("USAGE", `${flag ?? "output flag"} requires a path`);
    }
    const key = flag === "--json" ? "json" : flag === "--html" ? "html" : flag === "--svg" ? "svg" : null;
    if (key === null) {
      throw new InputError("USAGE", `unknown plan option: ${flag ?? ""}`);
    }
    if (outputs[key] !== undefined) {
      throw new InputError("USAGE", `${flag} may only be provided once`);
    }
    outputs[key] = path;
  }
  return outputs;
}

function writeReports(plan: ReturnType<typeof planProject>, outputs: OutputArguments): void {
  const reports: Array<[string | undefined, string]> = [
    [outputs.json, renderJson(plan)],
    [outputs.html, renderHtml(plan)],
    [outputs.svg, renderSvg(plan)]
  ];
  for (const [path, content] of reports) {
    if (path === undefined) {
      continue;
    }
    const absolutePath = resolve(path);
    mkdirSync(dirname(absolutePath), { recursive: true });
    writeFileSync(absolutePath, content, "utf8");
  }
}

function helpText(): string {
  return `RepeatCut ${VERSION} — pattern-aware wallpaper cut planning

Usage:
  repeatcut plan <project.json> [--json <file>] [--html <file>] [--svg <file>]
  repeatcut validate <project.json>
  repeatcut version

Exit codes:
  0  valid/ready
  1  valid project with a shortage or impossible cut
  2  invalid input, arguments, or tooling failure
`;
}

try {
  process.exitCode = run(process.argv.slice(2));
} catch (error: unknown) {
  if (error instanceof InputError) {
    process.stderr.write(`[${error.code}] ${error.message}\n`);
  } else {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`[INTERNAL_ERROR] ${message}\n`);
  }
  process.exitCode = 2;
}
