/**
 * Google Apps Script Backend for Patient Referral Management System
 * Database: Google Sheets ("Referrals" sheet)
 *
 * Deployment instructions:
 * 1. Open Google Sheets -> Extensions -> Apps Script
 * 2. Paste this code into Code.gs
 * 3. Click Deploy -> New deployment -> Web app
 * 4. Execute as: Me | Who has access: Anyone
 * 5. Copy the Web App URL and paste it into the System Settings modal.
 */

const SHEET_NAME = 'Referrals';
const LISTS_SHEET_NAME = 'Lists';
const USERS_SHEET_NAME = 'Users';

const HEADERS = [
  'id',
  'createdAt',
  'updatedAt',
  'patientName',
  'gender',
  'age',
  'department',
  'referralType',
  'referralInDate',
  'dischargeDate',
  'facilityType',
  'odName',
  'healthCenter',
  'otherHospital',
  'referralOutDate',
  'outgoingFacilityType',
  'destinationHospital',
  'referringDoctor',
  'diagnosis',
  'diagnosisOther',
  'notes'
];

/**
 * Ensure the Referrals sheet exists with proper headers.
 */
function getOrCreateSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length)
      .setFontWeight('bold')
      .setBackground('#0d6efd')
      .setFontColor('#ffffff');
    sheet.setFrozenRows(1);
  } else if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
  }
  return sheet;
}

/**
 * Handle GET requests (ping, list)
 */
function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'list';
    const sheet = getOrCreateSheet();

    if (action === 'ping') {
      return jsonResponse({
        success: true,
        message: 'Connected to Google Sheets successfully',
        sheetName: SHEET_NAME,
        totalRows: Math.max(0, sheet.getLastRow() - 1)
      });
    }

    if (action === 'initBundle') {
      return jsonResponse({
        success: true,
        records: readAllRecords(sheet),
        lists: readManagedLists(),
        usersData: readJsonSheet(USERS_SHEET_NAME)
      });
    }

    if (action === 'list') {
      const records = readAllRecords(sheet);
      return jsonResponse({
        success: true,
        data: records
      });
    }

    if (action === 'getLists') {
      const listsData = readManagedLists();
      return jsonResponse({
        success: true,
        data: listsData
      });
    }

    if (action === 'getUsersData') {
      const usersData = readJsonSheet(USERS_SHEET_NAME);
      return jsonResponse({
        success: true,
        data: usersData
      });
    }

    return jsonResponse({ success: false, error: 'Unknown GET action: ' + action });
  } catch (err) {
    return jsonResponse({ success: false, error: err.toString() });
  }
}

/**
 * Handle POST requests (create, update, delete)
 * Note: Client sends Content-Type: text/plain;charset=utf-8 to avoid CORS preflight.
 */
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ success: false, error: 'Empty request body' });
    }

    const payload = JSON.parse(e.postData.contents);
    const action = payload.action;
    const sheet = getOrCreateSheet();

    if (action === 'create') {
      const record = payload.data || {};
      const now = new Date().toISOString();
      record.id = record.id || generateId();
      record.createdAt = now;
      record.updatedAt = now;

      const row = HEADERS.map(function (key) {
        return record[key] !== undefined && record[key] !== null ? record[key] : '';
      });
      sheet.appendRow(row);

      return jsonResponse({ success: true, data: record });
    }

    if (action === 'update') {
      const record = payload.data || {};
      if (!record.id) {
        return jsonResponse({ success: false, error: 'Missing record id for update' });
      }
      const rowIndex = findRowIndexById(sheet, record.id);
      if (rowIndex === -1) {
        return jsonResponse({ success: false, error: 'Record not found: ' + record.id });
      }

      const existingRow = sheet.getRange(rowIndex, 1, 1, HEADERS.length).getValues()[0];
      const existingCreatedAt = existingRow[HEADERS.indexOf('createdAt')] || new Date().toISOString();
      record.createdAt = existingCreatedAt;
      record.updatedAt = new Date().toISOString();

      const updatedRow = HEADERS.map(function (key) {
        return record[key] !== undefined && record[key] !== null ? record[key] : '';
      });
      sheet.getRange(rowIndex, 1, 1, HEADERS.length).setValues([updatedRow]);

      return jsonResponse({ success: true, data: record });
    }

    if (action === 'delete') {
      const id = payload.id;
      if (!id) {
        return jsonResponse({ success: false, error: 'Missing id for delete' });
      }
      const rowIndex = findRowIndexById(sheet, id);
      if (rowIndex === -1) {
        return jsonResponse({ success: false, error: 'Record not found: ' + id });
      }
      sheet.deleteRow(rowIndex);
      return jsonResponse({ success: true, id: id });
    }

    if (action === 'saveLists') {
      const listsData = payload.data || {};
      writeManagedLists(listsData);
      return jsonResponse({ success: true });
    }

    if (action === 'saveUsersData') {
      const usersData = payload.data || {};
      writeJsonSheet(USERS_SHEET_NAME, usersData, 'usersJson');
      return jsonResponse({ success: true });
    }

    if (action === 'seedInitialData') {
      const seeded = { records: 0, lists: false, usersData: false };

      // 1. Seed Referrals only if sheet currently has no data rows
      const incomingRecords = Array.isArray(payload.records) ? payload.records : [];
      if (sheet.getLastRow() <= 1 && incomingRecords.length > 0) {
        const now = new Date().toISOString();
        const rows = incomingRecords.map(function (rec) {
          const copy = Object.assign({}, rec);
          copy.id = copy.id || generateId();
          copy.createdAt = copy.createdAt || now;
          copy.updatedAt = copy.updatedAt || now;
          return HEADERS.map(function (key) {
            return copy[key] !== undefined && copy[key] !== null ? copy[key] : '';
          });
        });
        sheet.getRange(2, 1, rows.length, HEADERS.length).setValues(rows);
        seeded.records = rows.length;
      }

      // 2. Seed Lists only if Lists sheet is empty
      if (!readManagedLists() && payload.lists && payload.lists.departments) {
        writeManagedLists(payload.lists);
        seeded.lists = true;
      }

      // 3. Seed Users & Roles only if Users sheet is empty
      if (!readJsonSheet(USERS_SHEET_NAME) && payload.usersData && Array.isArray(payload.usersData.users)) {
        writeJsonSheet(USERS_SHEET_NAME, payload.usersData, 'usersJson');
        seeded.usersData = true;
      }

      return jsonResponse({
        success: true,
        seeded: seeded,
        data: readAllRecords(sheet)
      });
    }

    return jsonResponse({ success: false, error: 'Unknown POST action: ' + action });
  } catch (err) {
    return jsonResponse({ success: false, error: err.toString() });
  }
}

/**
 * Read all rows from sheet as array of objects
 */
function readAllRecords(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  const values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  return values
    .filter(function (row) { return row[0] !== ''; })
    .map(function (row) {
      const obj = {};
      HEADERS.forEach(function (header, idx) {
        let val = row[idx];
        if (val instanceof Date) {
          val = Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
        }
        obj[header] = val;
      });
      return obj;
    })
    .reverse(); // Newest first
}

/**
 * Find 1-based row index by record ID
 */
function findRowIndexById(sheet, id) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return -1;
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) {
      return i + 2;
    }
  }
  return -1;
}

/**
 * Generate a short unique ID
 */
function generateId() {
  return 'REF-' + Utilities.getUuid().slice(0, 8).toUpperCase();
}

/**
 * Return JSON TextOutput
 */
function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Read managed lists JSON from the "Lists" sheet
 */
function readManagedLists() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(LISTS_SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 2) return null;
  const raw = sheet.getRange(2, 1).getValue();
  if (!raw) return null;
  return JSON.parse(raw);
}

/**
 * Write managed lists JSON to the "Lists" sheet
 */
function writeManagedLists(listsData) {
  writeJsonSheet(LISTS_SHEET_NAME, listsData, 'listsJson');
}

/**
 * Generic helper to read JSON from a single-row config sheet
 */
function readJsonSheet(sheetName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return null;
  const raw = sheet.getRange(2, 1).getValue();
  if (!raw) return null;
  return JSON.parse(raw);
}

/**
 * Generic helper to write JSON to a single-row config sheet
 */
function writeJsonSheet(sheetName, dataObj, colHeader) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    sheet.appendRow([colHeader, 'updatedAt']);
    sheet.getRange(1, 1, 1, 2).setFontWeight('bold');
  }
  sheet.getRange(2, 1, 1, 2).setValues([[JSON.stringify(dataObj), new Date().toISOString()]]);
}
