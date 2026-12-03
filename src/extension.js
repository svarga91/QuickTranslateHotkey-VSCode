// Entry point: registers the commands. The logic is in the other files of this folder:
//   translate.js   the Alt+Q command (where the text comes from, translating, pasting)
//   capture.js     reading the editor selection or a panel's selection
//   providers/     translation services (only Google for now)
//   apiKey.js      the API key in secure storage, the Set API Key command
//   ui.js          notifications
//   text.js        text helpers (language names, "auto", blocking command links)
const vscode = require('vscode');
const apiKey = require('./apiKey');
const { show } = require('./translate');

function activate(context) {
  apiKey.init(context.secrets);
  context.subscriptions.push(
    vscode.commands.registerCommand('quickTranslateHotkey.show', (args) => show(args)),
    vscode.commands.registerCommand('quickTranslateHotkey.setApiKey', apiKey.setApiKey)
  );
}

function deactivate() {}

module.exports = { activate, deactivate };
