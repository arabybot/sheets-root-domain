// Runs the whole script against stand-ins for Google's services, the way a sheet would call it.
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib');
const list = fs.readFileSync(path.join(__dirname, 'public_suffix_list.dat'), 'utf8'), code = fs.readFileSync(path.join(__dirname, '../dist/root-domain.gs'), 'utf8');
let fetched = 0, status = 200, props = {}, now = 1e12, writes = 0;
const blob = (data, type, name) => ({ data: Buffer.from(data), getBytes: () => [...Buffer.from(data)], getDataAsString: () => Buffer.from(data).toString('utf8') });
const world = () => vm.createContext({
  console, Date: { now: () => now },
  PropertiesService: { getDocumentProperties: () => ({ getProperties: () => ({ ...props }), setProperties: p => { for (const v of Object.values(p)) if (Buffer.byteLength(v) > 9216) throw new Error('too large'); Object.assign(props, p); writes++; } }) },
  LockService: { getDocumentLock: () => ({ waitLock() {}, releaseLock() {} }) },
  UrlFetchApp: { fetch: () => { fetched++; return { getResponseCode: () => status, getContentText: () => status === 200 ? list : 'busy' }; } },
  Utilities: { newBlob: blob, gzip: b => blob(zlib.gzipSync(b.data)), ungzip: b => blob(zlib.gunzipSync(b.data)), base64Encode: b => Buffer.from(b).toString('base64'), base64Decode: s => [...Buffer.from(s, 'base64')] },
});
const call = src => { const w = world(); vm.runInContext(code, w); return JSON.parse(JSON.stringify(vm.runInContext(src, w))); };
let bad = 0; const is = (n, g, w) => { if (JSON.stringify(g) !== JSON.stringify(w)) { bad++; console.log('WRONG', n, g, w); } };
is('first call', call('ROOTDOMAIN("sara@mail.example.co.uk")'), 'example.co.uk'); is('one download', fetched, 1);
is('range', call('ROOTDOMAIN([["a@x.com"],[""],["https://www.shop.com.eg/a"],["hello"],[12]])'), [['x.com'], [''], ['shop.com.eg'], [''], ['']]);
is('two columns', call('COMPANYDOMAIN([["a@gmail.com","b@yahoo.fr"],["c@example.com.sa","d@mail.example.com"]])'), [['', ''], ['example.com.sa', 'example.com']]);
is('suffix', call('PUBLICSUFFIX("x@a.example.com.eg")'), 'com.eg'); is('still one download', fetched, 1);
now += 8 * 864e5; is('after a week', call('ROOTDOMAIN("a@b.example.org")'), 'example.org'); is('second download', fetched, 2);
now += 8 * 864e5; status = 503; is('list not answering', call('ROOTDOMAIN("a@b.example.org")'), 'example.org');
props = {}; let said = ''; try { call('ROOTDOMAIN("a@b.example.org")'); } catch (e) { said = e.message; } is('no copy at all', said, 'publicsuffix.org did not answer. Try again in a few minutes.');
const m = require('../src/Mailboxes.js');
for (const [a, w] of [['gmial.com', 'gmail.com'], ['gmail.con', 'gmail.com'], ['gmai.com', 'gmail.com'], ['hotmial.com', 'hotmail.com'], ['yaho.com', 'yahoo.com'], ['gmaill.com', 'gmail.com'], ['mail.com', ''], ['cloud.com', ''], ['gmail.com', ''], ['example.com', ''], ['outlok.com', 'outlook.com'], ['yahoo.fr', ''], ['ymail.com', ''], ['icloud.com', '']]) is('meant ' + a, m.MeantMailbox(a), w);
for (const [a, w] of [['yahoo.fr', true], ['hotmail.co.uk', true], ['live.com', true], ['live.example.com', false], ['yahoo.example', false], ['example.com', false]]) is('open ' + a, m.IsOpenMailbox(a), w);
console.log('sheets: ' + (bad ? bad + ' wrong' : 'all good') + ', properties ' + Object.values(props).join('').length); process.exit(bad ? 1 : 0);
