// Text helpers. No VS Code API here, so they can be unit-tested with plain Node.

const LANGUAGE_NAMES = {
  en: 'English', sk: 'Slovak', cs: 'Czech', de: 'German', hu: 'Hungarian', pl: 'Polish',
  uk: 'Ukrainian', fr: 'French', es: 'Spanish', it: 'Italian', ru: 'Russian',
};

/**
 * Readable name of a language code ("sk" -> "Slovak"); unknown codes are returned as they are.
 * hasOwnProperty: a code such as "constructor" (from a project's settings) must not hit a built-in.
 */
const langName = (code) => {
  const key = String(code).toLowerCase();
  return Object.prototype.hasOwnProperty.call(LANGUAGE_NAMES, key) ? LANGUAGE_NAMES[key] : String(code);
};

/** Only the word "auto" means "detect the language". An empty setting means the default (en). */
const isAuto = (code) => String(code || '').trim().toLowerCase() === 'auto';

/**
 * VS Code turns [label](command:...) in notifications and input box prompts into a clickable link
 * that runs a command. Text shown there can come from someone else (a translation, a project's
 * .vscode/settings.json), so put an invisible zero-width space between ] and ( to stop that.
 * Use it for display only: copy and paste must use the original text.
 */
const noLinks = (s) => String(s).replace(/\]\(/g, ']​(');

module.exports = { langName, isAuto, noLinks };
