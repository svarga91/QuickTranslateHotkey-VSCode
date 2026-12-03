// The Google API key lives in VS Code's secure storage (Windows Credential Manager / macOS Keychain),
// not in settings.json, so it can't be committed with a workspace's .vscode/settings.json or synced
// by Settings Sync. Set it with the "Quick Translate Hotkey: Set Google API Key" command.
const vscode = require('vscode');
const { NeedsSetupError } = require('./ui');

const SECRET_KEY = 'quickTranslateHotkey.googleApiKey';
let secrets; // context.secrets, set by init()

function init(contextSecrets) {
  secrets = contextSecrets;
}

/** The saved key, or a NeedsSetupError whose button opens the Set API Key command. */
async function requireApiKey() {
  const key = ((await secrets.get(SECRET_KEY)) || '').trim();
  if (!key) {
    throw new NeedsSetupError(
      'Quick Translate Hotkey needs a Google Cloud Translation API key (see the README for how to get one).',
      'Set API Key',
      () => vscode.commands.executeCommand('quickTranslateHotkey.setApiKey')
    );
  }
  return key;
}

/** Command "Quick Translate Hotkey: Set Google API Key". Empty input removes a saved key. */
async function setApiKey() {
  const hasKey = !!(await secrets.get(SECRET_KEY));
  const value = await vscode.window.showInputBox({
    title: 'Quick Translate Hotkey: Google API Key',
    prompt: hasKey
      ? 'A key is saved. Paste a new key to replace it, or leave empty and press Enter to remove it.'
      : "Paste your Google Cloud Translation API key. It's kept in VS Code's secure storage.",
    password: true,
    ignoreFocusOut: true,
  });
  if (value === undefined) return; // Escape
  if (!value.trim()) {
    if (hasKey) {
      await secrets.delete(SECRET_KEY);
      vscode.window.showInformationMessage('Quick Translate Hotkey: API key removed.');
    }
    return;
  }
  await secrets.store(SECRET_KEY, value.trim());
  vscode.window.showInformationMessage('Quick Translate Hotkey: API key saved.');
}

module.exports = { init, requireApiKey, setApiKey, SECRET_KEY };
