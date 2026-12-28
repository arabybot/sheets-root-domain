/**
 * Root domain functions for Google Sheets, by ArabyBot: https://arabybot.com/tools/domain-from-email
 *
 *   =ROOTDOMAIN(A2:A)      sara@mail.example.co.uk          -> example.co.uk
 *   =COMPANYDOMAIN(A2:A)   the same, empty for gmail.com, yahoo.com and other open mailboxes
 *   =PUBLICSUFFIX(A2:A)    co.uk
 *
 * Where a domain begins is not a matter of counting dots. These functions read the Public Suffix List, https://publicsuffix.org ,
 * and keep a copy inside the spreadsheet for a week. Your cells are not sent anywhere.
 */

/**
 * The root domain of an email address, a link or a host name.
 * @param {A2:A} value One cell or a range.
 * @return The domain as it was registered, such as example.co.uk.
 * @customfunction
 */
function ROOTDOMAIN(value) {
  return Each_(value, part => part.root);
}

/**
 * The root domain, but empty for open mailboxes such as gmail.com, yahoo.com and outlook.com.
 * @param {A2:A} value One cell or a range.
 * @return The domain of the company behind the address.
 * @customfunction
 */
function COMPANYDOMAIN(value) {
  return Each_(value, part => IsOpenMailbox(part.root) ? '' : part.root);
}

/**
 * The ending under which domains are registered, such as com, co.uk or com.eg.
 * @param {A2:A} value One cell or a range.
 * @return The public suffix.
 * @customfunction
 */
function PUBLICSUFFIX(value) {
  return Each_(value, part => part.suffix);
}

function Each_(value, take) {
  const rules = Rules_(), one = cell => { const host = HostOf(cell); return host ? take(Split(host, rules)) : ''; };
  return Array.isArray(value) ? value.map(row => row.map(one)) : one(value);
}

const LIST_ = 'https://publicsuffix.org/list/public_suffix_list.dat', WEEK_ = 7 * 24 * 3600 * 1000, PIECE_ = 8000;

/** The rules, from the copy in the spreadsheet or, once a week, from publicsuffix.org. */
function Rules_() {
  const store = PropertiesService.getDocumentProperties();
  let saved = store.getProperties();
  if (Fresh_(saved)) return Unpack_(saved);
  const lock = LockService.getDocumentLock();
  lock.waitLock(20000);
  try {
    saved = store.getProperties();                        // another cell may have fetched it while this one waited
    if (Fresh_(saved)) return Unpack_(saved);
    const answer = UrlFetchApp.fetch(LIST_, { muteHttpExceptions: true }), text = answer.getResponseCode() === 200 ? answer.getContentText('UTF-8') : '';
    if (text.indexOf('===END PRIVATE DOMAINS===') < 0) {  // no complete list: the old copy is better than none
      if (saved.psl_pieces) return Unpack_(saved);
      throw new Error('publicsuffix.org did not answer. Try again in a few minutes.');
    }
    const short = Shorten(text), packed = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(short, 'text/plain', 'list')).getBytes());
    const pieces = { psl_time: String(Date.now()), psl_pieces: String(Math.ceil(packed.length / PIECE_)) };
    for (let i = 0; i * PIECE_ < packed.length; i++) pieces['psl_' + i] = packed.slice(i * PIECE_, (i + 1) * PIECE_);
    store.setProperties(pieces);
    return ReadList(short);
  } finally {
    lock.releaseLock();
  }
}

function Fresh_(saved) {
  return saved.psl_pieces && Date.now() - Number(saved.psl_time) < WEEK_;
}

function Unpack_(saved) {
  let packed = '';
  for (let i = 0; i < Number(saved.psl_pieces); i++) packed += saved['psl_' + i];
  return ReadList(Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(packed), 'application/x-gzip', 'list.gz')).getDataAsString('UTF-8'));
}

/**
 * Finds the root domain of an email address, a link or a host name with the Public Suffix List.
 * One file for Google Apps Script, Node.js and browsers: no URL class, no library.
 */

/** The list as published, or shortened by Shorten(): a map from each rule to "icann" or "private". */
function ReadList(text) {
  const rules = new Map();
  let part = 'icann';
  for (let line of text.split('\n')) {
    if (line.indexOf('===BEGIN PRIVATE DOMAINS===') >= 0) part = 'private';
    line = line.trim().split(/\s/)[0];
    if (line && line.slice(0, 2) !== '//') rules.set(line, part);
  }
  return rules;
}

/** The list without its comments, about a third of the size. The licence and the marker of the second part stay. */
function Shorten(text) {
  const version = (/^\/\/ VERSION: (\S+)/m.exec(text) || ['', 'unknown'])[1];
  const lines = text.split('\n').map(line => line.trim()).filter(line => line && (line.slice(0, 2) !== '//' || line.indexOf('===BEGIN PRIVATE') >= 0));
  return '// Public Suffix List, version ' + version + ', https://publicsuffix.org , licence MPL 2.0 (https://mozilla.org/MPL/2.0/), comments removed\n' + lines.join('\n') + '\n';
}

/** xn--mgbh0fb -> مثال. A label that is not good Punycode comes back as it is. */
function FromPunycode(label) {
  if (label.slice(0, 4) !== 'xn--') return label;
  const code = label.slice(4), cut = code.lastIndexOf('-'), out = cut > 0 ? Array.from(code.slice(0, cut)) : [];
  let n = 128, i = 0, bias = 72;
  for (let at = cut > 0 ? cut + 1 : 0; at < code.length;) {
    const before = i;
    for (let weight = 1, k = 36; ; k += 36) {
      const c = code.charCodeAt(at++), digit = c >= 48 && c < 58 ? c - 22 : c >= 97 && c < 123 ? c - 97 : 36;
      if (digit > 35) return label;
      i += digit * weight;
      const t = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias;
      if (digit < t) break;
      weight *= 36 - t;
    }
    const size = out.length + 1;
    let delta = before === 0 ? Math.floor((i - before) / 700) : (i - before) >> 1;
    delta += Math.floor(delta / size);
    let k = 0;
    for (; delta > 455; k += 36) delta = Math.floor(delta / 35);
    bias = k + Math.floor(36 * delta / (delta + 38));
    n += Math.floor(i / size);
    i %= size;
    if (n > 0x10ffff) return label;
    out.splice(i++, 0, String.fromCodePoint(n));
  }
  return out.join('');
}

/** The host name in what people keep in a list: "Sara <sara@mail.example.com>", "https://example.com/a?b", "example.com:8080". */
function HostOf(text) {
  let s = String(text == null ? '' : text).normalize('NFC').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').trim().toLowerCase();
  const bracket = /<([^<>\s]+)>\s*$/.exec(s);
  if (bracket) s = bracket[1];
  s = s.replace(/^mailto:/, '').replace(/^[a-z][a-z0-9+.-]*:\/\//, '').replace(/^\/\//, '');
  s = s.split(/[\/?#\\]/)[0];
  s = s.slice(s.lastIndexOf('@') + 1).replace(/:\d*$/, '').replace(/[\u3002\uff0e\uff61]/g, '.').replace(/\.$/, '');
  if (!s || s.length > 253 || /^[\d.]+$/.test(s) || s.indexOf('.') < 0) return '';
  const good = s.split('.').every(label => label && label.length < 64 && !/^-|-$/.test(label) && /^[\p{L}\p{M}\p{N}_-]+$/u.test(label));
  return good ? s : '';
}

/**
 * { host, suffix, root, listed }: root is '' when the host is itself a suffix, listed is false when no rule names its ending.
 * With registriesOnly, names given out by companies (github.io, blogspot.com) count as ordinary domains.
 */
function Split(host, rules, registriesOnly) {
  const labels = host.split('.'), plain = labels.map(FromPunycode);
  const has = rule => rules.has(rule) && !(registriesOnly && rules.get(rule) === 'private');
  const from = i => plain.slice(i).join('.');
  let start = -1;
  for (let i = 0; i < labels.length && start < 0; i++) if (has('!' + from(i))) start = i + 1;
  for (let i = 0; i < labels.length && start < 0; i++) if (has(from(i)) || (i + 1 < labels.length && has('*.' + from(i + 1)))) start = i;
  const listed = start >= 0;
  if (!listed) start = labels.length - 1;
  return { host, suffix: labels.slice(start).join('.'), root: start > 0 ? labels.slice(start - 1).join('.') : '', listed };
}

/** Mailboxes that anybody can open, by root domain. */
const OPEN_MAILBOXES = new Set(('gmail.com googlemail.com icloud.com me.com mac.com msn.com windowslive.com passport.com aol.com aim.com ymail.com rocketmail.com '
  + 'proton.me protonmail.com protonmail.ch pm.me tuta.io tuta.com tutanota.com mail.com email.com zohomail.com fastmail.com fastmail.fm hey.com hushmail.com duck.com '
  + 'mail.ru bk.ru list.ru inbox.ru internet.ru ya.ru rambler.ru qq.com foxmail.com 163.com 126.com yeah.net sina.com naver.com daum.net hanmail.net '
  + 'web.de t-online.de freenet.de free.fr orange.fr wanadoo.fr laposte.net sfr.fr neuf.fr bbox.fr numericable.fr caramail.com libero.it virgilio.it tiscali.it alice.it '
  + 'comcast.net verizon.net att.net sbcglobal.net cox.net btinternet.com sky.com maktoob.com gawab.com link.net tedata.net.eg menara.ma '
  + 'live.com live.fr live.co.uk live.nl live.be live.de live.it live.dk live.no live.se live.ca live.ie live.at live.cl live.jp live.cn live.in live.hk live.ru live.com.mx live.com.ar live.com.pt live.com.au live.com.my live.com.sg live.co.za')
  .split(' '));

/** True for gmail.com, yahoo.fr, hotmail.co.uk and the like. */
function IsOpenMailbox(root) {
  return OPEN_MAILBOXES.has(root) || /^(yahoo|hotmail|outlook|gmx|yandex)\.[a-z]{2,3}(\.[a-z]{2})?$/.test(root);
}

/** gmial.com -> gmail.com: one letter wrong, missing, too many or two exchanged. '' when nothing is near. */
function MeantMailbox(root) {
  if (OPEN_MAILBOXES.has(root) || root === 'cloud.com') return '';
  return ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com'].find(right => root !== right && OneStep(root, right)) || '';
}

function OneStep(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0;
  while (i < a.length && a[i] === b[i]) i++;
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const x = a.slice(i, a.length - j), y = b.slice(i, b.length - j);
  return x.length < 2 && y.length < 2 || x.length === 2 && y.length === 2 && x[0] === y[1] && x[1] === y[0];
}
