# Release process

RepeatCut releases are built from annotated Git tags by GitHub Actions.

## Local preflight

```sh
npm ci --ignore-scripts
npm run check
npm run assets
git diff --check
```

Review `CHANGELOG.md`, the package version, generated demo assets, and `git status`. The full gate must finish with `[check] RepeatCut release gate passed.`

## Tag and publish

Create an annotated tag whose value matches `v` plus `package.json` version:

```sh
git tag -a v0.1.0 -m "RepeatCut v0.1.0"
git push origin main
git push origin v0.1.0
```

The release workflow checks the version/tag match, runs the full gate, packs the npm tarball, writes SHA-256 checksums, and creates the GitHub Release. It uses only GitHub-maintained checkout/setup actions pinned to reviewed commits and the GitHub CLI present on the hosted runner.

## Remote verification

Confirm all of the following before announcing a release:

- the main-branch CI matrix is green on Ubuntu/Windows and Node 22/24;
- the tag is annotated and points to the intended commit;
- the Release is public and not a draft or prerelease;
- the `.tgz` and `SHA256SUMS.txt` assets are present;
- the tarball installs and `repeatcut version` prints the released version;
- the repository contributor list contains only expected authors.

If a workflow fails, follow [Troubleshooting](troubleshooting.md) and publish a new version tag after the fix rather than moving an announced tag.
