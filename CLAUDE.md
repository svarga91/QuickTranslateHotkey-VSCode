# CLAUDE.md

VS Code extension "Quick Translate Hotkey" (renamed in v1.0.0 because the first-choice name was taken on the Marketplace, and display names must be unique; check a new name with the Marketplace `extensionquery` API before using it). The old name must not appear anywhere in the repository. Since v1.0.0, every name follows "Quick Translate Hotkey": extension ID `svarga91.quick-translate-hotkey`, settings `quickTranslateHotkey.*`, commands `quickTranslateHotkey.show` / `.setApiKey`, secret `quickTranslateHotkey.googleApiKey`, GitHub repo `QuickTranslateHotkey-VSCode`. Once published, never rename the ID, settings or command IDs again: it would break users' installs, settings and keybindings. Don't put "Google" in the name (trademark; looks official). One shortcut (`Alt+Q`) translates between two configurable languages (`from` / `to`, defaults en / sk). Plain JavaScript with no dependencies and no build step. The code is in `src/` (since v0.20.0; before that one `extension.js`), split by job; DEVELOPMENT.md has the file map. Tests are in `test/` (`npm test`). The commands, keybindings and settings are in `package.json`. User-facing docs are in `README.md` (it becomes the Marketplace page, so keep it for users) and `CHANGELOG.md` (add an entry per version; the Marketplace shows it). Structure, tests, build and publishing notes are in `DEVELOPMENT.md` (not packaged).

GitHub repository: `svarga91/QuickTranslateHotkey-VSCode` (private until the user makes it public). The local folder is still `c:\work\inline-translate-popup`. The user plans a Chrome version of the same extension later, so repository names carry the platform suffix (e.g. `QuickTranslateHotkey-Chrome`). `package.json` `repository` / `homepage` / `bugs` point at it (removed in v0.19.0 while the repo was private, back in v1.0.0).

## Product rules

Keep it **simple**: one shortcut, few settings. This repository is public: don't write personal details about the user into tracked files.

**Keep the product language-neutral.** Slovak is only the default `to` value. Don't name Slovak (or any specific language) in the icon, the description, command titles or other user-facing text. Describe behaviour in terms of `from` / `to` or "your language"; the README may mention en / sk only as the defaults. Runtime text such as the input box title uses `langName()`, so it shows the configured languages.

## How it works

- `quickTranslateHotkey.show` is bound to `alt+q` **three times**, and the `when` clauses pass `args.source`:
  - `editor` (editor focus with a selection): translates the selection from `from` → `to`.
  - `input` (editor focus, no selection): opens an input box; translates `to` → `from`; copies the result, then **auto-pastes** it with `editor.action.clipboardPasteAction` (50 ms after the box closes, so focus is back in the editor or webview input). The popup then says "(pasted)". Added in v0.14.0 at the user's request: type in your language, get the other language inserted where you were typing.
  - `panel` (no editor focus, e.g. the Claude chat webview): puts a marker on the clipboard, runs `editor.action.clipboardCopyAction`, then polls for up to 500 ms. If the clipboard changed, that text is the selection. Otherwise it restores the clipboard and falls back to the input box. If the clipboard has no text (an image, copied files), no marker is written (v0.19.0), so a failed copy can't wipe that content; the API can only restore text. A second Alt+Q while a panel copy is still polling is ignored (`capturing` flag, v1.0.0), and a `__quick-translate-hotkey-` marker is never taken as a selection; otherwise two presses swapped markers and lost the clipboard.
  - The `panel` fallback to the input box also auto-pastes, back into the panel's input (e.g. the Claude chat box).
  - Called from the Command Palette, there are no args: it uses the editor selection if there is one, otherwise the input box. In that case it does **not** paste (focus returns to an unpredictable place), only copies.
  - Untested in the real UI: whether the paste lands in the Claude chat box (same webview question as the copy).
- `PROVIDERS` (only `google`) is a lookup table. To add a provider, add a function to the table **and** its name to the `enum` in `package.json`, together with any new settings. The provider dropdown is kept with a single entry on purpose, so that more providers can be added later.
- Google: official Cloud Translation v2 API only (`translateGoogle`). **An API key is required**; the unofficial free `translate_a/single?client=gtx` endpoint was removed in v0.16.0 and must not come back. Since v0.18.0 (code-review fixes the user picked):
  - The key is in **SecretStorage** (`context.secrets`, secret name `quickTranslateHotkey.googleApiKey`), set with the command `quickTranslateHotkey.setApiKey` (password input box; empty input removes the key). It is not synced and can't land in a workspace `.vscode/settings.json`.
  - There is no API key setting. Pre-1.0 builds had an API key setting and a migration into SecretStorage (which ignored keys in a project's `.vscode/settings.json`, since they could bill someone else); both were removed in v1.0.0 with the rename. Never read a key from settings: a project's settings file could supply someone else's key. `requireApiKey()` (`src/apiKey.js`) reads SecretStorage; `translateGoogle` gets the key as an argument and never reads storage.
  - The key is sent in the `X-Goog-Api-Key` header, never in the URL (proxy logs).
  - `fetch` has `AbortSignal.timeout(10000)`; timeouts and network errors get plain "check your connection or proxy" messages. (In a standalone Node test the timeout timer doesn't keep the process alive; add a `setInterval` keep-alive.)
  - `from: auto` leaves `source` out of the request so Google detects the language; `source: "auto"` is rejected with 400. An empty `from` means the default `en`, not auto (fixed in v0.18.1). Typed text needs a real `from`, so the input box path warns (Open Settings) before showing the box.
  - No HTML-entity decoding: verified that `format: "text"` returns apostrophes, quotes and `&` as plain characters. Decoding would corrupt text that really contains `&lt;` etc.
  - Setup problems throw `NeedsSetupError(message, button, action)`, shown by `showNeedsSetup` as a warning with one button.
- The user's real key: before v0.18 it was in their `settings.json`; after their first Alt+Q on v0.18 it is only in SecretStorage, which tests can't read. Tests then need a key from the user or test only the no-key / invalid-key paths. Never print a key.
- The translation is always shown with `showInformationMessage` (`showTranslation` in `src/ui.js`, not awaited), plus a **Copy** button unless the result was already copied. Reason (v0.15.0, user request): the user wants the notification to **stay visible while hovered**. VS Code core hides info toasts after 10 s (`PURGE_TIMEOUT`, Info: 1e4) but re-checks while the toast is hovered or focused. Extensions can't detect hover, so a `withProgress` notification closed on a timer (used up to v0.14) closed even under the mouse. Consequence: the visible time is VS Code's, so the `seconds` setting was removed. Don't go back to `withProgress` toasts.
- **Security (v0.19.1, security review before publishing):** VS Code turns `[label](command:...)` in any notification message, and in an input box prompt (missed until v0.19.2), into a clickable link that runs a command (`allowCommands: true`, verified in `workbench.desktop.main.js`). So every untrusted string shown in a notification or input box (the translation, Google error text, setting values) goes through `noLinks()` (`src/text.js`, tested in `test/text.test.js` against VS Code's own link pattern), which puts U+200B between `]` and `(`. Only the display changes; Copy and paste use the original. Keep this for any new message. The provider lookup uses `hasOwnProperty` (a workspace setting like `constructor` must not hit a built-in). Text over `MAX_CHARS` (5000) is refused with a warning before anything is sent (cost and accidental whole-file sends).
- A status bar (footer) display option existed in v0.5–v0.12 and was removed in v0.13.0 because the user barely noticed it. Don't add it back unless asked.
- An Ollama provider existed in v0.6–v0.11 and was removed in v0.12.0 at the user's request (they won't use it). Don't add it back unless asked.

## Build and install

```
npx --yes @vscode/vsce package -o <scratch>/quick-translate-hotkey-<version>.vsix
code --install-extension <scratch>/quick-translate-hotkey-<version>.vsix --force
code --list-extensions --show-versions | grep quick-translate-hotkey
```

- **Bump `version` in `package.json` before every install**, so the user can see which build is installed. The user must reload the VS Code window to load the new build.
- Write `.vsix` files to the scratchpad, not the repo (`.vscodeignore` leaves them out anyway).
- `.vscodeignore` is an **allow-list** (`**`, then `!src/**`, icon.png, package.json, README.md, CHANGELOG.md, LICENSE). A new file stays out of the package unless it is added there. Check the file list vsce prints.
- `.gitattributes` / `.editorconfig` keep LF line endings and UTF-8.

## Testing

`npm test` (Node's built-in `node --test`, no dependencies) runs `test/*.test.js`. `test/helpers/fakeVscode.js` replaces the `vscode` module (hooks `Module._load`) and records what was shown, run and put on the clipboard. Tests replace `fetch`, so they never call Google. Add a test for every fix and run `npm test` before every package. A real-Google check needs the user's key, which is in SecretStorage and can't be read from here.

Still untested in the real UI: whether `clipboardCopyAction` copies a selection from the Claude panel webview.

## Icon

`images/icon.svg` is the source; `images/icon.png` is a 128×128 PNG rendered from it. The design (chosen by the user from three candidates in v0.12.2) is flat, in Google colours, on a white tile without a border (the grey #DADCE0 border was removed in v1.0.0 at the user's request): a blue (#4285F4) bubble with white "Aa", a green (#34A853) bubble with white ⇄ swap arrows drawn as SVG paths (not a font glyph), and small yellow (#FBBC04) and red (#EA4335) dots in the corners. It borrows Google's colours only. Don't copy the Google Translate logo's layout or symbols (trademark; it could pass for an official Google extension). It's deliberately language-neutral; earlier versions used A/Š, EN/SK, and a blue-violet gradient tile. To re-render, use headless Edge (`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`) with `--headless=new --default-background-color=00000000 --window-size=128,128 --screenshot=...` on an HTML page that shows the SVG at 128 px. Look at it at 128, 48 and 28 px on light and dark backgrounds before shipping.

## Gotchas

- **Windows PowerShell 5.1 corrupts UTF-8 files.** `Get-Content`/`Set-Content` without `-Encoding` read UTF-8 as ANSI (garbling `→`, `–`, `Š`) and write a BOM, which makes vsce reject `package.json`. Edit files with the Edit tool or Node, not PowerShell.
- **Keybinding choice:** `Alt+Q` is free in VS Code core, the built-in extensions and the user's extensions. Ruled out: `Ctrl+I` (Copilot inline chat, suggest, terminal chat), `Ctrl+T` (Go to Symbol in Workspace), `Ctrl+Alt+K` (Claude Code). To check a key in core, search `resources/app/out/vs/workbench/workbench.desktop.main.js` for `primary:<keycode>` (Ctrl = 2048, Alt = 512, KeyA = 31 … KeyZ = 56; e.g. Alt+Q = 559).
- `"extensionKind": ["ui"]` is required. The user also works in SSH remote windows. Without it, a locally installed copy doesn't run there and its settings don't appear in Settings. The extension only uses the clipboard, notifications and keybindings, so it belongs on the local machine.
- **Extension ID** is `svarga91.quick-translate-hotkey` since v1.0.0 (pre-1.0 test builds used other IDs). Changing the publisher or `name` changes the ID, and VS Code treats it as a different extension: uninstall the old ID, or both bind Alt+Q. SecretStorage is per extension ID, so the key must be set again after an ID change.
- **Stale old versions:** each `code --install-extension` leaves the previous version's folder behind, marked in `%USERPROFILE%\.vscode\extensions\.obsolete`. A window reload is not always enough: the user's Settings UI kept showing v0.4.0's settings (v0.12.3 was installed). After installing, delete the other `svarga91.quick-translate-hotkey-*` folders, and have the user fully close and reopen VS Code if something looks stale.
- If the user says a setting is missing, compare the setting descriptions they see with `package.json`; that tells you which version is loaded. Then check for stale folders (above) or a remote window.

## Possible next steps

- Real-UI test of the Claude panel case (see Testing).
- Publishing (optional): the requirements and steps are in DEVELOPMENT.md. `publisher` (`svarga91`) and `license` (MIT, LICENSE file, copyright Stefan Varga) are set; `repository` / `homepage` / `bugs` are set. v1.0.0 is the first public release (upload of the `.vsix` on the Marketplace manage page, or `vsce login` / `vsce publish`). Distributable `.vsix` files go in the project folder (git-ignored via `.gitignore`), test builds in the scratchpad.
- The user may ask for more providers (see `PROVIDERS` above).
