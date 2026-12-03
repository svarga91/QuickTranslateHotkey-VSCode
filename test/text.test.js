const test = require('node:test');
const assert = require('node:assert');
const { langName, isAuto, noLinks } = require('../src/text');

// The pattern VS Code uses to find links in notification messages and input box prompts
// (from workbench.desktop.main.js).
const VSCODE_LINK = /\[([^\]]+)\]\(((?:https?:\/\/|command:|file:)[^\)\s]+)(?: (["'])(.+?)(\3))?\)/gi;
const links = (s) => (s.match(VSCODE_LINK) || []).length;

test('noLinks: VS Code finds no links afterwards', () => {
  const evil = 'Click [here](command:workbench.action.terminal.sendSequence?%7B%7D) or [web](https://example.com)';
  assert.strictEqual(links(evil), 2);
  assert.strictEqual(links(noLinks(evil)), 0);
});

test('noLinks: only adds invisible characters', () => {
  const evil = 'a [b](command:c) d';
  assert.strictEqual(noLinks(evil).replace(/​/g, ''), evil);
  assert.strictEqual(noLinks('plain text'), 'plain text');
  assert.strictEqual(noLinks(42), '42');
});

test('isAuto', () => {
  assert.ok(isAuto('auto'));
  assert.ok(isAuto(' AUTO '));
  assert.ok(!isAuto(''));
  assert.ok(!isAuto(undefined));
  assert.ok(!isAuto('en'));
});

test('langName', () => {
  assert.strictEqual(langName('sk'), 'Slovak');
  assert.strictEqual(langName('EN'), 'English');
  assert.strictEqual(langName('xx'), 'xx');
  assert.strictEqual(langName(5), '5'); // a wrong setting type must not crash
  assert.strictEqual(langName('constructor'), 'constructor'); // no built-in object names
  assert.strictEqual(langName('__proto__'), '__proto__');
});
