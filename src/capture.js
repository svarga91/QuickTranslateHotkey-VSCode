// Getting the text to translate: the editor selection, or the selection in a panel (webview).
const vscode = require('vscode');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The selected text of the active editor (several selections joined by newlines), or ''. */
function editorSelection() {
  const ed = vscode.window.activeTextEditor;
  if (!ed) return '';
  return ed.selections.map((s) => ed.document.getText(s)).filter(Boolean).join('\n');
}

/**
 * Focus is outside a text editor (e.g. the Claude panel, a webview). Ask VS Code to copy the
 * selection, and detect whether anything was copied by putting a marker on the clipboard first.
 * Returns the copied text, or '' if nothing was selected (the clipboard is then restored).
 * VS Code can only read and write clipboard text. If the clipboard holds no text (e.g. an image or
 * copied files), no marker is written, so a failed copy leaves that content untouched: any text
 * that appears is the selection.
 * Returns null if another copy is still running (Alt+Q pressed twice in a row): the second press
 * is ignored, so the two can't mix up their markers and the user's clipboard.
 */
const MARKER_PREFIX = '__quick-translate-hotkey-';
let capturing = false;

async function copyFromFocusedPanel() {
  if (capturing) return null;
  capturing = true;
  try {
    const previous = await vscode.env.clipboard.readText();
    const marker = previous ? `${MARKER_PREFIX}${Date.now()}__` : '';
    if (marker) await vscode.env.clipboard.writeText(marker);
    await vscode.commands.executeCommand('editor.action.clipboardCopyAction');

    // Webview copy is asynchronous; poll briefly for the clipboard to change. A leftover marker is
    // never taken as a selection.
    for (let i = 0; i < 10; i++) {
      await sleep(50);
      const now = await vscode.env.clipboard.readText();
      if (now !== marker && !now.startsWith(MARKER_PREFIX)) return now;
    }
    if (marker) await vscode.env.clipboard.writeText(previous);
    return '';
  } finally {
    capturing = false;
  }
}

module.exports = { editorSelection, copyFromFocusedPanel, sleep };
