# Changelog

## 1.0.0

First public release.

- One shortcut, `Alt+Q`: translate the selected text (in the editor, the Claude Code panel or other panels) into your language, or type in your language and get the translation pasted where you were typing.
- Uses the official Google Cloud Translation API with your own API key, kept in VS Code's secure storage.
- Two settings: `quickTranslateHotkey.from` and `quickTranslateHotkey.to`.
- Security: translated text and settings can't create clickable command links; text over 5,000 characters is refused before it is sent.

Versions before 1.0.0 were private test builds.
