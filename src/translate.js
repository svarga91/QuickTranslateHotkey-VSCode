// The "Quick Translate Hotkey: Translate Selection or Typed Text" command (Alt+Q).
const vscode = require('vscode');
const { langName, isAuto, noLinks } = require('./text');
const { getProvider } = require('./providers');
const { requireApiKey } = require('./apiKey');
const { editorSelection, copyFromFocusedPanel, sleep } = require('./capture');
const { NeedsSetupError, openSettingsAt, showNeedsSetup, showTranslation, showError } = require('./ui');

// Longest text sent in one go. Protects against translating (and paying for) a whole file selected
// by mistake.
const MAX_CHARS = 5000;

/**
 * The one shortcut (Alt+Q). The keybinding passes `source`, which tells where focus is:
 *   editor  (editor with a selection)    -> translate the selection `from` -> `to`
 *   input   (editor without selection)   -> ask for text in `to`, translate it to `from`, paste it
 *   panel   (anywhere else: Claude panel, other webviews, inputs) -> copy its selection if there
 *           is one, otherwise ask for text
 * From the Command Palette there are no args: use the editor selection if there is one.
 */
async function show(args = {}) {
  const source = args.source || (editorSelection().trim() ? 'editor' : 'input');
  let text = '';

  if (source === 'editor') {
    text = editorSelection();
    if (text) await vscode.env.clipboard.writeText(text);
  } else if (source === 'panel') {
    text = await copyFromFocusedPanel();
    if (text === null) return; // Alt+Q pressed again while the first press is still copying
  }

  text = text.trim();
  if (text) return translateAndDisplay(text);
  // Paste only when started from the shortcut: then we know focus was in an editor or panel input
  // and returns there when the input box closes. From the Command Palette it's unpredictable.
  return askAndTranslateReverse({ paste: !!args.source });
}

/**
 * Type text in the `to` language and get it in the `from` language. The result is put on the
 * clipboard and, if `paste` is set, pasted into the input that had focus (like pressing Ctrl+V).
 */
async function askAndTranslateReverse({ paste = false } = {}) {
  const cfg = vscode.workspace.getConfiguration('quickTranslateHotkey');
  if (isAuto(cfg.get('from'))) {
    // Typed text is translated into `from`, so it needs a real language, not "auto". Say so before
    // the user types anything.
    return showNeedsSetup(new NeedsSetupError(
      'To translate typed text, set "From" to a language code instead of "auto".',
      'Open Settings',
      openSettingsAt('quickTranslateHotkey.from')
    ));
  }
  // The input box's prompt also turns [label](command:...) into a clickable link, and these values
  // can come from a project's .vscode/settings.json.
  const lang = noLinks(langName(cfg.get('to') || 'sk'));
  const target = noLinks(langName(cfg.get('from') || 'en'));
  const text = await vscode.window.showInputBox({
    title: `Quick Translate Hotkey: ${lang} → ${target}`,
    prompt: paste
      ? `Type ${lang} text and press Enter. The ${target} translation is pasted where you were typing.`
      : `Type ${lang} text and press Enter. The ${target} translation is copied to the clipboard.`,
    placeHolder: `${lang} text`,
    ignoreFocusOut: true,
  });
  if (!text || !text.trim()) return;
  await translateAndDisplay(text.trim(), { reverse: true, copyResult: true, paste });
}

async function translateAndDisplay(text, { reverse = false, copyResult = false, paste = false } = {}) {
  const cfg = vscode.workspace.getConfiguration('quickTranslateHotkey');
  let from = cfg.get('from') || 'en';
  let to = cfg.get('to') || 'sk';
  if (reverse) [from, to] = [to, from];

  const providerName = cfg.get('provider') || 'google';
  const provider = getProvider(providerName);
  if (!provider) return showError(`Quick Translate Hotkey: unknown provider "${providerName}".`);
  if (text.length > MAX_CHARS) {
    return vscode.window.showWarningMessage(
      `Quick Translate Hotkey: the text is too long (${text.length.toLocaleString('en')} characters). ` +
        `Select at most ${MAX_CHARS.toLocaleString('en')} characters.`
    );
  }

  let result;
  // Show that something is happening while the provider answers.
  const busy = vscode.window.setStatusBarMessage(`$(sync~spin) Translating (${providerName})...`);
  try {
    // Google is the only provider and needs a key. A provider without a key would skip this.
    const apiKey = await requireApiKey();
    result = await provider(text, from, to, { apiKey });
  } catch (e) {
    if (e instanceof NeedsSetupError) return showNeedsSetup(e);
    return showError(`Translation failed: ${e.message}`);
  } finally {
    busy.dispose();
  }
  if (!result) return showError('Translation failed: empty result.');

  let prefix = '';
  if (copyResult) {
    await vscode.env.clipboard.writeText(result);
    prefix = '(copied) ';
  }
  // Paste only what was just copied: otherwise Ctrl+V would insert the user's old clipboard.
  if (paste && copyResult) {
    // The input box has closed and focus is back in the editor or panel input. The same Paste
    // command as Ctrl+V works in both, including webviews such as the Claude chat box.
    await sleep(50);
    try {
      await vscode.commands.executeCommand('editor.action.clipboardPasteAction');
      prefix = '(pasted) ';
    } catch {
      // Leave "(copied)": the user can still press Ctrl+V.
    }
  }
  showTranslation(prefix, result, { copied: copyResult });
}

module.exports = { show, translateAndDisplay, MAX_CHARS };
