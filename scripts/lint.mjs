import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";

const roots = [".github", "docs", "examples", "schema", "scripts", "src", "tasks", "tests"];
const rootFiles = [
  ".gitattributes",
  ".gitignore",
  "AGENTS.md",
  "CHANGELOG.md",
  "CONTRIBUTING.md",
  "LICENSE",
  "README.md",
  "SECURITY.md",
  "package-lock.json",
  "package.json",
  "tsconfig.json"
];
const generated = new Set(["docs/assets/hero.svg", "docs/demo.html", "docs/demo.json"]);
const textExtensions = new Set([".json", ".md", ".mjs", ".ts", ".yml"]);
const files = [
  ...rootFiles.filter(existsSync),
  ...roots.flatMap((root) => (existsSync(root) ? walk(root) : []))
].filter((file) => !generated.has(file.replaceAll("\\", "/")));
const errors = [];

for (const file of files) {
  if (!textExtensions.has(extname(file)) && !rootFiles.includes(file)) {
    continue;
  }
  const text = readFileSync(file, "utf8");
  if (text.startsWith("\uFEFF")) {
    errors.push(`${file}: UTF-8 BOM is not allowed`);
  }
  if (text.includes("\r")) {
    errors.push(`${file}: use LF line endings`);
  }
  if (!text.endsWith("\n")) {
    errors.push(`${file}: add a final newline`);
  }
  for (const [index, line] of text.split("\n").entries()) {
    if (/[ \t]+$/u.test(line)) {
      errors.push(`${file}:${index + 1}: trailing whitespace`);
    }
    if (line.includes("\t")) {
      errors.push(`${file}:${index + 1}: tabs are not allowed`);
    }
  }
  if (extname(file) === ".json") {
    try {
      JSON.parse(text);
    } catch (error) {
      errors.push(`${file}: invalid JSON: ${error.message}`);
    }
  }
}

for (const file of files.filter((value) => extname(value) === ".mjs")) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) {
    errors.push(`${file}: ${result.stderr.trim()}`);
  }
}

if (errors.length > 0) {
  process.stderr.write(`${errors.join("\n")}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`Linted ${files.length} source and project files.\n`);
}

function walk(directory) {
  return readdirSync(directory)
    .sort()
    .flatMap((name) => {
      const path = join(directory, name);
      return statSync(path).isDirectory() ? walk(path) : [relative(".", path)];
    });
}
