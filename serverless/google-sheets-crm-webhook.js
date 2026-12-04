/**
 * JC AEROSPACE — Free Google Sheets CRM & Automated Inquiry Email Webhook
 * =========================================================================
 * Logs every website inquiry into a private Google Sheet AND sends instant
 * notification + optional branded dossier follow-up email.
 *
 * 5-Minute Setup (100% Free):
 *   1. Open a new Google Sheet with columns:
 *      Timestamp | Name / Org | Email | Inquiry Type | Message
 *   2. Go to Extensions -> Apps Script, paste this file, and click Deploy -> New deployment -> Web app.
 *   3. Set "Execute as: Me" and "Who has access: Anyone", then copy the Web App URL.
 *   4. Paste that URL into `assets/js/main.js` (or `JC_CONFIG.API_BASE_URL`).
 */

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents || '{}');
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();

    const timestamp = new Date().toISOString();
    const name = String(data.name || '').trim();
    const email = String(data.email || '').trim();
    const topic = String(data.topic || 'Technical Briefing').trim();
    const message = String(data.message || '').trim();

    // 1. Append lead row to private Google Sheet CRM (Timestamp | Name | Email | Type | Message | Status | Notes)
    sheet.appendRow([timestamp, name, email, topic, message, 'New', '']);

    // 2. Notify JC Aerospace team immediately
    MailApp.sendEmail({
      to: 'pranav@jcaerospace.in, aerospacejc@gmail.com',
      replyTo: email,
      subject: `[JC Aerospace Lead] ${topic} — ${name}`,
      body:
        `New inquiry logged from https://jcaerospace.in\n\n` +
        `Name / Organization: ${name}\n` +
        `Work Email: ${email}\n` +
        `Inquiry Type: ${topic}\n\n` +
        `Message:\n${message}\n`,
    });

    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(
      ContentService.MimeType.JSON
    );
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
