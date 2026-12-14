/**
 * אישורי הגעה · מסיבת אירוסין
 * ---------------------------------------------------------------
 * מדביקים את הקובץ הזה ב-Extensions → Apps Script של הגיליון,
 * ואז Deploy → New deployment → Web app.
 *
 * לשוניות בגיליון:
 *   מוזמנים     · A מזהה · B שם · C קבוצה · D סטטוס · E תזונה · F תאריך
 *   אישורי הגעה · A תאריך · B מזהה · C שם · D מגיע · E תזונה · F הערות · G מקור
 *
 * הזיהוי הוא לפי עמודת המזהה (g01, g02...), לא לפי השם ולא לפי מספר השורה.
 * אפשר למיין את הלשונית, לשנות שמות ולהוסיף מוזמנים בלי לשבור אישורים קיימים.
 */

const RSVP_SHEET  = 'אישורי הגעה';
const GUEST_SHEET = 'מוזמנים';

// רוצה מייל על כל אישור? שימו כאן כתובת (ריק = בלי מיילים)
// אל תמלאו את זה בקובץ שבריפו הציבורי — למלא בעורך של Apps Script
const NOTIFY_EMAIL = '';

/* ============================================================
   GET · הרשימה לבחירה, ופרטי מוזמן יחיד  (JSONP)
   ============================================================ */
function doGet(e) {
  const p = (e && e.parameter) || {};

  if (p.action === 'guests') {
    // לרשימה הפתוחה מחזירים רק מה שצריך כדי לצייר את התפריט
    return reply(p.callback, {
      guests: readGuests().map(g => ({
        id: g.id, name: g.name, group: g.group, replied: g.status !== '' && g.status !== 'טרם אישר/ה'
      }))
    });
  }

  if (p.action === 'lookup') {
    const guest = findGuest(String(p.id || ''));
    if (!guest) return reply(p.callback, { found: false });
    const prev = findRsvp(guest.id);
    return reply(p.callback, {
      found: true, name: guest.name, group: guest.group,
      rsvp: prev ? { attending: prev.attending, diet: prev.diet, notes: prev.notes } : null
    });
  }

  return reply(p.callback, { ok: true, message: 'RSVP endpoint is live' });
}

/* ============================================================
   POST · שמירת אישור
   ============================================================ */
function doPost(e) {
  try {
    const d = (e && e.parameter) || {};

    // מלכודת ספאם: בוט ימלא את השדה הזה, אדם לעולם לא יראה אותו
    if (d.website) return reply(null, { result: 'spam' });

    // המזהה הוא השער: מי שאינו ברשימה לא יכול לאשר
    const guest = findGuest(String(d.id || ''));
    if (!guest) return reply(null, { result: 'not invited' });

    const attending = String(d.attending || '').trim();
    if (attending !== 'כן' && attending !== 'לא') {
      return reply(null, { result: 'missing fields' });
    }

    const diet  = attending === 'כן' ? String(d.diet || '').trim() : '';
    const notes = String(d.notes || '').trim();

    // השם נלקח מהגיליון ולא מהדפדפן, כדי שאי אפשר יהיה לשלוח שם אחר
    const row = [new Date(), guest.id, guest.name, attending, diet, notes,
                 String(d.source || '').trim()];

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RSVP_SHEET);
    const existing = findRsvp(guest.id);
    if (existing) {
      sheet.getRange(existing.row, 1, 1, row.length).setValues([row]);
    } else {
      sheet.appendRow(row);
    }

    // מסמנים ברשימת המוזמנים — זו רשימת המעקב
    SpreadsheetApp.getActiveSpreadsheet().getSheetByName(GUEST_SHEET)
      .getRange(guest.row, 4, 1, 3)
      .setValues([[attending === 'כן' ? 'אישר/ה' : 'לא מגיע/ה', diet, new Date()]]);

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
function readGuests() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(GUEST_SHEET);
  const last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2, 1, last - 1, 4).getValues()
    .map((r, i) => ({
      row: i + 2,
      id: String(r[0]).trim(),
      name: String(r[1]).trim(),
      group: String(r[2]).trim(),
      status: String(r[3]).trim()
    }))
    .filter(g => g.id && g.name);
}

function findGuest(id) {
  if (!id) return null;
  const guests = readGuests();
  for (let i = 0; i < guests.length; i++) {
    if (guests[i].id === id) return guests[i];
  }
  return null;
}

function findRsvp(id) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RSVP_SHEET);
  const last = sheet.getLastRow();
  if (last < 2) return null;
  const values = sheet.getRange(2, 1, last - 1, 6).getValues();
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][1]).trim() === id) {
      return {
        row: i + 2, name: String(values[i][2]),
        attending: String(values[i][3]), diet: String(values[i][4]),
        notes: String(values[i][5])
      };
    }
  }
  return null;
}

function notify(row, isUpdate) {
  if (!NOTIFY_EMAIL) return;
  const verb = isUpdate ? 'עדכן/ה' : 'אישר/ה';
  MailApp.sendEmail(NOTIFY_EMAIL, 'אישור הגעה: ' + row[2],
    row[2] + ' ' + verb + ' הגעה\n\n' +
    'מגיע/ה: ' + row[3] + '\n' +
    'תזונה: ' + (row[4] || '—') + '\n' +
    'הערות: ' + (row[5] || '—'));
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
