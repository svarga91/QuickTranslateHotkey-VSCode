# CLAUDE.md

VS Code extension "Quick Translate Hotkey". One shortcut (`Alt+Q`) translates between two configurable languages (`from` / `to`, defaults en / sk). Plain JavaScript, no dependencies, no build step. Code in `src/` (file map in DEVELOPMENT.md), tests in `test/` (`npm test`), commands / keybindings / settings in `package.json`. `README.md` is the Marketplace page (write it for users); add a `CHANGELOG.md` entry per version. Build and publishing notes are in `DEVELOPMENT.md` (not packaged).

## Names (never change after publishing)

Extension ID `svarga91.quick-translate-hotkey`, settings `quickTranslateHotkey.*`, commands `quickTranslateHotkey.show` / `.setApiKey`, secret `quickTranslateHotkey.googleApiKey`, repo `svarga91/QuickTranslateHotkey-VSCode`. Renaming breaks installs, settings and keybindings. The pre-1.0 name must not appear in the repo. No "Google" in the name (trademark). A future Chrome version would be `QuickTranslateHotkey-Chrome`.

## Product rules

- Keep it **simple**: one shortcut, few settings. No status bar display and no Ollama provider (both removed) unless asked.
- **Language-neutral:** don't name a specific language in the icon, description, command titles or other user-facing text. Use `from` / `to` / "your language"; runtime text uses `langName()`.
- The repo is public: no personal details in tracked files.

## How it works

- `quickTranslateHotkey.show` is bound to `alt+q` three times; `when` clauses pass `args.source`:
  - `editor` (selection): translate selection `from` → `to`.
  - `input` (editor, no selection): input box, translate `to` → `from`, copy, then auto-paste with `editor.action.clipboardPasteAction` 50 ms after the box closes.
  - `panel` (no editor focus, e.g. a webview): put a marker on the clipboard, run `editor.action.clipboardCopyAction`, poll up to 500 ms. Changed clipboard = selection; otherwise restore the clipboard and fall back to the input box (which auto-pastes). Skip the marker if the clipboard holds no text (only text can be restored). A second press while polling is ignored (`capturing`), and a `__quick-translate-hotkey-` marker is never taken as a selection.
  - From the Command Palette (no args): editor selection or input box, copy only, no paste.
- `PROVIDERS` (only `google`) is a lookup table; the dropdown keeps one entry on purpose. A new provider needs a table entry **and** its name in the `package.json` enum, plus its settings. Lookup uses `hasOwnProperty`.
- Google: official Cloud Translation v2 only (`translateGoogle`). Never the unofficial `translate_a/single?client=gtx` endpoint.
  - API key only in **SecretStorage** (`requireApiKey()` in `src/apiKey.js`), set via `quickTranslateHotkey.setApiKey` (empty removes it). **Never read a key from settings** (a project's settings could supply someone else's key). `translateGoogle` gets the key as an argument.
  - Key in the `X-Goog-Api-Key` header, never the URL.
  - `fetch` uses `AbortSignal.timeout(10000)`; timeouts / network errors get plain "check your connection or proxy" messages. (Standalone Node tests need a `setInterval` keep-alive for the timer.)
  - `from: auto` omits `source` (`"auto"` gets a 400). Empty `from` means `en`. Typed text needs a real `from`; the input path warns first.
  - No HTML-entity decoding: `format: "text"` returns plain characters.
  - Setup problems throw `NeedsSetupError(message, button, action)`, shown by `showNeedsSetup`.
- Results are shown with `showInformationMessage` (`showTranslation` in `src/ui.js`, not awaited), plus **Copy** unless already copied. VS Code keeps info toasts open while hovered; don't switch to timed `withProgress` toasts.
- **Security:** VS Code turns `[label](command:...)` in notifications and input box prompts into links that run commands. Every untrusted string shown there (translations, Google errors, setting values) goes through `noLinks()` (`src/text.js`). Copy / paste use the original text. Text over `MAX_CHARS` (5000) is refused before sending.

## Build and install

```
npx --yes @vscode/vsce package -o <scratch>/quick-translate-hotkey-<version>.vsix
code --install-extension <scratch>/quick-translate-hotkey-<version>.vsix --force
code --list-extensions --show-versions | grep quick-translate-hotkey
```

- Bump `version` before every install; the window must be reloaded.
- Test `.vsix` files go to the scratchpad; distributable ones in the project folder (git-ignored).
- `.vscodeignore` is an **allow-list**: a new file stays out of the package unless added. Check vsce's file list.
- `.gitattributes` / `.editorconfig` keep LF and UTF-8.

## Testing

`npm test` (`node --test`) runs `test/*.test.js`. `test/helpers/fakeVscode.js` replaces the `vscode` module and records messages, commands and clipboard. Tests replace `fetch` and never call Google. Add a test for every fix; run `npm test` before every package. A real-Google check needs the user's key from SecretStorage, which can't be read here; never print a key.

Untested in the real UI: whether `clipboardCopyAction` copies a selection from the Claude panel webview, and whether the paste lands in its chat box.

## Icon

`images/icon.svg` is the source; `images/icon.png` is 128×128 rendered from it. Flat Google colours on a white tile, no border: blue (#4285F4) bubble with white "Aa", green (#34A853) bubble with white ⇄ arrows as SVG paths, yellow (#FBBC04) and red (#EA4335) corner dots. Don't copy the Google Translate logo's layout or symbols. Re-render with headless Edge (`--headless=new --default-background-color=00000000 --window-size=128,128 --screenshot=...`) on an HTML page showing the SVG at 128 px; check it at 128 / 48 / 28 px on light and dark.

## Gotchas

- **Windows PowerShell 5.1 corrupts UTF-8** (reads as ANSI, writes a BOM that vsce rejects). Edit with the Edit tool or Node.
- **Keybinding:** `Alt+Q` is free in core and common extensions. Ruled out: `Ctrl+I`, `Ctrl+T`, `Ctrl+Alt+K`. To check core, search `workbench.desktop.main.js` for `primary:<keycode>` (Ctrl 2048, Alt 512, KeyA 31 … KeyZ 56; Alt+Q = 559).
- `"extensionKind": ["ui"]` is required so it runs locally in SSH remote windows.
- Changing publisher or `name` changes the ID: the old one must be uninstalled (both would bind Alt+Q) and the key set again (SecretStorage is per ID).
- `code --install-extension` leaves old version folders (marked in `%USERPROFILE%\.vscode\extensions\.obsolete`). Delete other `svarga91.quick-translate-hotkey-*` folders; if Settings look stale, fully restart VS Code. Compare visible setting descriptions with `package.json` to see which version is loaded.
