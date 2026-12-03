// Tests of the VS Code side with a fake `vscode` module and a fake fetch.
const test = require('node:test');
const assert = require('node:assert');
const { state, reset, activateExtension } = require('./helpers/fakeVscode');

const SECRET = 'quickTranslateHotkey.googleApiKey';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let fetchCalls;
test.beforeEach(() => {
  reset();
  fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls++;
    return { ok: true, status: 200, json: async () => ({ data: { translations: [{ translatedText: state.googleSays || 'Ahoj' }] } }) };
  };
});
const has = (re) => state.log.some((l) => re.test(l));

// --- API key -------------------------------------------------------------------------------------

test('no key: warning with a Set API Key button, nothing sent', async () => {
  state.selection = 'Hello';
  const cmds = await activateExtension();
  await cmds['quickTranslateHotkey.show']({ source: 'editor' });
  assert.ok(has(/^warning: Quick Translate Hotkey needs a Google Cloud Translation API key.*\[Set API Key\]/));
  assert.strictEqual(fetchCalls, 0);
});



// --- Translating ---------------------------------------------------------------------------------

test('editor selection is translated and shown with a Copy button', async () => {
  state.secrets.set(SECRET, 'K');
  state.selection = 'Hello';
  const cmds = await activateExtension();
  await cmds['quickTranslateHotkey.show']({ source: 'editor' });
  assert.ok(has(/^info: Ahoj \[Copy\]$/));
});

test('typed text is translated, copied and pasted', async () => {
  state.secrets.set(SECRET, 'K');
  state.inputBoxReturns = 'Ahoj';
  state.googleSays = 'Hello';
  const cmds = await activateExtension();
  await cmds['quickTranslateHotkey.show']({ source: 'input' });
  assert.strictEqual(state.clipboard, 'Hello');
  assert.ok(has(/^command: editor\.action\.clipboardPasteAction$/));
  assert.ok(has(/^info: \(pasted\) Hello$/));
});

test('text over 5,000 characters is refused before anything is sent', async () => {
  state.secrets.set(SECRET, 'K');
  state.selection = 'a'.repeat(5001);
  const cmds = await activateExtension();
  await cmds['quickTranslateHotkey.show']({ source: 'editor' });
  assert.ok(has(/^warning: Quick Translate Hotkey: the text is too long \(5,001 characters\)/));
  assert.strictEqual(fetchCalls, 0);
});

// --- Security: no clickable command links --------------------------------------------------------

test('a command link in a translation is not clickable; Copy gives the original', async () => {
  state.secrets.set(SECRET, 'K');
  state.selection = 'x';
  state.googleSays = 'Click [here](command:evil)';
  state.clickButton = 'Copy';
  const cmds = await activateExtension();
  await cmds['quickTranslateHotkey.show']({ source: 'editor' });
  await wait(10);
  assert.ok(has(/^info: Click \[here\]​\(command:evil\)/));
  assert.strictEqual(state.clipboard, 'Click [here](command:evil)');
});

test('a command link in project settings is not clickable in the input box', async () => {
  state.config.to = '[Continue](command:evil)';
  const cmds = await activateExtension();
  await cmds['quickTranslateHotkey.show']({ source: 'input' });
  const box = state.log.find((l) => l.startsWith('inputbox:'));
  assert.ok(box.includes('[Continue]​(command:evil)'));
  assert.ok(!box.includes('[Continue](command:evil)'));
});

test('a provider name like "constructor" is rejected', async () => {
  state.secrets.set(SECRET, 'K');
  state.selection = 'Hello';
  state.config.provider = 'constructor';
  const cmds = await activateExtension();
  await cmds['quickTranslateHotkey.show']({ source: 'editor' });
  assert.ok(has(/^error: Quick Translate Hotkey: unknown provider "constructor"/));
  assert.strictEqual(fetchCalls, 0);
});

// --- Panels (Claude chat and other webviews) -----------------------------------------------------

test('panel with a selection: the copied text is translated', async () => {
  state.secrets.set(SECRET, 'K');
  state.clipboard = 'old';
  state.copyGives = 'Hello';
  const cmds = await activateExtension();
  await cmds['quickTranslateHotkey.show']({ source: 'panel' });
  assert.ok(has(/^info: Ahoj \[Copy\]$/));
});

test('panel without a selection: clipboard text is restored, input box opens', async () => {
  state.clipboard = 'my text';
  const cmds = await activateExtension();
  await cmds['quickTranslateHotkey.show']({ source: 'panel' });
  assert.strictEqual(state.clipboard, 'my text');
  assert.ok(has(/^inputbox:/));
});

test('panel without a selection, clipboard has no text (image): clipboard is not touched', async () => {
  state.clipboard = '';
  const cmds = await activateExtension();
  await cmds['quickTranslateHotkey.show']({ source: 'panel' });
  assert.ok(!has(/^clipboard <-/));
});

test('paste happens only after the translation was copied', async () => {
  state.secrets.set(SECRET, 'K');
  state.clipboard = 'old clipboard';
  await activateExtension();
  const { translateAndDisplay } = require('../src/translate');
  await translateAndDisplay('Hello', { paste: true }); // no copyResult
  assert.ok(!has(/clipboardPasteAction/));
  assert.ok(has(/^info: Ahoj \[Copy\]$/));
  assert.strictEqual(state.clipboard, 'old clipboard');
});

test('Alt+Q pressed twice in a row in a panel: second press ignored, clipboard kept', async () => {
  state.secrets.set(SECRET, 'K');
  state.clipboard = 'foo';
  const cmds = await activateExtension();
  await Promise.all([
    cmds['quickTranslateHotkey.show']({ source: 'panel' }),
    cmds['quickTranslateHotkey.show']({ source: 'panel' }),
  ]);
  assert.strictEqual(fetchCalls, 0); // no marker was translated
  assert.strictEqual(state.log.filter((l) => l.startsWith('inputbox:')).length, 1);
  assert.strictEqual(state.clipboard, 'foo');
});
