# Root domains in Google Sheets

Three functions for a column of email addresses or links:

| Function | `sara@mail.example.co.uk` | `mona@gmail.com` |
| --- | --- | --- |
| `=ROOTDOMAIN(A2:A)` | `example.co.uk` | `gmail.com` |
| `=COMPANYDOMAIN(A2:A)` | `example.co.uk` | *(empty)* |
| `=PUBLICSUFFIX(A2:A)` | `co.uk` | `com` |

Taking the last two parts of a host name works for `example.com` and gives `co.uk` for a British company. Only the
[Public Suffix List](https://publicsuffix.org) says where a registered name begins, so these functions read it.

![A sheet with addresses in column A and the three functions next to it](https://arabybot.com/assets/img/tools/root-domain-sheet.png)

## Use it

**Copy the ready sheet:** [open this link](https://docs.google.com/spreadsheets/d/1GzotRIGBSYKcTKpgHW_r8718jdXjxPu0EIMYPMxk22k/copy)
and Google makes a copy in your own Drive, with the functions inside.

**Or add them to a sheet you have:** open *Extensions > Apps Script*, paste [`dist/root-domain.gs`](dist/root-domain.gs) and save.

Google asks for no permission: the functions use only what every custom function may use. No sheet at hand? The
[online version](https://arabybot.com/tools/domain-from-email?lang=en) does the same in the browser.

## How it works

- The first cell that needs the list downloads it from publicsuffix.org. The other cells wait for that one download.
- The list is kept inside the spreadsheet (document properties, about 60 KB, compressed) and renewed after a week. When
  publicsuffix.org doesn't answer, the old copy stays in use.
- Your cells are not sent anywhere. The one request asks for the list.
- It reads `Sara <sara@mail.example.com>`, `mailto:` addresses, links, host names with a port, Arabic and other
  non-Latin domains, and Punycode (`xn--…`). A cell without a domain gives an empty result.
- The private part of the list counts: `shop.github.io` is its own domain, not `github.io`.
- `COMPANYDOMAIN` leaves out mailboxes that anybody can open: Gmail, Yahoo, Outlook, iCloud and about a hundred in all,
  listed in [`src/Mailboxes.js`](src/Mailboxes.js). Requests for missing ones are welcome.

Give a formula the whole range (`A2:A`) instead of copying it to every row: the list is then read once, and Google stops any
custom function after 30 seconds.

## Tests

`npm test` needs Node.js and nothing else. It checks the 10,637 rules of the included list, the official test cases of the
Public Suffix List, and the sheet functions with stand-ins for Google's services.

## Licence

MIT. The Public Suffix List itself is published under the Mozilla Public License 2.0 and is not part of this package.

Made by [ArabyBot](https://arabybot.com/?lang=en), a WhatsApp platform for Arabic-speaking businesses.
