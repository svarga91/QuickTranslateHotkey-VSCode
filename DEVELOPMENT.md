# Development

Notes for building and publishing Quick Translate Hotkey. Users only need [README.md](README.md). This file is not included in the extension package.

## Project structure

Plain JavaScript (CommonJS), no runtime dependencies and no build step: VS Code runs the files in `src/` as they are.

```
src/
  extension.js        entry point (package.json "main"): registers the commands
  translate.js        the Alt+Q command: where the text comes from, translating, pasting
  capture.js          reading the editor selection or a panel's selection
  apiKey.js           API key in secure storage, the Set API Key command
  ui.js               notifications
  text.js             text helpers: language names, "auto", blocking command links (noLinks)
  providers/
    index.js          provider table (setting value -> function)
    google.js         Google Cloud Translation API v2
test/
  text.test.js        text helpers
  google.test.js      Google requests and errors, with a fake fetch
  extension.test.js   the commands, with a fake vscode module
  helpers/fakeVscode.js
images/icon.svg       icon source; icon.png is rendered from it
```

`text.js` and `providers/` don't use the VS Code API, so they are tested with plain Node.

**Security rule:** VS Code turns `[label](command:...)` in notifications and input box prompts into clickable links that run commands. Pass any text that doesn't come from this code (translations, error text from Google, setting values) through `noLinks()` before showing it.

**Adding a provider:** add a file in `src/providers/`, add it to `PROVIDERS` in `src/providers/index.js`, add its name to the `quickTranslateHotkey.provider` enum in `package.json`, and add any settings it needs.

## Tests

You need Node.js 22 or newer (the test command uses a file pattern). In this folder, run:

```
npm test
```

The tests use Node's built-in test runner and don't install anything. They don't call Google: requests go to a fake `fetch`.

## Build from source

```
npm run package
```

This runs `vsce package` and creates `quick-translate-hotkey-<version>.vsix`. Install it as described in the README's Install section.

Only the files listed in `.vscodeignore` (an allow-list) go into the package: `src/`, the icon, `package.json`, `README.md`, `CHANGELOG.md` and `LICENSE`.

To try changes without installing, open this folder in VS Code and press **F5**. A second VS Code window opens with the extension loaded.

Raise `version` in `package.json` and add a `CHANGELOG.md` entry for every release.

## Publishing to the VS Code Marketplace

Not needed for personal or work use: the `.vsix` file is enough. Publish only if you want the extension to be public, searchable in the Extensions view, and updated automatically.

### Requirements

- **A Microsoft account** and a **Marketplace publisher**. Create the publisher at <https://marketplace.visualstudio.com/manage>. Its ID becomes part of the extension ID (`<publisher>.quick-translate-hotkey`) and its display name is shown publicly.
- **An Azure DevOps Personal Access Token (PAT).** Create it in Azure DevOps (<https://dev.azure.com>) under **User settings → Personal access tokens**, with **Organization: All accessible organizations** and the scope **Marketplace → Manage**. Keep it secret; it expires on the date you choose.
- **`package.json` fields:** `publisher` is `svarga91` (the extension ID is `svarga91.quick-translate-hotkey`) and `license` is `MIT`. The publisher you create on the Marketplace must have exactly the ID `svarga91`.
- **Repository links:** `repository`, `homepage` and `bugs` point to <https://github.com/svarga91/QuickTranslateHotkey-VSCode> (public). The Marketplace page links to it, and relative links in the README work.
- **`version`** must be higher than the last published version for every update.
- **A `LICENSE` file** (MIT).
- Optional: `categories` (e.g. `["Other"]`) and `keywords` (e.g. `["translate", "translation"]`) in `package.json`, to make the extension easier to find.
- **README.md** becomes the extension's page on the Marketplace, so keep it written for users. Images must use `https://` links (relative image links only work with `repository` set).
- **The icon** (`images/icon.png`, 128×128 PNG). It must not be an SVG, and shouldn't imitate another company's logo.

### Steps

1. Create the `svarga91` publisher and the Personal Access Token (see above).
2. Build and test the package locally (see [Build from source](#build-from-source)), then install the `.vsix` and try it.
3. Sign in: `npx @vscode/vsce login svarga91` and paste the PAT.
4. Publish: `npx @vscode/vsce publish`. The extension usually appears on the Marketplace within a few minutes.
5. For updates, raise `version` and publish again (or add `patch` after `publish` to raise the version automatically).

Optional: also publish to [Open VSX](https://open-vsx.org) for VS Code–compatible editors (VSCodium, Cursor and others): create an account and a namespace there, then run `npx ovsx publish quick-translate-hotkey-<version>.vsix -p <token>`.
