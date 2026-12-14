/**
 * אישורי הגעה · מסיבת אירוסין
 * ---------------------------------------------------------------
 * מדביקים את הקובץ הזה ב-Extensions → Apps Script של הגיליון,
 * ואז Deploy → New deployment → Web app.
 *
 * לשוניות בגיליון:
 *   מוזמנים     · A שם · B טלפון · C מקומות · D סטטוס · E אושרו · F תאריך
 *   אישורי הגעה · A תאריך · B שם · C טלפון · D מגיע · E אורחים · F תזונה · G הערות · H מקור
 */

const RSVP_SHEET  = 'אישורי הגעה';
const GUEST_SHEET = 'מוזמנים';

// true  = רק מי שנמצא ברשימת המוזמנים יכול לאשר
// false = כולם יכולים לאשר; הרשימה משמשת רק לזיהוי ולמעקב
const STRICT_GUEST_LIST = true;

// רוצה מייל על כל אישור? שימו כאן כתובת (ריק = בלי מיילים)
// אל תמלאו את זה בקובץ שבריפו הציבורי — למלא בעורך של Apps Script
const NOTIFY_EMAIL = '';

/* ============================================================
   GET · חיפוש מוזמן לפי טלפון (JSONP, כדי לעקוף CORS)
   ============================================================ */
function doGet(e) {
  const p = (e && e.parameter) || {};

  if (p.action !== 'lookup') {
    return reply(p.callback, { ok: true, message: 'RSVP endpoint is live' });
  }

  const phone = normalizePhone(p.phone);
  if (phone.length < 9) return reply(p.callback, { found: false });

  const guest = findGuest(phone);
  const prev  = findRsvp(phone);

  return reply(p.callback, {
    found: !!guest,
    strict: STRICT_GUEST_LIST,
    name:  guest ? guest.name  : '',
    seats: guest ? guest.seats : 0,
    rsvp:  prev || null
  });
}

/* ============================================================
   POST · שמירת אישור
   ============================================================ */
function doPost(e) {
  try {
    const d = (e && e.parameter) || {};

    // מלכודת ספאם: בוט ימלא את השדה הזה, אדם לעולם לא יראה אותו
    if (d.website) return reply(null, { result: 'spam' });

    const name  = String(d.name || '').trim();
    const phone = normalizePhone(d.phone);
    if (!name || phone.length < 9) return reply(null, { result: 'missing fields' });

    // אכיפה בצד השרת — לא מספיק לחסום רק בדף
    const guest = findGuest(phone);
    if (STRICT_GUEST_LIST && !guest) {
      return reply(null, { result: 'not invited' });
    }

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RSVP_SHEET);
    const attending = String(d.attending || '').trim();
    const guests    = attending === 'כן' ? Number(d.guests || 1) : 0;
    const row = [
      new Date(), name, String(d.phone || '').trim(), attending, guests,
      String(d.diet || '').trim(), String(d.notes || '').trim(),
      String(d.source || '').trim()
    ];

    // אותו טלפון = עדכון השורה הקיימת, לא שורה חדשה
    const existing = findRsvp(phone);
    if (existing) {
      sheet.getRange(existing.row, 1, 1, row.length).setValues([row]);
    } else {
      sheet.appendRow(row);
    }

    markGuest(phone, attending, guests);
    notify(row, !!existing);

    return reply(null, { result: 'saved', updated: !!existing });

  } catch (err) {
    console.error(err);
    return reply(null, { result: 'error', detail: String(err) });
  }
}

/* ============================================================
   עזר
   ============================================================ */

/** 054-123-4567 / +972541234567 / 0541234567 → 0541234567 */
function normalizePhone(v) {
  let d = String(v == null ? '' : v).replace(/\D/g, '');
  if (d.indexOf('972') === 0) d = '0' + d.slice(3);
  return d;
}

function findGuest(phone) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(GUEST_SHEET);
  if (!sheet) return null;
  const last = sheet.getLastRow();
  if (last < 2) return null;

  const values = sheet.getRange(2, 1, last - 1, 3).getValues();
  for (let i = 0; i < values.length; i++) {
    if (normalizePhone(values[i][1]) === phone) {
      return { row: i + 2, name: String(values[i][0]).trim(), seats: Number(values[i][2]) || 0 };
    }
  }
  return null;
}

function findRsvp(phone) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RSVP_SHEET);
  const last = sheet.getLastRow();
  if (last < 2) return null;

  const values = sheet.getRange(2, 1, last - 1, 7).getValues();
  for (let i = 0; i < values.length; i++) {
    if (normalizePhone(values[i][2]) === phone) {
      return {
        row: i + 2,
        name: String(values[i][1]),
        attending: String(values[i][3]),
        guests: Number(values[i][4]) || 0,
        diet: String(values[i][5]),
        notes: String(values[i][6])
      };
    }
  }
  return null;
}

/** מסמן ברשימת המוזמנים מי כבר ענה — זו רשימת המעקב שלכם */
function markGuest(phone, attending, guests) {
  const guest = findGuest(phone);
  if (!guest) return;
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(GUEST_SHEET);
  sheet.getRange(guest.row, 4, 1, 3).setValues([[
    attending === 'כן' ? 'אישר/ה' : 'לא מגיע/ה',
    attending === 'כן' ? guests : 0,
    new Date()
  ]]);
}

function notify(row, isUpdate) {
  if (!NOTIFY_EMAIL) return;
  const verb = isUpdate ? 'עדכן/ה' : 'אישר/ה';
  MailApp.sendEmail(NOTIFY_EMAIL, 'אישור הגעה: ' + row[1],
    row[1] + ' ' + verb + ' הגעה\n\n' +
    'מגיע/ה: ' + row[3] + '\n' +
    'מספר אורחים: ' + row[4] + '\n' +
    'תזונה: ' + (row[5] || '—') + '\n' +
    'טלפון: ' + row[2] + '\n' +
    'הערות: ' + (row[6] || '—'));
}

/** JSONP כשיש callback תקין, אחרת JSON רגיל */
function reply(callback, obj) {
  const json = JSON.stringify(obj);
  if (callback && /^[A-Za-z0-9_]{1,40}$/.test(callback)) {
    return ContentService.createTextOutput(callback + '(' + json + ')')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}
