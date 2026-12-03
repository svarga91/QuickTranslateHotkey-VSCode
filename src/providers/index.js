// One function per value of the `quickTranslateHotkey.provider` setting:
//   (text, from, to, { apiKey }) => Promise<string>     `from` may be 'auto' (detect the language)
// To add a provider: add a file in this folder, add it to PROVIDERS, add its name to the enum in
// package.json, and add any settings it needs there too.
const { translateGoogle } = require('./google');

const PROVIDERS = {
  google: translateGoogle,
};

/** The provider function for a setting value, or null. */
function getProvider(name) {
  // hasOwnProperty: a value such as "constructor" (from a project's settings) must not pick a
  // built-in function.
  return Object.prototype.hasOwnProperty.call(PROVIDERS, name) ? PROVIDERS[name] : null;
}

module.exports = { getProvider };
