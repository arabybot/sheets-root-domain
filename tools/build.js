// dist/root-domain.gs: one file to paste into Extensions > Apps Script. dist/root-domain.js: the same parts for a web page, as window.RootDomain.
const fs = require('fs'), path = require('path');
const at = f => path.join(__dirname, '..', f), take = f => fs.readFileSync(at(f), 'utf8').replace(/\nif \(typeof module[^\n]*\n/, '\n').trim();
const { version } = JSON.parse(fs.readFileSync(at('package.json'), 'utf8'));
fs.mkdirSync(at('dist'), { recursive: true });
fs.writeFileSync(at('dist/root-domain.gs'), ['src/Code.js', 'src/Suffixes.js', 'src/Mailboxes.js'].map(take).join('\n\n') + '\n');
fs.writeFileSync(at('dist/root-domain.js'), '/* ArabyBot sheets-root-domain ' + version + ', MIT: https://arabybot.com/tools/domain-from-email?lang=en */\n(function () {\n\'use strict\';\n'
  + ['src/Suffixes.js', 'src/Mailboxes.js'].map(take).join('\n\n') + '\n\nwindow.RootDomain = { ReadList, Shorten, FromPunycode, HostOf, Split, IsOpenMailbox, MeantMailbox };\n})();\n');
