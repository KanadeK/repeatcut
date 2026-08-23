# Security policy

## Supported version

Security fixes are applied to the latest GitHub Release.

## Reporting a vulnerability

Use GitHub's private vulnerability reporting for this repository. Do not open a public issue for a suspected vulnerability or include secrets, private project files, or customer/site measurements in a report.

Include the affected version, reproduction steps, impact, and the smallest safe sample input. Expect an acknowledgement within seven days. No bounty is promised.

## Security properties

RepeatCut runs offline and has zero runtime dependencies. Its CLI caps input size and validates all external JSON fields. HTML and SVG reports escape external labels, include no script or external resource, and the HTML applies a restrictive Content Security Policy.

Output paths are chosen by the invoking user and are overwritten when explicitly supplied. Review paths before running the CLI in an automated environment.
