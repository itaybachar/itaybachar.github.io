/**
 * אישורי הגעה · מסיבת אירוסין
 * ---------------------------------------------------------------
 * מדביקים את הקובץ הזה ב-Extensions → Apps Script של הגיליון,
 * ואז Deploy → New deployment → Web app.
 */

const SHEET_NAME = 'אישורי הגעה';

// רוצים מייל על כל אישור? שימו כאן כתובת (ריק = בלי מיילים)
const NOTIFY_EMAIL = '';

function doPost(e) {
  try {
    const d = (e && e.parameter) || {};

    // מלכודת ספאם: בוט ימלא את השדה הזה, אדם לעולם לא יראה אותו
    if (d.website) return ok('spam');

    const name = String(d.name || '').trim();
    if (!name) return ok('missing name');

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
    const row = [
      new Date(),                       // A · תאריך אישור
      name,                             // B · שם מלא
      String(d.phone || '').trim(),     // C · טלפון
      String(d.attending || '').trim(), // D · מגיע/ה?
      Number(d.guests || 0),            // E · מספר אורחים
      String(d.diet || '').trim(),      // F · הגבלות תזונה
      String(d.notes || '').trim(),     // G · הערות
      String(d.source || '').trim()     // H · מקור
    ];

    // אם אותו טלפון כבר אישר — מעדכנים את השורה הקיימת במקום להוסיף כפילות
    const existing = findRowByPhone(sheet, row[2]);
    if (existing > 0) {
      sheet.getRange(existing, 1, 1, row.length).setValues([row]);
    } else {
      sheet.appendRow(row);
    }

    notify(row, existing > 0);
    return ok('saved');

  } catch (err) {
    console.error(err);
    return ok('error: ' + err);
  }
}

/** בדיקה מהירה בדפדפן שה-Web App חי */
function doGet() {
  return ContentService.createTextOutput('RSVP endpoint is live ✓');
}

function findRowByPhone(sheet, phone) {
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length < 7) return 0;
  const last = sheet.getLastRow();
  if (last < 2) return 0;
  const values = sheet.getRange(2, 3, last - 1, 1).getValues(); // עמודה C
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0]).replace(/\D/g, '') === digits) return i + 2;
  }
  return 0;
}

function notify(row, isUpdate) {
  if (!NOTIFY_EMAIL) return;
  const verb = isUpdate ? 'עדכן/ה' : 'אישר/ה';
  const body =
    row[1] + ' ' + verb + ' הגעה\n\n' +
    'מגיע/ה: ' + row[3] + '\n' +
    'מספר אורחים: ' + row[4] + '\n' +
    'תזונה: ' + (row[5] || '—') + '\n' +
    'טלפון: ' + row[2] + '\n' +
    'הערות: ' + (row[6] || '—');
  MailApp.sendEmail(NOTIFY_EMAIL, 'אישור הגעה: ' + row[1], body);
}

function ok(msg) {
  return ContentService.createTextOutput(JSON.stringify({ result: msg }))
    .setMimeType(ContentService.MimeType.JSON);
}
