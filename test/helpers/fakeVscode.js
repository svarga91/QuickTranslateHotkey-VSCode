// A small fake of the `vscode` module, enough for the extension's code paths. Requiring this file
// makes `require('vscode')` return the fake. Tests set `state` and read `state.log`.
const Module = require('module');
const path = require('path');

const SRC = path.join(__dirname, '..', '..', 'src') + path.sep;

const state = {};

function reset() {
  Object.assign(state, {
    log: [], // everything shown or run, as strings
    clipboard: '',
    secrets: new Map(),
    config: { from: 'en', to: 'sk', provider: 'google' },
    selection: '', // active editor selection ('' = none)
    copyGives: null, // text that clipboardCopyAction puts on the clipboard (null = nothing)
    inputBoxReturns: undefined,
    clickButton: undefined, // button the user "clicks" in a notification
    googleSays: undefined, // fake translation returned by the fake fetch in extension.test.js
  });
}
reset();

const log = (s) => state.log.push(s);
const shown = (kind) => (message, ...buttons) => {
  log(`${kind}: ${message}${buttons.length ? ` [${buttons.join('|')}]` : ''}`);
  return Promise.resolve(buttons.includes(state.clickButton) ? state.clickButton : undefined);
};

const vscode = {
  env: {
    clipboard: {
      readText: async () => state.clipboard,
      writeText: async (t) => { state.clipboard = t; log(`clipboard <- ${JSON.stringify(t)}`); },
    },
  },
  commands: {
    registered: {},
    registerCommand(name, fn) { this.registered[name] = fn; return { dispose() {} }; },
    async executeCommand(name) {
      log(`command: ${name}`);
      if (name === 'editor.action.clipboardCopyAction' && state.copyGives !== null) {
        setTimeout(() => { state.clipboard = state.copyGives; }, 60); // webview copy is async
      }
    },
  },
  window: {
    get activeTextEditor() {
      if (!state.selection) return undefined;
      return { selections: [{}], document: { getText: () => state.selection } };
    },
    showInformationMessage: shown('info'),
    showWarningMessage: shown('warning'),
    showErrorMessage: shown('error'),
    showInputBox: async (o) => { log(`inputbox: ${o.title} | ${o.prompt}`); return state.inputBoxReturns; },
    setStatusBarMessage: () => ({ dispose() {} }),
  },
  workspace: {
    getConfiguration: () => ({ get: (k) => state.config[k] }),
  },
};

const fakeSecrets = {
  get: async (k) => state.secrets.get(k),
  store: async (k, v) => { state.secrets.set(k, v); },
  delete: async (k) => { state.secrets.delete(k); },
};

const originalLoad = Module._load;
Module._load = function (request, ...rest) {
  return request === 'vscode' ? vscode : originalLoad.call(this, request, ...rest);
};

/** Loads the extension fresh (new module state) and activates it. */
async function activateExtension() {
  for (const id of Object.keys(require.cache)) if (id.startsWith(SRC)) delete require.cache[id];
  require('../../src/extension').activate({ subscriptions: [], secrets: fakeSecrets });
  return vscode.commands.registered;
}

module.exports = { state, reset, activateExtension };
