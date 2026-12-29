/**
 * Centralized Data Store & Google Sheets / LocalStorage Adapter
 * Manages both Referral Records and Customizable Master Lists.
 */

const DataStore = {
  gasUrl: localStorage.getItem(APP_CONFIG.STORAGE_KEYS.GAS_URL) || APP_CONFIG.DEFAULT_GAS_URL || '',
  records: [],
  lists: null,
  usersData: null,
  branding: null,

  init() {
    this.lists = this.loadLocalLists();
    this.usersData = this.loadLocalUsersData();
    this.branding = this.loadBranding();
    this.records = this.loadLocalRecords();
  },

  loadLocalRecords() {
    try {
      const raw = localStorage.getItem(APP_CONFIG.STORAGE_KEYS.RECORDS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  saveLocalRecords() {
    localStorage.setItem(APP_CONFIG.STORAGE_KEYS.RECORDS, JSON.stringify(this.records));
  },

  loadBranding() {
    try {
      const raw = localStorage.getItem(APP_CONFIG.STORAGE_KEYS.BRANDING);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore corrupted branding
    }
    return { titleKm: '', titleEn: '', subtitle: '', logoDataUrl: '' };
  },

  saveBranding(branding) {
    this.branding = branding;
    localStorage.setItem(APP_CONFIG.STORAGE_KEYS.BRANDING, JSON.stringify(branding));
  },

  getDefaultLists() {
    return {
      departments: JSON.parse(JSON.stringify(DEFAULT_DEPARTMENTS)),
      operationalDistricts: JSON.parse(JSON.stringify(DEFAULT_OPERATIONAL_DISTRICTS)),
      doctors: JSON.parse(JSON.stringify(DEFAULT_DOCTORS)),
      otherHospitals: JSON.parse(JSON.stringify(DEFAULT_OTHER_HOSPITALS)),
      destinationHospitals: JSON.parse(JSON.stringify(DEFAULT_DESTINATION_HOSPITALS))
    };
  },

  loadLocalLists() {
    try {
      const raw = localStorage.getItem(APP_CONFIG.STORAGE_KEYS.LISTS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.departments && parsed.operationalDistricts) {
          if (!Array.isArray(parsed.doctors)) {
            parsed.doctors = JSON.parse(JSON.stringify(DEFAULT_DOCTORS));
            localStorage.setItem(APP_CONFIG.STORAGE_KEYS.LISTS, JSON.stringify(parsed));
          } else {
            // Backfill departmentId for default doctors if missing from earlier version
            let updated = false;
            parsed.doctors.forEach((doc) => {
              if (!doc.departmentId) {
                const def = DEFAULT_DOCTORS.find((d) => d.id === doc.id);
                if (def && def.departmentId) {
                  doc.departmentId = def.departmentId;
                  updated = true;
                }
              }
            });
            if (updated) {
              localStorage.setItem(APP_CONFIG.STORAGE_KEYS.LISTS, JSON.stringify(parsed));
            }
          }
          if (!Array.isArray(parsed.otherHospitals)) {
            parsed.otherHospitals = JSON.parse(JSON.stringify(DEFAULT_OTHER_HOSPITALS));
            localStorage.setItem(APP_CONFIG.STORAGE_KEYS.LISTS, JSON.stringify(parsed));
          }
          if (!Array.isArray(parsed.destinationHospitals)) {
            parsed.destinationHospitals = JSON.parse(JSON.stringify(DEFAULT_DESTINATION_HOSPITALS));
            localStorage.setItem(APP_CONFIG.STORAGE_KEYS.LISTS, JSON.stringify(parsed));
          }
          return parsed;
        }
      }
    } catch {
      // Fallback to defaults if storage is corrupted
    }
    const defaults = this.getDefaultLists();
    localStorage.setItem(APP_CONFIG.STORAGE_KEYS.LISTS, JSON.stringify(defaults));
    return defaults;
  },

  async saveLists(updatedLists) {
    this.lists = updatedLists;
    localStorage.setItem(APP_CONFIG.STORAGE_KEYS.LISTS, JSON.stringify(updatedLists));

    if (this.gasUrl) {
      try {
        await this.postToGas({ action: 'saveLists', data: updatedLists });
      } catch (err) {
        console.warn('Remote list sync failed (saved locally):', err.message);
      }
    }
  },

  async resetLists() {
    const defaults = this.getDefaultLists();
    await this.saveLists(defaults);
    return defaults;
  },

  async syncListsFromRemote() {
    if (!this.gasUrl) return false;
    try {
      const res = await fetch(`${this.gasUrl}?action=getLists`);
      const json = await res.json();
      if (json.success && json.data && json.data.departments) {
        if (!Array.isArray(json.data.doctors)) {
          json.data.doctors = JSON.parse(JSON.stringify(DEFAULT_DOCTORS));
        }
        if (!Array.isArray(json.data.otherHospitals)) {
          json.data.otherHospitals = JSON.parse(JSON.stringify(DEFAULT_OTHER_HOSPITALS));
        }
        if (!Array.isArray(json.data.destinationHospitals)) {
          json.data.destinationHospitals = JSON.parse(JSON.stringify(DEFAULT_DESTINATION_HOSPITALS));
        }
        this.lists = json.data;
        localStorage.setItem(APP_CONFIG.STORAGE_KEYS.LISTS, JSON.stringify(this.lists));
        return true;
      }
    } catch (err) {
      console.warn('Could not load remote lists:', err.message);
    }
    return false;
  },

  /* ===========================
     USERS & ROLES DATA
     =========================== */
  hashPassword(plain) {
    // Deterministic lightweight hash safe across file:// and https:// contexts
    const salted = `PRMS_SALT_${String(plain)}`;
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < salted.length; i++) {
      const ch = salted.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  },

  getDefaultUsersData() {
    const roles = JSON.parse(JSON.stringify(DEFAULT_ROLES));
    const users = JSON.parse(JSON.stringify(DEFAULT_USERS));
    users[0].passwordHash = this.hashPassword('admin123');
    users[1].passwordHash = this.hashPassword('staff123');
    return { users, roles };
  },

  loadLocalUsersData() {
    try {
      const raw = localStorage.getItem(APP_CONFIG.STORAGE_KEYS.USERS_DATA);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.users) && Array.isArray(parsed.roles) && parsed.users.length > 0 && parsed.roles.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Fallback to defaults if corrupted
    }
    const defaults = this.getDefaultUsersData();
    localStorage.setItem(APP_CONFIG.STORAGE_KEYS.USERS_DATA, JSON.stringify(defaults));
    return defaults;
  },

  async saveUsersData(updated) {
    this.usersData = updated;
    localStorage.setItem(APP_CONFIG.STORAGE_KEYS.USERS_DATA, JSON.stringify(updated));

    if (this.gasUrl) {
      try {
        await this.postToGas({ action: 'saveUsersData', data: updated });
      } catch (err) {
        console.warn('Remote users sync failed (saved locally):', err.message);
      }
    }
  },

  async syncUsersDataFromRemote() {
    if (!this.gasUrl) return false;
    try {
      const res = await fetch(`${this.gasUrl}?action=getUsersData`);
      const json = await res.json();
      if (json.success && json.data && Array.isArray(json.data.users) && Array.isArray(json.data.roles)) {
        this.usersData = json.data;
        localStorage.setItem(APP_CONFIG.STORAGE_KEYS.USERS_DATA, JSON.stringify(this.usersData));
        return true;
      }
    } catch (err) {
      console.warn('Could not load remote users data:', err.message);
    }
    return false;
  },

  getRoleById(roleId) {
    return (this.usersData.roles || []).find((r) => r.id === roleId) || null;
  },

  setGasUrl(url) {
    this.gasUrl = url.trim();
    localStorage.setItem(APP_CONFIG.STORAGE_KEYS.GAS_URL, this.gasUrl);
  },

  async ping(urlToTest) {
    const res = await fetch(`${urlToTest}?action=ping`);
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Connection failed');
    return json;
  },

  normalizeLists(rawLists) {
    if (!rawLists || !rawLists.departments) return null;
    if (!Array.isArray(rawLists.doctors)) {
      rawLists.doctors = JSON.parse(JSON.stringify(DEFAULT_DOCTORS));
    }
    if (!Array.isArray(rawLists.otherHospitals)) {
      rawLists.otherHospitals = JSON.parse(JSON.stringify(DEFAULT_OTHER_HOSPITALS));
    }
    if (!Array.isArray(rawLists.destinationHospitals)) {
      rawLists.destinationHospitals = JSON.parse(JSON.stringify(DEFAULT_DESTINATION_HOSPITALS));
    }
    return rawLists;
  },

  async loadRecords() {
    if (!this.gasUrl) {
      this.records = this.loadLocalRecords();
      return this.records;
    }

    const localRecords = this.loadLocalRecords();
    let remoteRecords = [];
    let hasRemoteLists = false;
    let hasRemoteUsers = false;

    // Fast single-request bundle; falls back to legacy endpoints if older Code.gs is deployed
    const bundleRes = await fetch(`${this.gasUrl}?action=initBundle`);
    const bundleJson = await bundleRes.json();

    if (bundleJson.success && Array.isArray(bundleJson.records)) {
      remoteRecords = bundleJson.records;
      const normalized = this.normalizeLists(bundleJson.lists);
      if (normalized) {
        this.lists = normalized;
        localStorage.setItem(APP_CONFIG.STORAGE_KEYS.LISTS, JSON.stringify(this.lists));
        hasRemoteLists = true;
      }
      if (bundleJson.usersData && Array.isArray(bundleJson.usersData.users) && Array.isArray(bundleJson.usersData.roles)) {
        this.usersData = bundleJson.usersData;
        localStorage.setItem(APP_CONFIG.STORAGE_KEYS.USERS_DATA, JSON.stringify(this.usersData));
        hasRemoteUsers = true;
      }
    } else {
      const res = await fetch(`${this.gasUrl}?action=list`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Failed to load records');
      remoteRecords = json.data || [];
      hasRemoteLists = await this.syncListsFromRemote();
      hasRemoteUsers = await this.syncUsersDataFromRemote();
    }

    const needsSeed =
      (remoteRecords.length === 0 && localRecords.length > 0) ||
      !hasRemoteLists ||
      !hasRemoteUsers;

    if (needsSeed) {
      try {
        const seedRes = await this.postToGas({
          action: 'seedInitialData',
          records: remoteRecords.length === 0 ? localRecords : [],
          lists: hasRemoteLists ? null : this.lists,
          usersData: hasRemoteUsers ? null : this.usersData
        });
        this.records = seedRes.data || remoteRecords;
        this.saveLocalRecords();
        return this.records;
      } catch (err) {
        console.warn('Auto-seed to Google Sheet failed:', err.message);
      }
    }

    this.records = remoteRecords;
    this.saveLocalRecords();
    return this.records;
  },

  async saveRecord(record, isEdit) {
    let saved = record;
    if (this.gasUrl) {
      const json = await this.postToGas({
        action: isEdit ? 'update' : 'create',
        data: record
      });
      saved = json.data || record;
    } else {
      const now = new Date().toISOString();
      if (isEdit) {
        const existing = this.records.find((r) => r.id === record.id);
        saved = { ...record, createdAt: (existing && existing.createdAt) || now, updatedAt: now };
      } else {
        saved = {
          ...record,
          id: 'REF-' + Math.random().toString(36).substring(2, 8).toUpperCase(),
          createdAt: now,
          updatedAt: now
        };
      }
    }

    // Update local cache immediately without a full remote re-fetch
    if (isEdit) {
      const idx = this.records.findIndex((r) => r.id === saved.id);
      if (idx !== -1) this.records[idx] = saved;
    } else {
      this.records.unshift(saved);
    }
    this.saveLocalRecords();
    return saved;
  },

  async deleteRecord(id) {
    if (this.gasUrl) {
      await this.postToGas({ action: 'delete', id });
    }
    this.records = this.records.filter((r) => r.id !== id);
    this.saveLocalRecords();
  },

  filterRecords({ query = '', department = '', referralType = '', odName = '', healthCenter = '', outgoingFacilityType = '', destinationHospital = '', dateFrom = '', dateTo = '', dateField = 'out' } = {}) {
    const q = query.trim().toLowerCase();
    return this.records.filter((rec) => {
      if (department && rec.department !== department) return false;
      if (referralType && rec.referralType !== referralType) return false;
      if (odName && rec.odName !== odName) return false;
      if (healthCenter && rec.healthCenter !== healthCenter) return false;
      if (outgoingFacilityType && rec.outgoingFacilityType !== outgoingFacilityType) return false;
      if (destinationHospital && rec.destinationHospital !== destinationHospital) return false;

      if (dateFrom || dateTo) {
        const dateVal =
          dateField === 'out'
            ? (rec.referralType === 'feedback' ? rec.dischargeDate : rec.referralOutDate)
            : (rec.dischargeDate || rec.referralInDate);
        if (dateFrom && (!dateVal || dateVal < dateFrom)) return false;
        if (dateTo && (!dateVal || dateVal > dateTo)) return false;
      }

      if (q) {
        const hay = [
          rec.id,
          rec.patientName,
          this.getDoctorLabel(rec.referringDoctor),
          this.getDiagnosisLabel(rec),
          this.getFacilityDisplay(rec),
          this.getDepartmentLabel(rec.department)
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  },

  clearLocalDemoRecords() {
    localStorage.removeItem(APP_CONFIG.STORAGE_KEYS.RECORDS);
    if (!this.gasUrl) {
      this.records = [];
    }
  },

  async postToGas(payload) {
    const res = await fetch(this.gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Request failed');
    return json;
  },

  /* Lookup helpers using current managed lists */
  getDepartmentLabel(id) {
    const item = this.lists.departments.find((d) => d.id === id);
    return item ? item[I18nManager.lang] : id || '-';
  },

  getDoctorsByDepartment(deptId) {
    const doctors = this.lists.doctors || [];
    if (!deptId) return [];
    return doctors.filter((d) => d.departmentId === deptId);
  },

  getDoctorLabel(val) {
    if (!val) return '-';
    const item = (this.lists.doctors || []).find((d) => d.id === val);
    return item ? (item[I18nManager.lang] || item.km || item.en) : val;
  },

  getDiagnosisLabel(rec) {
    if (rec.diagnosis === 'other' && rec.diagnosisOther) {
      return rec.diagnosisOther;
    }
    const legacy = typeof LEGACY_DIAGNOSES !== 'undefined'
      ? LEGACY_DIAGNOSES.find((d) => d.id === rec.diagnosis)
      : null;
    if (legacy) {
      return legacy[I18nManager.lang] || legacy.km || legacy.en;
    }
    return rec.diagnosis || '-';
  },

  getSourceDisplay(rec) {
    if (rec.referralType !== 'feedback') return '-';
    if (rec.facilityType === 'od') {
      const od = this.lists.operationalDistricts[rec.odName];
      return od ? (od[I18nManager.lang] || od.km) : (rec.odName || '-');
    }
    if (rec.facilityType === 'other_provincial') {
      return I18nManager.t('optOtherProvincial');
    }
    return '-';
  },

  getOtherHospitalDisplay(rec) {
    if (rec.referralType !== 'feedback' || rec.facilityType !== 'other_provincial' || !rec.otherHospital) {
      return '-';
    }
    const hosp = (this.lists.otherHospitals || []).find((h) => h.id === rec.otherHospital);
    return hosp ? (hosp[I18nManager.lang] || hosp.km) : rec.otherHospital;
  },

  getDestinationDisplay(rec) {
    if (rec.referralType === 'outgoing') {
      if (!rec.destinationHospital) return '-';
      const hosp = (this.lists.destinationHospitals || []).find((h) => h.id === rec.destinationHospital);
      return hosp ? (hosp[I18nManager.lang] || hosp.km) : rec.destinationHospital;
    }
    if (rec.referralType === 'feedback' && rec.facilityType === 'od') {
      const od = this.lists.operationalDistricts[rec.odName];
      const fac = od ? od.facilities.find((f) => f.id === rec.healthCenter) : null;
      return fac ? (fac[I18nManager.lang] || fac.km) : (rec.healthCenter || '-');
    }
    return '-';
  },

  getFacilityDisplay(rec) {
    if (rec.referralType === 'outgoing') {
      return this.getDestinationDisplay(rec);
    }
    if (rec.facilityType === 'od') {
      const src = this.getSourceDisplay(rec);
      const dest = this.getDestinationDisplay(rec);
      return dest !== '-' ? `${src} → ${dest}` : src;
    }
    if (rec.facilityType === 'other_provincial') {
      const hosp = this.getOtherHospitalDisplay(rec);
      return hosp !== '-' ? `${this.getSourceDisplay(rec)}: ${hosp}` : this.getSourceDisplay(rec);
    }
    return this.getSourceDisplay(rec);
  }
};
