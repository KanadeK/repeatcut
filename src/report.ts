import { formatMeasurement } from "./contract.js";
import type { ProjectPlan, RollPlan } from "./planner.js";

const WALL_COLORS = [
  "#2f6f68",
  "#c76d3d",
  "#566a9f",
  "#9b6a8f",
  "#798b4b",
  "#b38a32",
  "#527f9d",
  "#8a6552"
] as const;

export function renderJson(plan: ProjectPlan): string {
  return `${JSON.stringify(plan, null, 2)}\n`;
}

export function renderTerminal(plan: ProjectPlan): string {
  const summary = plan.summary;
  const lines = [
    `${plan.status.toUpperCase()} RepeatCut ${plan.toolVersion}`,
    `Project: ${plan.project}`,
    `Match: ${plan.match}`,
    `Strips: ${summary.strips}`,
    `Rolls needed: ${summary.rollsNeeded}`
  ];
  if (summary.rollsAvailable !== null) {
    lines.push(`Rolls available: ${summary.rollsAvailable}`);
  }
  if (summary.rollsShort > 0) {
    lines.push(`Rolls short: ${summary.rollsShort}`);
  }
  if (plan.status !== "impossible") {
    lines.push(
      `Cut material: ${formatMeasurement(summary.cutMaterialUm, plan.unit)}`,
      `Alignment waste: ${formatMeasurement(summary.alignmentWasteUm, plan.unit)}`,
      `Reusable tail: ${formatMeasurement(summary.reusableTailUm, plan.unit)}`,
      `Planner: ${summary.strategy}${summary.optimal ? " (optimal within model)" : " (heuristic)"}`
    );
  }
  for (const issue of plan.issues) {
    lines.push(`Issue [${issue.code}]: ${issue.message}`, `Repair: ${issue.repair}`);
  }
  return `${lines.join("\n")}\n`;
}

export function renderHtml(plan: ProjectPlan): string {
  const summary = plan.summary;
  const wallRows = plan.walls
    .flatMap((wall) =>
      wall.strips.map(
        (strip) => `
          <tr>
            <td>${escapeMarkup(strip.id)}</td>
            <td>${escapeMarkup(wall.id)}</td>
            <td>${strip.installIndex}</td>
            <td>${escapeMarkup(formatMeasurement(strip.cutLengthUm, plan.unit))}</td>
            <td>${escapeMarkup(formatMeasurement(strip.phaseUm, plan.unit))}</td>
          </tr>`
      )
    )
    .join("");
  const rollRows = plan.rolls
    .flatMap((roll) =>
      roll.cuts.map(
        (cut) => `
          <tr>
            <td>${escapeMarkup(roll.id)}</td>
            <td>${escapeMarkup(cut.stripId)}</td>
            <td>${escapeMarkup(formatMeasurement(cut.alignmentBeforeUm, plan.unit))}</td>
            <td>${escapeMarkup(formatMeasurement(cut.startUm, plan.unit))}</td>
            <td>${escapeMarkup(formatMeasurement(cut.endUm, plan.unit))}</td>
          </tr>`
      )
    )
    .join("");
  const issueMarkup =
    plan.issues.length === 0
      ? ""
      : `<section><h2>Blocking issues</h2>${plan.issues
          .map(
            (issue) =>
              `<article class="issue"><strong>${escapeMarkup(issue.code)}</strong><p>${escapeMarkup(issue.message)}</p><p><b>Repair:</b> ${escapeMarkup(issue.repair)}</p></article>`
          )
          .join("")}</section>`;
  const available = summary.rollsAvailable === null ? "not set" : String(summary.rollsAvailable);
  const plannerClaim =
    summary.strategy === "exact-pattern-dp"
      ? "optimal within the documented model"
      : summary.strategy === "deterministic-best-fit"
        ? "heuristic; not claimed optimal"
        : "unplanned; resolve blocking issues";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
  <title>${escapeMarkup(plan.project)} — RepeatCut</title>
  <style>
    :root{color-scheme:light;--ink:#1f2927;--muted:#66716e;--paper:#f4f0e7;--card:#fffdf8;--line:#d9d2c4;--accent:#2f6f68;--warn:#a64b2a}*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}main{max-width:1180px;margin:auto;padding:48px 28px 80px}header{display:grid;grid-template-columns:1fr auto;gap:24px;align-items:end;border-bottom:2px solid var(--ink);padding-bottom:22px}h1{font:700 clamp(34px,6vw,72px)/.95 ui-serif,Georgia,serif;margin:0;letter-spacing:-.04em}.eyebrow{text-transform:uppercase;letter-spacing:.16em;color:var(--accent);font-weight:800}.status{padding:8px 13px;border:1px solid currentColor;border-radius:999px;font-weight:800}.ready{color:var(--accent)}.shortage,.impossible{color:var(--warn)}.lede{max-width:720px;color:var(--muted);font-size:17px}.cards{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin:28px 0}.card{background:var(--card);border:1px solid var(--line);padding:16px;min-height:100px}.card b{display:block;font:700 27px/1.1 ui-serif,Georgia,serif;margin-top:8px}.card span{color:var(--muted);font-size:12px;text-transform:uppercase;letter-spacing:.1em}section{margin-top:34px}h2{font:700 28px/1.1 ui-serif,Georgia,serif}table{width:100%;border-collapse:collapse;background:var(--card);font-variant-numeric:tabular-nums}th,td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--line)}th{font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}.diagram{overflow:auto;background:var(--card);border:1px solid var(--line);padding:12px}.issue{border-left:4px solid var(--warn);background:#fff5ed;padding:14px 18px;margin:10px 0}.assumptions{columns:2;column-gap:40px}.assumptions li{break-inside:avoid;margin:0 0 10px}.foot{margin-top:44px;padding-top:18px;border-top:1px solid var(--line);color:var(--muted)}@media(max-width:800px){header{grid-template-columns:1fr}.cards{grid-template-columns:repeat(2,1fr)}.assumptions{columns:1}}@media print{body{background:white}main{padding:20px}.card,.diagram,table{break-inside:avoid}}
  </style>
</head>
<body>
<main>
  <header>
    <div><div class="eyebrow">RepeatCut ${escapeMarkup(plan.toolVersion)}</div><h1>${escapeMarkup(plan.project)}</h1><p class="lede">Numbered wallpaper installation order and roll-by-roll cuts. Check every physical roll label and reference motif before cutting.</p></div>
    <div class="status ${plan.status}">${plan.status.toUpperCase()}</div>
  </header>
  <div class="cards">
    <div class="card"><span>Strips</span><b>${summary.strips}</b></div>
    <div class="card"><span>Rolls needed</span><b>${summary.rollsNeeded}</b></div>
    <div class="card"><span>Rolls available</span><b>${escapeMarkup(available)}</b></div>
    <div class="card"><span>Alignment waste</span><b>${escapeMarkup(formatMeasurement(summary.alignmentWasteUm, plan.unit))}</b></div>
    <div class="card"><span>Reusable tail</span><b>${escapeMarkup(formatMeasurement(summary.reusableTailUm, plan.unit))}</b></div>
  </div>
${issueMarkup}
  <section><h2>Roll cutting map</h2><div class="diagram">${renderSvg(plan)}</div></section>
  <section><h2>Wall installation order</h2><table><thead><tr><th>Strip</th><th>Wall run</th><th>Install</th><th>Cut length</th><th>Pattern phase</th></tr></thead><tbody>${wallRows}</tbody></table></section>
  <section><h2>Cut coordinates</h2><table><thead><tr><th>Roll</th><th>Strip</th><th>Align before</th><th>Start</th><th>End</th></tr></thead><tbody>${rollRows}</tbody></table></section>
  <section><h2>Model assumptions</h2><ul class="assumptions">${plan.assumptions.map((assumption) => `<li>${escapeMarkup(assumption)}</li>`).join("")}</ul></section>
  <p class="foot">Planner: ${escapeMarkup(summary.strategy)} · ${plannerClaim} · script-free local report</p>
</main>
</body>
</html>
`;
}

export function renderSvg(plan: ProjectPlan): string {
  const rowHeight = 108;
  const height = Math.max(220, 150 + plan.rolls.length * rowHeight);
  const width = 1_200;
  const trackX = 180;
  const trackWidth = 920;
  const rows =
    plan.rolls.length === 0
      ? `<text x="180" y="150" class="empty">No roll map: resolve blocking issues first.</text>`
      : plan.rolls.map((roll, index) => renderRollSvg(plan, roll, index, trackX, trackWidth)).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="repeatcut-title repeatcut-desc">
  <title id="repeatcut-title">${escapeMarkup(plan.project)} roll cutting map</title>
  <desc id="repeatcut-desc">${plan.rolls.length} rolls and ${plan.summary.strips} numbered wallpaper strips</desc>
  <style>.title{font:700 28px Georgia,serif;fill:#1f2927}.sub{font:13px system-ui,sans-serif;fill:#66716e}.roll{font:700 13px system-ui,sans-serif;fill:#1f2927}.label{font:700 11px system-ui,sans-serif;fill:#fff}.measure{font:11px ui-monospace,monospace;fill:#66716e}.track{fill:#ece6db;stroke:#a89f90}.head{fill:#9d9589}.empty{font:16px system-ui,sans-serif;fill:#a64b2a}</style>
  <rect width="1200" height="${height}" fill="#fffdf8"/>
  <text x="60" y="55" class="title">${escapeMarkup(plan.project)}</text>
  <text x="60" y="83" class="sub">${escapeMarkup(plan.match)} · ${plan.summary.rollsNeeded} roll(s) · ${plan.summary.strips} strip(s)</text>
  ${rows}
</svg>`;
}

function renderRollSvg(
  plan: ProjectPlan,
  roll: RollPlan,
  index: number,
  trackX: number,
  trackWidth: number
): string {
  const y = 125 + index * 108;
  const scale = trackWidth / roll.lengthUm;
  const pieces = [
    `<text x="60" y="${y + 24}" class="roll">${escapeMarkup(roll.id)}</text>`,
    `<rect x="${trackX}" y="${y}" width="${trackWidth}" height="42" rx="4" class="track"/>`
  ];
  if (roll.headAllowanceUm > 0) {
    pieces.push(
      `<rect x="${trackX}" y="${y}" width="${numberAttribute(roll.headAllowanceUm * scale)}" height="42" rx="4" class="head"/>`
    );
  }
  for (const cut of roll.cuts) {
    const x = trackX + cut.startUm * scale;
    const cutWidth = Math.max(1, cut.lengthUm * scale);
    pieces.push(
      `<rect x="${numberAttribute(x)}" y="${y}" width="${numberAttribute(cutWidth)}" height="42" fill="${colorFor(cut.wallId)}"/>`,
      `<text x="${numberAttribute(x + 6)}" y="${y + 26}" class="label">${escapeMarkup(cut.stripId)}</text>`
    );
  }
  pieces.push(
    `<text x="${trackX}" y="${y + 65}" class="measure">0</text>`,
    `<text x="${trackX + trackWidth}" y="${y + 65}" text-anchor="end" class="measure">${escapeMarkup(formatMeasurement(roll.lengthUm, plan.unit))}</text>`,
    `<text x="${trackX + trackWidth}" y="${y + 84}" text-anchor="end" class="measure">tail ${escapeMarkup(formatMeasurement(roll.tailUm, plan.unit))}</text>`
  );
  return pieces.join("");
}

function colorFor(value: string): string {
  let hash = 0;
  for (const character of value) {
    hash = (hash * 31 + (character.codePointAt(0) ?? 0)) >>> 0;
  }
  return WALL_COLORS[hash % WALL_COLORS.length] ?? WALL_COLORS[0];
}

function numberAttribute(value: number): string {
  return Number(value.toFixed(2)).toString();
}

function escapeMarkup(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
