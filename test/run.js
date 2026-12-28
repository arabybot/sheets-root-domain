// The official cases of the Public Suffix List, then what stands in real contact lists.
const fs = require('fs'), path = require('path'), { ReadList, Shorten, FromPunycode, HostOf, Split } = require('../src/Suffixes.js');
const text = fs.readFileSync(process.argv[2] || path.join(__dirname, 'public_suffix_list.dat'), 'utf8'), rules = ReadList(text), short = ReadList(Shorten(text));
let bad = 0, n = 0;
const is = (name, got, want) => { n++; if (got !== want) { bad++; console.log('WRONG', name, '| got', got, '| want', want); } };
const root = (v, r = rules, only) => { const h = HostOf(v); return h ? Split(h, r, only).root || null : null; };
for (const [, name, want] of fs.readFileSync(path.join(__dirname, 'test_psl.txt'), 'utf8').matchAll(/^checkPublicSuffix\((null|'[^']*'), (null|'[^']*')\);/gm)) {
  const input = name === 'null' ? null : name.slice(1, -1), answer = want === 'null' ? null : want.slice(1, -1);
  is(name, root(input), answer); is(name + ' (short list)', root(input, short), answer);
}
is('rules', short.size, rules.size); is('private', [...short.values()].filter(x => x === 'private').length, [...rules.values()].filter(x => x === 'private').length);
for (const [input, want, only] of [
  ['sara@mail.example.co.uk', 'example.co.uk'], ['Sara Ali <sara@Example.com.eg>', 'example.com.eg'], ['mailto:a@example.com.sa', 'example.com.sa'],
  ['https://www.shop.example.co.uk:8080/cart?id=7#x', 'example.co.uk'], ['http://user:pass@example.org/a@b', 'example.org'], ['//example.net/x', 'example.net'],
  ['example.com.', 'example.com'], ['store.example.com.kw/ar', 'example.com.kw'], ['info@متجر.السعودية', 'متجر.السعودية'], ['https://www.xn--mgbh0fb.xn--mgberp4a5d4ar/', 'xn--mgbh0fb.xn--mgberp4a5d4ar'],
  ['someone.blogspot.com', 'someone.blogspot.com'], ['someone.blogspot.com', 'blogspot.com', true], ['a.b.github.io', 'b.github.io'], ['a.b.github.io', 'github.io', true],
  ['\u200fsara@example.com\u200e', 'example.com'], ['192.168.1.4', null], ['http://8.8.8.8/x', null], ['not an address', null], ['', null], ['sara@', null], ['sara@localhost', null], ['a..b.com', null], ['-a.com', null],
  ['hello@example.con', 'example.con'], ['فاتورة', null], ['01001234567', null], ['1.5', null],
]) is(input + (only ? ' (registries only)' : ''), root(input, rules, only), want);
is('unlisted', Split('example.con', rules).listed, false); is('listed', Split('example.com', rules).listed, true);
// every rule with letters of its own, through Python's Punycode when it is there
const own = [...rules.keys()].filter(r => /[^\x00-\x7f]/.test(r)).flatMap(r => r.replace(/^[!*]\.?/, '').split('.')).filter(l => /[^\x00-\x7f]/.test(l));
const { domainToASCII } = require('url');
for (const label of new Set(own)) is('punycode ' + label, FromPunycode(domainToASCII(label)), label);
for (const junk of ['xn--', 'xn--a', 'xn--99999999', 'xn--ls8h-', 'xn--\u0645']) FromPunycode(junk);
console.log(n + ' checks, ' + bad + ' wrong, ' + rules.size + ' rules');
process.exit(bad ? 1 : 0);
