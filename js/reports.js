/**
 * Incoming & Outgoing Referral Reports Controller
 */

const ReportManager = {
  init() {
    this.bindReportEvents('in', () => this.renderIncomingReport());
    this.bindReportEvents('out', () => this.renderOutgoingReport());

    document.getElementById('rptInOD').addEventListener('change', () => {
      this.populateIncomingFacilityFilter();
      this.renderIncomingReport();
    });
    document.getElementById('rptInFacility').addEventListener('change', () => this.renderIncomingReport());

    document.getElementById('rptOutFacType').addEventListener('change', () => this.renderOutgoingReport());
    document.getElementById('rptOutDestHosp').addEventListener('change', () => this.renderOutgoingReport());
  },

  bindReportEvents(prefix, renderFn) {
    const cap = prefix === 'in' ? 'In' : 'Out';
    document.getElementById(`rpt${cap}Dept`).addEventListener('change', renderFn);
    UI.bindQuickDateControls(`rpt${cap}QuickDate`, `rpt${cap}DateFrom`, `rpt${cap}DateTo`, renderFn);
  },

  refreshDropdowns() {
    const depts = DataStore.lists.departments || [];
    UI.populateSelect(document.getElementById('rptInDept'), depts, I18nManager.t('filterAllDepts'));
    UI.populateSelect(document.getElementById('rptOutDept'), depts, I18nManager.t('filterAllDepts'));

    const odItems = Object.entries(DataStore.lists.operationalDistricts || {}).map(([id, od]) => ({
      id,
      km: od.km,
      en: od.en
    }));
    UI.populateSelect(document.getElementById('rptInOD'), odItems, I18nManager.t('filterAllODs'));
    this.populateIncomingFacilityFilter();

    UI.populateSelect(
      document.getElementById('rptOutDestHosp'),
      DataStore.lists.destinationHospitals || [],
      I18nManager.t('filterAllDestHospitals')
    );
  },

  populateIncomingFacilityFilter() {
    const odKey = document.getElementById('rptInOD').value;
    const ods = DataStore.lists.operationalDistricts || {};
    let facilities = [];

    if (odKey && ods[odKey]) {
      facilities = ods[odKey].facilities || [];
    } else {
      Object.values(ods).forEach((od) => {
        if (Array.isArray(od.facilities)) facilities = facilities.concat(od.facilities);
      });
    }

    UI.populateSelect(
      document.getElementById('rptInFacility'),
      facilities,
      I18nManager.t('filterAllFacilities')
    );
  },

  /* ===========================
     INCOMING REFERRAL REPORT
     =========================== */
  getFilteredIncoming() {
    return DataStore.filterRecords({
      referralType: 'feedback',
      department: document.getElementById('rptInDept').value,
      odName: document.getElementById('rptInOD').value,
      healthCenter: document.getElementById('rptInFacility').value,
      dateFrom: document.getElementById('rptInDateFrom').value,
      dateTo: document.getElementById('rptInDateTo').value,
      dateField: 'inOrOut'
    });
  },

  renderIncomingReport() {
    const deptId = document.getElementById('rptInDept').value;
    const deptLabel = deptId ? DataStore.getDepartmentLabel(deptId) : I18nManager.t('filterAllDepts');
    document.getElementById('rptInDeptTitle').textContent = `— ${deptLabel}`;

    const rows = this.getFilteredIncoming();
    const odRows = rows.filter((r) => r.facilityType === 'od');
    const otherProvRows = rows.filter((r) => r.facilityType === 'other_provincial');

    document.getElementById('rptInStatTotal').textContent = rows.length;
    document.getElementById('rptInStatOD').textContent = odRows.length;
    document.getElementById('rptInStatOtherProv').textContent = otherProvRows.length;

    // Breakdown by OD
    const odBreakdownEl = document.getElementById('rptInODBreakdown');
    const ods = DataStore.lists.operationalDistricts || {};
    const odDenom = odRows.length || 1;
    odBreakdownEl.innerHTML = Object.entries(ods)
      .map(([key, od]) => {
        const count = odRows.filter((r) => r.odName === key).length;
        const pct = Math.round((count / odDenom) * 100);
        return UI.renderProgressRow(od[I18nManager.lang] || od.km, count, pct, 'bg-info');
      })
      .join('');

    // Breakdown by Department
    this.renderDepartmentBreakdown('rptInDeptBreakdown', rows);

    // Table
    const tbody = document.getElementById('rptInTableBody');
    if (rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="12" class="text-center py-4 text-muted">${I18nManager.t('noRecords')}</td></tr>`;
    } else {
      tbody.innerHTML = rows
        .map((rec, idx) => {
          const genderText = rec.gender === 'male' ? I18nManager.t('optMale') : I18nManager.t('optFemale');
          return `
            <tr>
              <td class="ps-3 text-muted fw-semibold">${idx + 1}</td>
              <td class="fw-semibold">${UI.escapeHtml(rec.patientName)}</td>
              <td>${UI.escapeHtml(genderText)}</td>
              <td>${UI.escapeHtml(String(rec.age))}</td>
              <td>${UI.escapeHtml(DataStore.getDepartmentLabel(rec.department))}</td>
              <td>${UI.renderReferralTypeBadge(rec.referralType)}</td>
              <td class="small">${UI.escapeHtml(DataStore.getDestinationDisplay(rec))}</td>
              <td class="small">${UI.escapeHtml(DataStore.getOtherHospitalDisplay(rec))}</td>
              <td class="small text-nowrap">${UI.escapeHtml(rec.referralInDate || '-')}</td>
              <td class="small text-nowrap">${UI.escapeHtml(rec.dischargeDate || '-')}</td>
              <td>${UI.escapeHtml(DataStore.getDiagnosisLabel(rec))}</td>
              <td class="pe-3">${UI.escapeHtml(DataStore.getDoctorLabel(rec.referringDoctor))}</td>
            </tr>`;
        })
        .join('');
    }
  },

  /* ===========================
     OUTGOING REFERRAL REPORT
     =========================== */
  getFilteredOutgoing() {
    return DataStore.filterRecords({
      referralType: 'outgoing',
      department: document.getElementById('rptOutDept').value,
      outgoingFacilityType: document.getElementById('rptOutFacType').value,
      destinationHospital: document.getElementById('rptOutDestHosp').value,
      dateFrom: document.getElementById('rptOutDateFrom').value,
      dateTo: document.getElementById('rptOutDateTo').value,
      dateField: 'out'
    });
  },

  getOutgoingTypeLabel(val) {
    if (val === 'national_hospital') return I18nManager.t('optNationalHospital');
    if (val === 'private_clinic') return I18nManager.t('optPrivateClinic');
    if (val === 'other') return I18nManager.t('optOutgoingOther');
    return '-';
  },

  renderOutgoingReport() {
    const deptId = document.getElementById('rptOutDept').value;
    const deptLabel = deptId ? DataStore.getDepartmentLabel(deptId) : I18nManager.t('filterAllDepts');
    document.getElementById('rptOutDeptTitle').textContent = `— ${deptLabel}`;

    const rows = this.getFilteredOutgoing();
    const natCount = rows.filter((r) => r.outgoingFacilityType === 'national_hospital').length;
    const privCount = rows.filter((r) => r.outgoingFacilityType === 'private_clinic').length;
    const otherCount = rows.filter((r) => r.outgoingFacilityType === 'other').length;

    document.getElementById('rptOutStatTotal').textContent = rows.length;
    document.getElementById('rptOutStatNational').textContent = natCount;
    document.getElementById('rptOutStatPrivate').textContent = privCount;
    document.getElementById('rptOutStatOther').textContent = otherCount;

    // Breakdown by Destination Hospital
    const destBreakdownEl = document.getElementById('rptOutDestBreakdown');
    const destCounts = {};
    rows.forEach((r) => {
      const label = DataStore.getDestinationDisplay(r);
      destCounts[label] = (destCounts[label] || 0) + 1;
    });
    const denom = rows.length || 1;
    const sortedDest = Object.entries(destCounts).sort((a, b) => b[1] - a[1]);

    if (sortedDest.length === 0) {
      destBreakdownEl.innerHTML = `<div class="text-muted small py-3 text-center">${I18nManager.t('noRecords')}</div>`;
    } else {
      destBreakdownEl.innerHTML = sortedDest
        .map(([label, count]) => {
          const pct = Math.round((count / denom) * 100);
          return UI.renderProgressRow(label, count, pct, 'bg-warning');
        })
        .join('');
    }

    // Breakdown by Department
    this.renderDepartmentBreakdown('rptOutDeptBreakdown', rows);

    // Table
    const tbody = document.getElementById('rptOutTableBody');
    if (rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="12" class="text-center py-4 text-muted">${I18nManager.t('noRecords')}</td></tr>`;
    } else {
      tbody.innerHTML = rows
        .map((rec, idx) => {
          const genderText = rec.gender === 'male' ? I18nManager.t('optMale') : I18nManager.t('optFemale');
          return `
            <tr>
              <td class="ps-3 text-muted fw-semibold">${idx + 1}</td>
              <td class="fw-semibold">${UI.escapeHtml(rec.patientName)}</td>
              <td>${UI.escapeHtml(genderText)}</td>
              <td>${UI.escapeHtml(String(rec.age))}</td>
              <td>${UI.escapeHtml(DataStore.getDepartmentLabel(rec.department))}</td>
              <td>${UI.renderReferralTypeBadge(rec.referralType)}</td>
              <td class="small">${UI.escapeHtml(this.getOutgoingTypeLabel(rec.outgoingFacilityType))}</td>
              <td class="small fw-medium">${UI.escapeHtml(DataStore.getDestinationDisplay(rec))}</td>
              <td class="small text-nowrap">${UI.escapeHtml(rec.referralInDate || '-')}</td>
              <td class="small text-nowrap">${UI.escapeHtml(rec.referralOutDate || '-')}</td>
              <td>${UI.escapeHtml(DataStore.getDiagnosisLabel(rec))}</td>
              <td class="pe-3">${UI.escapeHtml(DataStore.getDoctorLabel(rec.referringDoctor))}</td>
            </tr>`;
        })
        .join('');
    }
  },

  renderDepartmentBreakdown(containerId, rows) {
    const el = document.getElementById(containerId);
    const denom = rows.length || 1;
    const depts = DataStore.lists.departments || [];
    const activeDepts = depts
      .map((d) => ({
        label: d[I18nManager.lang] || d.km,
        count: rows.filter((r) => r.department === d.id).length
      }))
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count);

    if (activeDepts.length === 0) {
      el.innerHTML = `<div class="text-muted small py-3 text-center">${I18nManager.t('noRecords')}</div>`;
      return;
    }

    el.innerHTML = activeDepts
      .map((item) => {
        const pct = Math.round((item.count / denom) * 100);
        return UI.renderProgressRow(item.label, item.count, pct, 'bg-primary');
      })
      .join('');
  },

  /* ===========================
     REPORT EXPORTS
     =========================== */
  exportIncomingCSV() {
    if (!AuthManager.hasPermission('referrals:export')) {
      UI.showToast(I18nManager.t('msgAccessDenied'), true);
      return;
    }
    const rows = this.getFilteredIncoming();
    if (rows.length === 0) {
      UI.showToast(I18nManager.t('noRecords'), true);
      return;
    }

    const headers = [
      'No', 'Patient Name', 'Gender', 'Age', 'Department',
      'Referral Type', 'Health Facility', 'Other Provincial Hospital',
      'Date In', 'Date Out', 'Diagnosis', 'Referring Doctor'
    ];
    const dataRows = rows.map((r, idx) => [
      idx + 1,
      r.patientName,
      r.gender === 'male' ? I18nManager.t('optMale') : I18nManager.t('optFemale'),
      r.age,
      DataStore.getDepartmentLabel(r.department),
      I18nManager.t('optFeedback'),
      DataStore.getDestinationDisplay(r),
      DataStore.getOtherHospitalDisplay(r),
      r.referralInDate || '',
      r.dischargeDate || '',
      DataStore.getDiagnosisLabel(r),
      DataStore.getDoctorLabel(r.referringDoctor)
    ]);
    UI.downloadCSV('incoming-referral-report', headers, dataRows);
  },

  exportOutgoingCSV() {
    if (!AuthManager.hasPermission('referrals:export')) {
      UI.showToast(I18nManager.t('msgAccessDenied'), true);
      return;
    }
    const rows = this.getFilteredOutgoing();
    if (rows.length === 0) {
      UI.showToast(I18nManager.t('noRecords'), true);
      return;
    }

    const headers = [
      'No', 'Patient Name', 'Gender', 'Age', 'Department',
      'Referral Type', 'Destination Facility Type', 'Destination Hospital',
      'Date In', 'Date Out', 'Diagnosis', 'Referring Doctor'
    ];
    const dataRows = rows.map((r, idx) => [
      idx + 1,
      r.patientName,
      r.gender === 'male' ? I18nManager.t('optMale') : I18nManager.t('optFemale'),
      r.age,
      DataStore.getDepartmentLabel(r.department),
      I18nManager.t('optOutgoing'),
      this.getOutgoingTypeLabel(r.outgoingFacilityType),
      DataStore.getDestinationDisplay(r),
      r.referralInDate || '',
      r.referralOutDate || '',
      DataStore.getDiagnosisLabel(r),
      DataStore.getDoctorLabel(r.referringDoctor)
    ]);
    UI.downloadCSV('outgoing-referral-report', headers, dataRows);
  }
};
