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
