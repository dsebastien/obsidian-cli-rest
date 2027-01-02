# Changelog

All notable changes to this project will be documented in this file.

## [2.2.3](https://github.com/dsebastien/obsidian-cli-rest/compare/2.2.2...2.2.3) (2027-01-02)

### Fixed

- A request that names no vault now runs in the vault the plugin is installed in. Before, it ran in the Obsidian window you used last. With two vaults open, an AI assistant could read or write in the wrong one.
- To send these requests to another vault, name it in the request, or set **Default vault** in **Settings → REST and MCP server → Advanced**.

## [2.2.2](https://github.com/dsebastien/obsidian-cli-rest/compare/2.2.1...2.2.2) (2026-12-31)

### Security

- **Please update.** In earlier versions, a specially written address could reach the REST commands without the API key: read, change and delete notes, and run code, even with **Allow dangerous commands** off. By default only programs on your own computer could do this. If you set the bind address to `0.0.0.0` or another network address, any device on that network could. The key is now checked on the exact address that runs. Thanks to kta1kri for the report.
- If your server was open to a network, also regenerate your API key after the update.
- A client that has the API key can no longer get around the **Allow dangerous commands** and **Blocked commands** settings with a specially written request.

### Changed

- A flag that starts with `--` and that the Obsidian CLI does not know is now refused with an error. Before, the CLI ignored it. Write flags without the dashes, for example `total`.

## [2.2.1](https://github.com/dsebastien/obsidian-cli-rest/compare/2.2.0...2.2.1) (2026-12-15)

### Fixed

- Lists keep their bullets when you export a note to PDF. The plugin's styles reset some of Obsidian's own styles. Now they apply only to the plugin itself.

## [2.2.0](https://github.com/dsebastien/obsidian-cli-rest/compare/2.1.3...2.2.0) (2026-10-03)

### Your API key now lives in Obsidian's secret storage

The API key used to sit in plain text in the plugin's data file, which syncs with your vault (Git, Syncthing, cloud sync). It is now kept in Obsidian's secret storage on each device instead. The plugin settings only remember the name of the secret.

- **Nothing to do.** Every device moves its key into its own secret storage automatically on its next start. Your scripts and MCP clients keep working with the same key.
- **The plain-text copy is removed after 60 days.** It stays in the data file for now so that all your synced devices can pick up the key on their own. Once every device runs this version, you can remove it right away with **Remove plain-text copy now** in **Settings → REST and MCP server → Security**.
- **Regenerating the key** now writes the new key to this device's secret storage only. Enter it on your other devices too, and update your clients.
- If a device ever has neither the secret nor the plain-text copy, the plugin tells you and does not start the server, instead of silently creating a new key that would break your clients.

## [2.1.3](https://github.com/dsebastien/obsidian-cli-rest/compare/2.1.2...2.1.3) (2026-09-28)

### Bug Fixes

* **plugin:** let an unloaded instance neither save, report nor retry ([ea418f7](https://github.com/dsebastien/obsidian-cli-rest/commit/ea418f7f479291ac9e0adbf558185e126cec333b))
* **plugin:** never listen beyond loopback without an API key ([08b6fc1](https://github.com/dsebastien/obsidian-cli-rest/commit/08b6fc18d5d5972abd8180d6db15f673e8b5780e))
* **plugin:** run server starts and stops one at a time ([1db58cb](https://github.com/dsebastien/obsidian-cli-rest/commit/1db58cb3f8363cf1324c77bf275e091ef53eca7c))
* **plugin:** write nothing once unloaded and treat a blank key as missing ([e31d554](https://github.com/dsebastien/obsidian-cli-rest/commit/e31d55470cddc919c5efe07be64818cdd0316257))

## [2.1.2](https://github.com/dsebastien/obsidian-cli-rest/compare/2.1.1...2.1.2) (2026-09-28)

### Bug Fixes

* **plugin:** keep the support block from stacking on every settings refresh ([9c57b6e](https://github.com/dsebastien/obsidian-cli-rest/commit/9c57b6e1fade345112e608a22d858ee072bb716b))

## [2.1.1](https://github.com/dsebastien/obsidian-cli-rest/compare/2.1.0...2.1.1) (2026-09-23)

### Bug Fixes

* **build:** harden the release path from the template ([7980b1f](https://github.com/dsebastien/obsidian-cli-rest/commit/7980b1f4794e72024e71ba9461d8ec9d630f58ae))
* **build:** rebuild versions.json from the published releases ([7a588bc](https://github.com/dsebastien/obsidian-cli-rest/commit/7a588bca509c6cd21f64298ff70004a6854e591a))
* **plugin:** never let an unloaded instance bind or keep the port ([aaeb3eb](https://github.com/dsebastien/obsidian-cli-rest/commit/aaeb3eb62a41a32893826e743be5b76c3e8418b8))

## [2.1.0](https://github.com/dsebastien/obsidian-cli-rest/compare/2.0.0...2.1.0) (2026-09-22)

### Features

* **build:** fail the build on a lockfile the catalog review cannot parse ([3849fae](https://github.com/dsebastien/obsidian-cli-rest/commit/3849fae49b586abb098c7c814094322d1bcf58b9))
* **build:** make the rule floor check that it is still wired in ([c2171ed](https://github.com/dsebastien/obsidian-cli-rest/commit/c2171ed2ca8b4862d43b5a41b0cb9040e5886390))
* **build:** refuse commits that loosen the rules instead of fixing the finding ([dbee567](https://github.com/dsebastien/obsidian-cli-rest/commit/dbee567928e74221a89ea3f84123981588f1fa51))

### Bug Fixes

* **deps:** move the fast-uri override off the vulnerable line ([3cef64a](https://github.com/dsebastien/obsidian-cli-rest/commit/3cef64a76aff4f0d41d6761acf837f80c5cae0a8))
* **deps:** move the js-yaml override off the vulnerable line ([56869ce](https://github.com/dsebastien/obsidian-cli-rest/commit/56869ce7e6e313a0940fd2924401c7a85a756036))
* **plugin:** apply a regenerated API key right away instead of at the next restart ([191563b](https://github.com/dsebastien/obsidian-cli-rest/commit/191563b99738fe13926de2c4a8f096256074113c))

## [2.0.0](https://github.com/dsebastien/obsidian-cli-rest/compare/1.4.0...2.0.0) (2026-08-28)

### ⚠ BREAKING CHANGES

* **plugin:** minAppVersion moves 1.8.7 -> 1.13.0.

Ports the imperative settings tab to the declarative API following the
fleet recipe. 10 scalars become control definitions bridged through a
new Plugin.updateSettings (persist-then-commit — memory swaps only
after saveData succeeds, replacing the tab-private updateSetting that
mutated memory first). setControlValue rejects on failure, including
type mismatches and out-of-range numbers.

Live state stays imperative: server status (Start/Stop), CLI status
(Recheck) and the API key row (Copy / Regenerate) are render rows
refreshed via update(); "Listening on" and the 0.0.0.0 security warning
are conditionally-visible definitions re-evaluated per render.

Parity notes: blockedCommands keeps its exact split/trim/filter
normalization; defaultVault is deliberately not trimmed; port and
requestTimeout mirror the zod schema's bounds inline with NO
defaultValue (a cleared field is refused, not silently reset). The API
key field's inline setCssStyles moved to a CSS class.

Guard spec + AGENTS.md "Declarative settings" ported from the template.

Settings pane rendering needs eyes-on verification in Obsidian.

### Features

* **plugin:** declare settings via getSettingDefinitions (Obsidian 1.13) ([b8008b3](https://github.com/dsebastien/obsidian-cli-rest/commit/b8008b393148607cff7af1fd8f6fa196ed562456))
* **plugin:** show what's new in a tab instead of a modal dialog ([51cbcb7](https://github.com/dsebastien/obsidian-cli-rest/commit/51cbcb76bf238eb666b953967cdda3b6d92979b2))
* **plugin:** surface support CTAs everywhere users can see them ([dc57bae](https://github.com/dsebastien/obsidian-cli-rest/commit/dc57bae4916b338c4e270b908a8ec96f48b64756))

### Bug Fixes

* **build:** port template catalog-reviewer + toolchain fixes (2.8.0+) ([7457ed0](https://github.com/dsebastien/obsidian-cli-rest/commit/7457ed0ae767aeaea4a578e16538df951a563e90))
* **plugin:** bring back the follow button, and stop lying about brands ([6640bba](https://github.com/dsebastien/obsidian-cli-rest/commit/6640bba96a6d0ecce2508e4b8cb5d182ee0c511f))
* **plugin:** serialize settings writes — overlapping edits lost data ([09a8dd0](https://github.com/dsebastien/obsidian-cli-rest/commit/09a8dd07ee080ad986ea51ebd49a12c04d8a2409))

## [1.4.0](https://github.com/dsebastien/obsidian-cli-rest/compare/1.3.0...1.4.0) (2026-07-29)

### Features

* **plugin:** aggregate what's new dialogs across simultaneously updated plugins ([a2d660e](https://github.com/dsebastien/obsidian-cli-rest/commit/a2d660e79460a5e3970481df52847e3465d116bc))

## [1.3.0](https://github.com/dsebastien/obsidian-cli-rest/compare/1.2.0...1.3.0) (2026-07-29)

### Features

* **plugin:** add Knowii community to the what's new dialog and harden it ([2e487d0](https://github.com/dsebastien/obsidian-cli-rest/commit/2e487d082937ef6356962dd2eed77d3fe8670f27))

## [1.2.0](https://github.com/dsebastien/obsidian-cli-rest/compare/1.1.9...1.2.0) (2026-07-27)

### Features

* **plugin:** show a what's new dialog once after plugin updates ([25711a5](https://github.com/dsebastien/obsidian-cli-rest/commit/25711a5a54ba97de2f3e13307d3ec189608aeb47))

## [1.1.9](https://github.com/dsebastien/obsidian-cli-rest/compare/1.1.8...1.1.9) (2026-07-17)

## [1.1.8](https://github.com/dsebastien/obsidian-cli-rest/compare/1.1.7...1.1.8) (2026-06-17)

### Bug Fixes

* **deps:** clear all dependency vulnerability advisories ([1a9809e](https://github.com/dsebastien/obsidian-cli-rest/commit/1a9809e473f50a00ab8f1122afcd00a0d09ea05e))

## [1.1.7](https://github.com/dsebastien/obsidian-cli-rest/compare/1.1.6...1.1.7) (2026-06-17)

## [1.1.6](https://github.com/dsebastien/obsidian-cli-rest/compare/1.1.5...1.1.6) (2026-05-15)

## [1.1.5](https://github.com/dsebastien/obsidian-cli-rest/compare/1.1.4...1.1.5) (2026-05-15)

## [1.1.4](https://github.com/dsebastien/obsidian-cli-rest/compare/1.1.3...1.1.4) (2026-05-15)

### Bug Fixes

* **all:** fixed Already connected to a transport issue ([3a17a4b](https://github.com/dsebastien/obsidian-cli-rest/commit/3a17a4b94393127572050a31c4ff93f4d2b33807)), closes [#1](https://github.com/dsebastien/obsidian-cli-rest/issues/1)
* **all:** fixed CLI binary not detected on MacOS ([0444b68](https://github.com/dsebastien/obsidian-cli-rest/commit/0444b689ff43980015c81be7fbfaef4d7832ca75)), closes [#2](https://github.com/dsebastien/obsidian-cli-rest/issues/2)

## [1.1.3](https://github.com/dsebastien/obsidian-cli-rest/compare/1.1.2...1.1.3) (2026-05-15)

## [1.1.2](https://github.com/dsebastien/obsidian-cli-rest/compare/1.1.1...1.1.2) (2026-05-14)

## [1.1.1](https://github.com/dsebastien/obsidian-cli-rest/compare/1.1.0...1.1.1) (2026-05-13)

## [1.1.0](https://github.com/dsebastien/obsidian-cli-rest/compare/1.0.1...1.1.0) (2026-05-13)

### Features

* **all:** improved obsidian cli detection/usage ([c8f6495](https://github.com/dsebastien/obsidian-cli-rest/commit/c8f6495596f7489f9b9d2fc403293c3325171c01))
* **all:** updated release workflow and removed hardcoded cli entries ([4367e3c](https://github.com/dsebastien/obsidian-cli-rest/commit/4367e3c9a80c51790b22f26da56253c0916f3400))

## [1.0.1](https://github.com/dsebastien/obsidian-cli-rest/compare/1.0.0...1.0.1) (2026-04-16)

### Bug Fixes

* **all:** improved obsidian cli detection ([c646e4f](https://github.com/dsebastien/obsidian-cli-rest/commit/c646e4f64cd2408ab0e900999d6bfb10cf4c8cf7))

## [1.0.0](https://github.com/dsebastien/obsidian-cli-rest/compare/0.1.0...1.0.0) (2026-04-15)

### Features

* **all:** improved behavior and performance at startup (loading in the background) ([ad8ad05](https://github.com/dsebastien/obsidian-cli-rest/commit/ad8ad051505224c0320da9cc014c2f27f700ba20))
* **all:** improved MCP and docs ([24b5a85](https://github.com/dsebastien/obsidian-cli-rest/commit/24b5a85ff5cbb910faea646d8419408f2ff6cb6b))
* **all:** updated ([c66b093](https://github.com/dsebastien/obsidian-cli-rest/commit/c66b093a12528e1fe475558b93133f2d3697a26b))

## 0.1.0 (2026-02-21)

### Features

* **all:** improved api docs ([2c9a041](https://github.com/dsebastien/obsidian-cli-rest/commit/2c9a0416380871ae356a88cc8e486b678ed4c1b6))
* **all:** improved command discovery ([0879d7b](https://github.com/dsebastien/obsidian-cli-rest/commit/0879d7bebd0f7e0106303c4b2ace59a8842f9d1e))
* **all:** initial implementation of the RESTful API and MCP server ([58f64da](https://github.com/dsebastien/obsidian-cli-rest/commit/58f64da873e44c579d8d57864e3186fe3552aacf))
* **all:** updated ([1b35202](https://github.com/dsebastien/obsidian-cli-rest/commit/1b352020b8bab46a811c89d0f7e38bc93a742bdc))
* **all:** updated docs ([b08189f](https://github.com/dsebastien/obsidian-cli-rest/commit/b08189faec4e8b3bc51b8f193544a4b007a38e75))























