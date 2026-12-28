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

if (typeof module !== 'undefined') module.exports = { IsOpenMailbox, MeantMailbox };
