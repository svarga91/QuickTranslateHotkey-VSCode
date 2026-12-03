// Notifications. Every untrusted string shown here goes through noLinks() (see text.js).
const vscode = require('vscode');
const { noLinks } = require('./text');

/** Thrown when the user has to set something up first. The warning offers one button that runs `action`. */
class NeedsSetupError extends Error {
  constructor(message, button, action) {
    super(message);
    this.button = button;
    this.action = action;
  }
}

const openSettingsAt = (id) => () => vscode.commands.executeCommand('workbench.action.openSettings', id);

function showNeedsSetup(e) {
  vscode.window.showWarningMessage(e.message, e.button).then((choice) => {
    if (choice) e.action();
  });
}

/**
 * Shows the translation as a plain information notification. VS Code hides it after ~10 s, but not
 * while the mouse is over it or it has focus, and keeps it in the notification history (bell).
 * A progress notification closed on a timer (used until v0.14) closed even while hovered.
 * Not awaited: the notification stays open until VS Code hides it or the user clicks a button.
 */
function showTranslation(prefix, result, { copied = false } = {}) {
  const buttons = copied ? [] : ['Copy'];
  vscode.window.showInformationMessage(prefix + noLinks(result), ...buttons).then((choice) => {
    if (choice === 'Copy') vscode.env.clipboard.writeText(result);
  });
}

function showError(message) {
  vscode.window.showErrorMessage(noLinks(message));
}

module.exports = { NeedsSetupError, openSettingsAt, showNeedsSetup, showTranslation, showError };
