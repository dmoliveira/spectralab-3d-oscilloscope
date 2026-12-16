# Contributing to SpectraLab

Start with the [README commands](README.md#️-run-locally) and [engineering notes](docs/engineering.md). Keep app copy in Australian English. The lab works without network services after installation; include any new assets locally and record their origin.

## Add a guided experiment

1. Reproduce a surprising result in the sandbox. Choose one variable and an independent measurement, including units, interval and tolerance.
2. Append to `labs` in `src/lessons.ts`. The order is persistent: existing `#lab=…` links are one-based and progress uses zero-based IDs. Extend the hash range in `src/lab.ts` and update the curriculum links if adding a new ID.
3. Add the starting patch to `preset`, the evidence to `evidence` or `Reading`, and a predicate to `check`. Keep numerical algorithms in `src/dsp`; reuse them from the Worker. A silent monitor or disabled source must never satisfy an active-source problem.
4. Include a prediction, two increasingly specific hints, the equation, an implementation explanation and an extension with different numbers. Wire a keyboard control in `src/panels.tsx`.
5. Add an independent fixture, a wrong answer and a correct answer in `tests/unit`. Run the browser lesson on a small screen without WebGL and without sound. Update `public/guide.html`, including the separate teacher key.

## Release checks

Bump the app version once per release merged into `main`. Use `npm version patch --no-git-tag-version` for fixes, `minor` for new features or `major` for breaking changes. Commit both `package.json` and `package-lock.json` with the release. After deployment, check the footer against the package version and the published commit.

Add a short, plain-English entry to the [release notes](CHANGELOG.md). Start with what the change means for users, then list ✨ **Added**, 🔄 **Changed**, 🗑️ **Removed** and 🐛 **Fixed** in that order. Use “None” for empty categories. Publish the same notes on GitHub against the verified `vX.Y.Z` tag.

Run `npm run format`, then typecheck, lint, tests, build and `npm run test:e2e`. For a rendering change inspect the first view, rear, enlarged main CRT and mobile layout before regenerating the [gallery](docs/assets.md). Summarise reproducible evidence and limitations in the pull request.

After building, run `node scripts/measure.mjs` with full Playwright Chromium installed. It checks for hardware WebGL2 and measures two 60-second orbits, standard lighting first and diffuse-only lighting second. Use `--software` for SwiftShader and `--reverse` to swap the order. Run profiles one at a time and report the renderer, scaled frames and [frame times](docs/release.md#rendering-evidence).

For a fork, change the project base in `vite.config.ts`, `playwright.config.ts`, showcase and measurement scripts, canonical metadata, sitemap and README links. Select **Settings → Pages → GitHub Actions**. Only the deployment job needs Pages write and identity-token permissions.
