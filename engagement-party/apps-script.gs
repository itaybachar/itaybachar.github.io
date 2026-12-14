/**
 * אישורי הגעה · מסיבת אירוסין
 * ---------------------------------------------------------------
 * מדביקים ב-Extensions → Apps Script של הגיליון,
 * ואז Deploy → New deployment → Web app ("Anyone").
 *
 * המודל: שורה לכל אורח, לא לכל טופס.
 * מי שמאשר עבור 3 אנשים יוצר 3 שורות עם אותו "קוד אישור",
 * כל אחת עם ההגבלות התזונתיות שלה. ככה הספירה לקייטרינג היא פשוט
 * ספירת שורות, בלי לפענח טקסט.
 *
 *   אישורי הגעה · A תאריך · B קוד · C שם המאשר · D שם האורח
 *                 E מגיע · F תזונה · G אלרגיה · H הערות
 *   מוזמנים     · A מזהה · B שם · C קבוצה · D סטטוס · E תזונה · F תאריך
 *
 * רשימת המוזמנים היא השלמה אוטומטית ורשימת מעקב בלבד — היא לא חוסמת
 * אף אחד. מי שלא ברשימה פשוט מקליד את שמו ומאשר.
 */

const RSVP_SHEET  = 'אישורי הגעה';
const GUEST_SHEET = 'מוזמנים';

// רוצה מייל על כל אישור? למלא בעורך של Apps Script (לא בקובץ שבריפו הציבורי)
const NOTIFY_EMAIL = '';

/* ============================================================
   GET · רשימת שמות להשלמה, וחיפוש אישור קודם לפי שם
   ============================================================ */
function doGet(e) {
  const p = (e && e.parameter) || {};

  if (p.action === 'guests') {
    // רשימת המוזמנים + כל מי שכבר שלח אישור, כדי שחוזרים יבחרו בדיוק
    // את האיות שבו השתמשו — אחרת "איתי בכר" ו"איתי ב." הם שתי רשומות
    const listed = readGuests().map(g => ({ name: g.name, group: g.group, source: 'list' }));
    const seen = {};
    listed.forEach(g => { seen[normalizeName(g.name)] = true; });

    const extra = [];
    readSubmitterNames().forEach(n => {
      const k = normalizeName(n);
      if (!k || seen[k]) return;
      seen[k] = true;
      extra.push({ name: n, group: '', source: 'rsvp' });
    });

    return reply(p.callback, { guests: listed.concat(extra) });
  }

  if (p.action === 'lookup') {
    const prev = findSubmission(normalizeName(p.name));
    return reply(p.callback, prev ? { found: true, rsvp: prev } : { found: false });
  }

  return reply(p.callback, { ok: true, message: 'RSVP endpoint is live' });
}

/* ============================================================
   POST · שמירת אישור (שורה לכל אורח)
   ============================================================ */
function doPost(e) {
  try {
    const d = (e && e.parameter) || {};
    if (d.website) return reply(null, { result: 'spam' });   // מלכודת ספאם

    const name = String(d.name || '').trim().replace(/\s+/g, ' ');
    const attending = String(d.attending || '').trim();
    if (!name) return reply(null, { result: 'missing name' });
    if (attending !== 'כן' && attending !== 'לא') return reply(null, { result: 'missing fields' });

    let party = [];
    try { party = JSON.parse(d.party || '[]'); } catch (err) { party = []; }
    if (attending !== 'כן') party = [];

    const notes = String(d.notes || '').trim();
    const key   = normalizeName(name);
    const now   = new Date();

    // אותו שם ששולח שוב = מחיקת השורות הקודמות שלו וכתיבה מחדש
    const code = removeSubmission(key) || ('r' + now.getTime().toString(36));

    const rows = [];
    if (attending === 'כן') {
      const list = party.length ? party : [{ name: name, diet: '', allergy: '' }];
      list.forEach((g, i) => {
        rows.push([now, code, name,
          String(g.name || '').trim() || (i === 0 ? name : 'אורח/ת ' + (i + 1)),
          'כן', String(g.diet || '').trim(), String(g.allergy || '').trim(),
          i === 0 ? notes : '']);
      });
    } else {
      rows.push([now, code, name, name, 'לא', '', '', notes]);
    }

    SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RSVP_SHEET)
      .getRange(getSheet(RSVP_SHEET).getLastRow() + 1, 1, rows.length, 8)
      .setValues(rows);

    markGuest(key, attending, rows.length);
    notify(name, attending, rows, notes);

    return reply(null, { result: 'saved', code: code, guests: rows.length });

  } catch (err) {
    console.error(err);
    return reply(null, { result: 'error', detail: String(err) });
  }
}

/* ============================================================
   עזר
   ============================================================ */
function getSheet(n) { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(n); }

/** משווים שמות בלי רווחים כפולים, בלי גרשיים ובלי הבדלי אותיות */
function normalizeName(v) {
  return String(v == null ? '' : v).trim().replace(/\s+/g, ' ')
    .replace(/["'`׳״]/g, '').toLowerCase();
}

function readGuests() {
  const sheet = getSheet(GUEST_SHEET);
  const last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2, 1, last - 1, 4).getValues()
    .map((r, i) => ({ row: i + 2, id: String(r[0]).trim(), name: String(r[1]).trim(),
                      group: String(r[2]).trim() }))
    .filter(g => g.name);
}

/** מחזיר את האישור הקודם של אותו שם, כדי למלא מראש את הטופס */
/** שמות המאשרים בלבד (עמודה C) — לא שמות האורחים הנוספים.
 *  אורח שנרשם ע"י מישהו אחר כבר נספר, ואם יבחר את שמו ויאשר שוב
 *  ייווצר כפל. לכן הוא לא מופיע בהצעות. */
function readSubmitterNames() {
  const sheet = getSheet(RSVP_SHEET);
  const last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2, 3, last - 1, 1).getValues()
    .map(r => String(r[0]).trim())
    .filter(Boolean);
}

function findSubmission(key) {
  if (!key) return null;
  const sheet = getSheet(RSVP_SHEET);
  const last = sheet.getLastRow();
  if (last < 2) return null;

  const values = sheet.getRange(2, 1, last - 1, 8).getValues();
  const mine = values.filter(r => normalizeName(r[2]) === key);
  if (!mine.length) return null;

  return {
    name: String(mine[0][2]),
    attending: String(mine[0][4]),
    notes: String(mine[0][7] || ''),
    party: mine.map(r => ({ name: String(r[3]), diet: String(r[5]), allergy: String(r[6]) }))
  };
}

/** מוחק את השורות של אותו שם ומחזיר את הקוד שלהן, אם היו */
function removeSubmission(key) {
  const sheet = getSheet(RSVP_SHEET);
  const last = sheet.getLastRow();
  if (last < 2) return null;

  const values = sheet.getRange(2, 1, last - 1, 3).getValues();
  let code = null;
  for (let i = values.length - 1; i >= 0; i--) {
    if (normalizeName(values[i][2]) === key) {
      code = String(values[i][1]);
      sheet.deleteRow(i + 2);
    }
  }
  return code;
}

/** אם השם מופיע ברשימת המוזמנים — מסמנים אותו כמי שענה */
function markGuest(key, attending, count) {
  const guests = readGuests();
  for (let i = 0; i < guests.length; i++) {
    if (normalizeName(guests[i].name) === key) {
      getSheet(GUEST_SHEET).getRange(guests[i].row, 4, 1, 3).setValues([[
        attending === 'כן' ? 'אישר/ה' : 'לא מגיע/ה',
        attending === 'כן' ? count + ' אורחים' : '',
        new Date()
      ]]);
      return;
    }
  }
}

function notify(name, attending, rows, notes) {
  if (!NOTIFY_EMAIL) return;
  const lines = rows.map(r => '· ' + r[3] + (r[5] ? ' — ' + r[5] : '') + (r[6] ? ' (' + r[6] + ')' : ''));
  MailApp.sendEmail(NOTIFY_EMAIL, 'אישור הגעה: ' + name,
    name + (attending === 'כן' ? ' אישר/ה הגעה' : ' לא מגיע/ה') + '\n\n' +
    lines.join('\n') + (notes ? '\n\nהערות: ' + notes : ''));
}

function reply(callback, obj) {
  const json = JSON.stringify(obj);
  if (callback && /^[A-Za-z0-9_]{1,40}$/.test(callback)) {
    return ContentService.createTextOutput(callback + '(' + json + ')')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}
