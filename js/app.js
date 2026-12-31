/**
 * Main Application Controller
 * Coordinates Sidebar Navigation, Dashboard, Paginated Referrals Table,
 * Conditional Form Modal, and Google Sheet Settings.
 */

const App = {
  currentView: localStorage.getItem(APP_CONFIG.STORAGE_KEYS.ACTIVE_VIEW) || 'dashboard',
  currentPage: 1,
  pageSize: APP_CONFIG.DEFAULT_PAGE_SIZE,

  modals: {},

  init() {
    DataStore.init();
    UI.initToast();

    this.modals.referral = new bootstrap.Modal(document.getElementById('referralModal'));
    this.modals.view = new bootstrap.Modal(document.getElementById('viewModal'));
    this.modals.settings = new bootstrap.Modal(document.getElementById('settingsModal'));

    ListManager.init();
    UserRoleManager.init();
    ReportManager.init();
    AuthManager.init();

    document.getElementById('scriptUrlInput').value = DataStore.gasUrl;

    this.bindEvents();
    this.setLanguage(I18nManager.lang);
    this.applyBranding();
    this.updateConnectionBadge();
    this.switchView(this.currentView);
    this.loadRecords();
  },

  onAuthChanged() {
    AuthManager.updateUserUI();
    if (this.currentView === 'lists' && !AuthManager.hasPermission('lists:manage')) {
      this.switchView('dashboard');
    } else if (this.currentView === 'users' && !AuthManager.hasPermission('users:manage')) {
      this.switchView('dashboard');
    }
    this.renderDashboard();
    this.renderReferralsTable();
  },

  bindEvents() {
    // Sidebar view navigation
    document.querySelectorAll('.sidebar-link[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.switchView(btn.dataset.view);
        const offcanvasEl = document.getElementById('appSidebar');
        const offcanvas = bootstrap.Offcanvas.getInstance(offcanvasEl);
        if (offcanvas) offcanvas.hide();
      });
    });

    // Form conditional logic
    document.getElementById('department').addEventListener('change', () => this.handleDepartmentChange(false));
    document.getElementById('referralType').addEventListener('change', () => this.handleReferralTypeChange());
    document.getElementById('facilityType').addEventListener('change', () => this.handleFacilityTypeChange());
    document.getElementById('odName').addEventListener('change', () => this.handleODChange(false));
    document.getElementById('referralForm').addEventListener('submit', (e) => this.handleFormSubmit(e));

    // Debounced search & filters
    const onFilterChange = () => {
      this.currentPage = 1;
      this.renderReferralsTable();
    };
    document.getElementById('searchInput').addEventListener('input', UI.debounce(onFilterChange, 200));
    document.getElementById('filterDepartment').addEventListener('change', onFilterChange);
    document.getElementById('filterType').addEventListener('change', onFilterChange);
    document.getElementById('filterOD').addEventListener('change', () => {
      this.populateFilterFacility();
      onFilterChange();
    });
    document.getElementById('filterFacility').addEventListener('change', onFilterChange);
    UI.bindQuickDateControls('quickDateGroup', 'filterDateFrom', 'filterDateTo', onFilterChange);

    document.getElementById('pageSizeSelect').addEventListener('change', (e) => {
      this.pageSize = Number(e.target.value);
      this.currentPage = 1;
      this.renderReferralsTable();
    });

    // Delegated table action clicks (View / Edit / Delete)
    document.getElementById('recordsTableBody').addEventListener('click', (e) => this.handleTableAction(e));
    document.getElementById('recentTableBody').addEventListener('click', (e) => this.handleTableAction(e));

    // Pagination clicks
    document.getElementById('paginationControls').addEventListener('click', (e) => {
      const link = e.target.closest('[data-page]');
      if (!link) return;
      e.preventDefault();
      const page = Number(link.dataset.page);
      if (page >= 1) {
        this.currentPage = page;
        this.renderReferralsTable();
      }
    });

    // Settings & Branding modal hooks
    document.getElementById('settingsModal').addEventListener('show.bs.modal', () => this.populateBrandingInputs());
    document.getElementById('brandLogoFile').addEventListener('change', (e) => this.handleLogoUpload(e));
    document.getElementById('btnResetLogo').addEventListener('click', () => this.resetPendingLogo());
  },

  switchView(viewName) {
    if (viewName === 'lists' && !AuthManager.hasPermission('lists:manage')) {
      viewName = 'dashboard';
    }
    if (viewName === 'users' && !AuthManager.hasPermission('users:manage')) {
      viewName = 'dashboard';
    }

    this.currentView = viewName;
    localStorage.setItem(APP_CONFIG.STORAGE_KEYS.ACTIVE_VIEW, viewName);

    document.querySelectorAll('.app-view').forEach((sec) => sec.classList.add('d-none'));
    const target = document.getElementById(`view-${viewName}`);
    if (target) target.classList.remove('d-none');

    document.querySelectorAll('.sidebar-link[data-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });

    const titleMap = {
      dashboard: 'navDashboard',
      referrals: 'navReferrals',
      'report-incoming': 'navIncomingReport',
      'report-outgoing': 'navOutgoingReport',
      lists: 'navLists',
      users: 'navUsers'
    };
    const titleEl = document.getElementById('topbarTitle');
    titleEl.setAttribute('data-i18n', titleMap[viewName] || 'navDashboard');
    titleEl.textContent = I18nManager.t(titleMap[viewName] || 'navDashboard');

    if (viewName === 'lists') {
      ListManager.renderAll();
    } else if (viewName === 'users') {
      UserRoleManager.renderAll();
    } else if (viewName === 'report-incoming') {
      ReportManager.renderIncomingReport();
    } else if (viewName === 'report-outgoing') {
      ReportManager.renderOutgoingReport();
    }
  },

  setLanguage(lang) {
    I18nManager.setLanguage(lang);

    const btnKm = document.getElementById('btnLangKm');
    const btnEn = document.getElementById('btnLangEn');
    if (lang === 'km') {
      btnKm.className = 'btn btn-primary fw-semibold';
      btnEn.className = 'btn btn-outline-primary fw-semibold';
    } else {
      btnEn.className = 'btn btn-primary fw-semibold';
      btnKm.className = 'btn btn-outline-primary fw-semibold';
    }

    this.refreshReferenceDropdowns();
    this.applyBranding();
    this.updateConnectionBadge();
    AuthManager.updateUserUI();
    this.renderDashboard();
    this.renderReferralsTable();
    if (this.currentView === 'lists') {
      ListManager.renderAll();
    } else if (this.currentView === 'users') {
      UserRoleManager.renderAll();
    } else if (this.currentView === 'report-incoming') {
      ReportManager.renderIncomingReport();
    } else if (this.currentView === 'report-outgoing') {
      ReportManager.renderOutgoingReport();
    }
  },

  refreshReferenceDropdowns() {
    UI.populateSelect(
      document.getElementById('department'),
      DataStore.lists.departments,
      I18nManager.t('optSelectDept')
    );

    UI.populateSelect(
      document.getElementById('filterDepartment'),
      DataStore.lists.departments,
      I18nManager.t('filterAllDepts')
    );

    const odItems = Object.entries(DataStore.lists.operationalDistricts).map(([id, od]) => ({
      id,
      km: od.km,
      en: od.en
    }));

    UI.populateSelect(document.getElementById('odName'), odItems, I18nManager.t('optSelectOD'));
    UI.populateSelect(document.getElementById('filterOD'), odItems, I18nManager.t('filterAllODs'));
    UI.populateSelect(
      document.getElementById('otherHospital'),
      DataStore.lists.otherHospitals || [],
      I18nManager.t('optSelectOtherHospital')
    );
    UI.populateSelect(
      document.getElementById('destinationHospital'),
      DataStore.lists.destinationHospitals || [],
      I18nManager.t('optSelectDestinationHospital')
    );

    this.handleDepartmentChange(true);
    this.handleODChange(true);
    this.populateFilterFacility();
    ReportManager.refreshDropdowns();
  },

  populateFilterFacility() {
    const odKey = document.getElementById('filterOD').value;
    const ods = DataStore.lists.operationalDistricts;
    let facilities = [];

    if (odKey && ods[odKey]) {
      facilities = ods[odKey].facilities || [];
    } else {
      Object.values(ods).forEach((od) => {
        if (Array.isArray(od.facilities)) {
          facilities = facilities.concat(od.facilities);
        }
      });
    }

    UI.populateSelect(
      document.getElementById('filterFacility'),
      facilities,
      I18nManager.t('filterAllFacilities')
    );
  },

  updateConnectionBadge() {
    const dot = document.getElementById('sidebarConnDot');
    const textEl = document.getElementById('sidebarConnText');
    if (DataStore.gasUrl) {
      dot.className = 'bi bi-circle-fill text-success';
      textEl.textContent = I18nManager.t('modeConnected');
    } else {
      dot.className = 'bi bi-circle-fill text-warning';
      textEl.textContent = I18nManager.t('modeDemo');
    }
  },

  /* ===========================
     DATA LOADING & RENDERING
     =========================== */
  renderAllViews() {
    this.refreshReferenceDropdowns();
    this.renderDashboard();
    this.renderReferralsTable();
    if (this.currentView === 'lists') ListManager.renderAll();
    else if (this.currentView === 'users') UserRoleManager.renderAll();
    else if (this.currentView === 'report-incoming') ReportManager.renderIncomingReport();
    else if (this.currentView === 'report-outgoing') ReportManager.renderOutgoingReport();
  },

  async loadRecords() {
    const hasCached = DataStore.records.length > 0;
    if (hasCached) {
      this.renderAllViews();
    } else {
      UI.showLoading(true);
    }

    try {
      await DataStore.loadRecords();
      this.renderAllViews();
    } catch (err) {
      UI.showToast(I18nManager.t('msgConnFail') + err.message, true);
    } finally {
      UI.showLoading(false);
    }
  },

  renderDashboard() {
    const records = DataStore.records;
    const today = UI.formatLocalDate(new Date());

    const total = records.length;
    const feedbackRecs = records.filter((r) => r.referralType === 'feedback');
    const outgoingRecs = records.filter((r) => r.referralType === 'outgoing');
    const todayCount = records.filter((r) => {
      const d = r.referralType === 'feedback' ? r.referralInDate : r.referralOutDate;
      return d === today || (r.createdAt && r.createdAt.startsWith(today));
    }).length;

    document.getElementById('statTotal').textContent = total;
    document.getElementById('statFeedback').textContent = feedbackRecs.length;
    document.getElementById('statOutgoing').textContent = outgoingRecs.length;
    document.getElementById('statToday').textContent = todayCount;

    // OD Breakdown progress bars
    const breakdownEl = document.getElementById('odBreakdownBody');
    const ods = DataStore.lists.operationalDistricts;
    const odTotal = feedbackRecs.filter((r) => r.facilityType === 'od').length || 1;

    breakdownEl.innerHTML = Object.entries(ods)
      .map(([key, od]) => {
        const count = feedbackRecs.filter((r) => r.facilityType === 'od' && r.odName === key).length;
        const pct = Math.round((count / odTotal) * 100);
        return UI.renderProgressRow(od[I18nManager.lang] || od.km, count, pct, 'bg-primary');
      })
      .join('');

    // Recent 5 referrals
    const recentTbody = document.getElementById('recentTableBody');
    const recent = records.slice(0, 5);
    if (recent.length === 0) {
      recentTbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-muted">${I18nManager.t('noRecords')}</td></tr>`;
    } else {
      recentTbody.innerHTML = recent.map((r) => UI.renderRecordRow(r, true)).join('');
    }
  },

  getFilteredRecords() {
    return DataStore.filterRecords({
      query: document.getElementById('searchInput').value,
      department: document.getElementById('filterDepartment').value,
      referralType: document.getElementById('filterType').value,
      odName: document.getElementById('filterOD').value,
      healthCenter: document.getElementById('filterFacility').value,
      dateFrom: document.getElementById('filterDateFrom').value,
      dateTo: document.getElementById('filterDateTo').value,
      dateField: 'out'
    });
  },

  renderReferralsTable() {
    const tbody = document.getElementById('recordsTableBody');
    const filtered = this.getFilteredRecords();
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / this.pageSize));
    if (this.currentPage > totalPages) this.currentPage = totalPages;

    const startIdx = (this.currentPage - 1) * this.pageSize;
    const pageRows = filtered.slice(startIdx, startIdx + this.pageSize);

    if (pageRows.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="14" class="text-center py-5 text-muted">
            <i class="bi bi-inbox fs-2 d-block mb-2"></i>
            ${I18nManager.t('noRecords')}
          </td>
        </tr>`;
    } else {
      tbody.innerHTML = pageRows.map((rec, idx) => UI.renderRecordRow(rec, false, startIdx + idx + 1)).join('');
    }

    this.renderPagination(total, totalPages, startIdx, pageRows.length);
  },

  renderPagination(total, totalPages, startIdx, pageCount) {
    const infoEl = document.getElementById('paginationInfo');
    const controlsEl = document.getElementById('paginationControls');

    const fromNum = total === 0 ? 0 : startIdx + 1;
    const toNum = startIdx + pageCount;
    infoEl.textContent = `${I18nManager.t('showingText')} ${fromNum}-${toNum} ${I18nManager.t('ofText')} ${total} ${I18nManager.t('recordsText')}`;

    const items = [];
    items.push(`
      <li class="page-item ${this.currentPage === 1 ? 'disabled' : ''}">
        <a class="page-link" href="#" data-page="${this.currentPage - 1}">&laquo;</a>
      </li>`);

    for (let p = 1; p <= totalPages; p++) {
      if (p === 1 || p === totalPages || Math.abs(p - this.currentPage) <= 1) {
        items.push(`
          <li class="page-item ${p === this.currentPage ? 'active' : ''}">
            <a class="page-link" href="#" data-page="${p}">${p}</a>
          </li>`);
      } else if (Math.abs(p - this.currentPage) === 2) {
        items.push(`<li class="page-item disabled"><span class="page-link">...</span></li>`);
      }
    }

    items.push(`
      <li class="page-item ${this.currentPage === totalPages ? 'disabled' : ''}">
        <a class="page-link" href="#" data-page="${this.currentPage + 1}">&raquo;</a>
      </li>`);

    controlsEl.innerHTML = items.join('');
  },

  resetFilters() {
    document.getElementById('searchInput').value = '';
    document.getElementById('filterDepartment').value = '';
    document.getElementById('filterType').value = '';
    document.getElementById('filterOD').value = '';
    document.getElementById('filterDateFrom').value = '';
    document.getElementById('filterDateTo').value = '';
    this.currentPage = 1;
    this.renderReferralsTable();
  },

  /* ===========================
     TABLE ACTIONS & MODALS
     =========================== */
  handleTableAction(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;

    if (action === 'view') this.openViewModal(id);
    else if (action === 'edit') this.openEditModal(id);
    else if (action === 'delete') this.deleteRecord(id);
  },

  handleReferralTypeChange() {
    const isFeedback = document.getElementById('referralType').value === 'feedback';
    document.getElementById('feedbackSection').classList.toggle('d-none', !isFeedback);
    document.getElementById('outgoingSection').classList.toggle('d-none', isFeedback);
  },

  handleFacilityTypeChange() {
    const val = document.getElementById('facilityType').value;
    document.getElementById('odBlock').classList.toggle('d-none', val !== 'od');
    document.getElementById('otherProvincialBlock').classList.toggle('d-none', val !== 'other_provincial');
  },

  handleDepartmentChange(preserveSelection = false) {
    const deptId = document.getElementById('department').value;
    const docSelect = document.getElementById('referringDoctor');
    const prevValue = preserveSelection === true ? docSelect.value : '';

    if (!deptId) {
      docSelect.innerHTML = `<option value="">${I18nManager.t('optSelectDeptFirst')}</option>`;
      docSelect.disabled = true;
      return;
    }

    const doctors = DataStore.getDoctorsByDepartment(deptId);
    docSelect.disabled = false;
    UI.populateSelect(docSelect, doctors, I18nManager.t('optSelectDoctor'), false);
    if (prevValue && doctors.some((d) => d.id === prevValue)) {
      docSelect.value = prevValue;
    }
  },

  handleODChange(preserveSelection = false) {
    const odKey = document.getElementById('odName').value;
    const hcSelect = document.getElementById('healthCenter');
    const prevValue = preserveSelection === true ? hcSelect.value : '';
    const od = DataStore.lists.operationalDistricts[odKey];

    if (!odKey || !od) {
      hcSelect.innerHTML = `<option value="">${I18nManager.t('optSelectHC')}</option>`;
      hcSelect.disabled = true;
      return;
    }

    hcSelect.disabled = false;
    UI.populateSelect(hcSelect, od.facilities || [], I18nManager.t('optChooseHC'), false);
    if (prevValue && (od.facilities || []).some((f) => f.id === prevValue)) {
      hcSelect.value = prevValue;
    }
  },

  openAddModal() {
    if (!AuthManager.hasPermission('referrals:create')) {
      UI.showToast(I18nManager.t('msgAccessDenied'), true);
      return;
    }
    document.getElementById('referralForm').reset();
    document.getElementById('recordId').value = '';
    document.getElementById('referralModalTitle').textContent = I18nManager.t('modalAddTitle');
    document.getElementById('btnSubmitForm').textContent = I18nManager.t('btnSave');

    document.getElementById('referralType').value = 'feedback';
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('referralInDate').value = today;
    document.getElementById('referralOutDate').value = today;

    this.handleDepartmentChange(false);
    this.handleReferralTypeChange();
    this.handleFacilityTypeChange();
    this.handleODChange(false);
    this.modals.referral.show();
  },

  openEditModal(id) {
    if (!AuthManager.hasPermission('referrals:edit')) {
      UI.showToast(I18nManager.t('msgAccessDenied'), true);
      return;
    }
    const rec = DataStore.records.find((r) => r.id === id);
    if (!rec) return;

    document.getElementById('recordId').value = rec.id;
    document.getElementById('referralModalTitle').textContent = I18nManager.t('modalEditTitle');
    document.getElementById('btnSubmitForm').textContent = I18nManager.t('btnUpdate');

    document.getElementById('patientName').value = rec.patientName || '';
    document.getElementById('gender').value = rec.gender || '';
    document.getElementById('age').value = rec.age || '';
    document.getElementById('department').value = rec.department || '';
    this.handleDepartmentChange(false);
    document.getElementById('referralType').value = rec.referralType || 'feedback';
    this.handleReferralTypeChange();

    document.getElementById('referralInDate').value = rec.referralInDate || '';
    document.getElementById('dischargeDate').value = rec.dischargeDate || '';
    document.getElementById('facilityType').value = rec.facilityType || '';
    this.handleFacilityTypeChange();

    document.getElementById('odName').value = rec.odName || '';
    this.handleODChange(false);
    document.getElementById('healthCenter').value = rec.healthCenter || '';

    const otherHospSelect = document.getElementById('otherHospital');
    const otherHospVal = rec.otherHospital || '';
    if (otherHospVal && !Array.from(otherHospSelect.options).some((opt) => opt.value === otherHospVal)) {
      const legacyOpt = document.createElement('option');
      legacyOpt.value = otherHospVal;
      legacyOpt.textContent = otherHospVal;
      otherHospSelect.appendChild(legacyOpt);
    }
    otherHospSelect.value = otherHospVal;

    document.getElementById('referralOutDate').value = rec.referralOutDate || '';
    document.getElementById('outgoingFacilityType').value = rec.outgoingFacilityType || '';

    const destHospSelect = document.getElementById('destinationHospital');
    const destHospVal = rec.destinationHospital || '';
    if (destHospVal && !Array.from(destHospSelect.options).some((opt) => opt.value === destHospVal)) {
      const legacyOpt = document.createElement('option');
      legacyOpt.value = destHospVal;
      legacyOpt.textContent = destHospVal;
      destHospSelect.appendChild(legacyOpt);
    }
    destHospSelect.value = destHospVal;

    const docSelect = document.getElementById('referringDoctor');
    const docVal = rec.referringDoctor || '';
    if (docVal && !Array.from(docSelect.options).some((opt) => opt.value === docVal)) {
      const legacyOpt = document.createElement('option');
      legacyOpt.value = docVal;
      legacyOpt.textContent = DataStore.getDoctorLabel(docVal);
      docSelect.appendChild(legacyOpt);
    }
    docSelect.value = docVal;

    document.getElementById('diagnosis').value = DataStore.getDiagnosisLabel(rec) === '-' ? '' : DataStore.getDiagnosisLabel(rec);
    document.getElementById('notes').value = rec.notes || '';

    this.modals.referral.show();
  },

  async handleFormSubmit(e) {
    e.preventDefault();

    const id = document.getElementById('recordId').value.trim();
    const isEdit = Boolean(id);

    const patientName = document.getElementById('patientName').value.trim();
    const gender = document.getElementById('gender').value;
    const age = document.getElementById('age').value;
    const department = document.getElementById('department').value;
    const referralType = document.getElementById('referralType').value;

    const referralInDate = document.getElementById('referralInDate').value;
    const dischargeDate = document.getElementById('dischargeDate').value;
    const facilityType = document.getElementById('facilityType').value;
    const odName = document.getElementById('odName').value;
    const healthCenter = document.getElementById('healthCenter').value;
    const otherHospital = document.getElementById('otherHospital').value.trim();

    const referralOutDate = document.getElementById('referralOutDate').value;
    const outgoingFacilityType = document.getElementById('outgoingFacilityType').value;
    const destinationHospital = document.getElementById('destinationHospital').value.trim();

    const referringDoctor = document.getElementById('referringDoctor').value.trim();
    const diagnosis = document.getElementById('diagnosis').value.trim();
    const notes = document.getElementById('notes').value.trim();

    if (!patientName || !gender || age === '' || !department || !diagnosis || !referralInDate) {
      UI.showToast(I18nManager.t('msgRequiredError'), true);
      return;
    }

    if (referralType === 'feedback') {
      if (!dischargeDate || !facilityType) {
        UI.showToast(I18nManager.t('msgRequiredError'), true);
        return;
      }
      if (dischargeDate < referralInDate) {
        UI.showToast(I18nManager.t('msgDateError'), true);
        return;
      }
      if (facilityType === 'od' && (!odName || !healthCenter)) {
        UI.showToast(I18nManager.t('msgRequiredError'), true);
        return;
      }
      if (facilityType === 'other_provincial' && !otherHospital) {
        UI.showToast(I18nManager.t('msgRequiredError'), true);
        return;
      }
    } else if (!referralOutDate || !outgoingFacilityType || !destinationHospital) {
      UI.showToast(I18nManager.t('msgRequiredError'), true);
      return;
    } else if (referralOutDate < referralInDate) {
      UI.showToast(I18nManager.t('msgDateError'), true);
      return;
    }

    const record = {
      id,
      patientName,
      gender,
      age: Number(age),
      department,
      referralType,
      referralInDate,
      dischargeDate: referralType === 'feedback' ? dischargeDate : '',
      facilityType: referralType === 'feedback' ? facilityType : '',
      odName: referralType === 'feedback' && facilityType === 'od' ? odName : '',
      healthCenter: referralType === 'feedback' && facilityType === 'od' ? healthCenter : '',
      otherHospital: referralType === 'feedback' && facilityType === 'other_provincial' ? otherHospital : '',
      referralOutDate: referralType === 'outgoing' ? referralOutDate : '',
      outgoingFacilityType: referralType === 'outgoing' ? outgoingFacilityType : '',
      destinationHospital: referralType === 'outgoing' ? destinationHospital : '',
      referringDoctor,
      diagnosis,
      diagnosisOther: '',
      notes
    };

    UI.showLoading(true);
    try {
      await DataStore.saveRecord(record, isEdit);
      this.modals.referral.hide();
      UI.showToast(isEdit ? I18nManager.t('msgUpdated') : I18nManager.t('msgSaved'));
      this.renderAllViews();
    } catch (err) {
      UI.showToast(err.message, true);
    } finally {
      UI.showLoading(false);
    }
  },

  async deleteRecord(id) {
    if (!AuthManager.hasPermission('referrals:delete')) {
      UI.showToast(I18nManager.t('msgAccessDenied'), true);
      return;
    }
    if (!confirm(I18nManager.t('msgConfirmDelete'))) return;
    UI.showLoading(true);
    try {
      await DataStore.deleteRecord(id);
      UI.showToast(I18nManager.t('msgDeleted'));
      this.renderAllViews();
    } catch (err) {
      UI.showToast(err.message, true);
    } finally {
      UI.showLoading(false);
    }
  },

  openViewModal(id) {
    const rec = DataStore.records.find((r) => r.id === id);
    if (!rec) return;

    const genderText = rec.gender === 'male' ? I18nManager.t('optMale') : I18nManager.t('optFemale');
    const typeText = rec.referralType === 'feedback' ? I18nManager.t('optFeedback') : I18nManager.t('optOutgoing');

    const datesSection =
      rec.referralType === 'feedback'
        ? `<tr><th>${I18nManager.t('lblReferralInDate')}</th><td>${UI.escapeHtml(rec.referralInDate || '-')}</td></tr>
           <tr><th>${I18nManager.t('lblDischargeDate')}</th><td>${UI.escapeHtml(rec.dischargeDate || '-')}</td></tr>`
        : `<tr><th>${I18nManager.t('lblReferralInDate')}</th><td>${UI.escapeHtml(rec.referralInDate || '-')}</td></tr>
           <tr><th>${I18nManager.t('lblReferralOutDate')}</th><td>${UI.escapeHtml(rec.referralOutDate || '-')}</td></tr>`;

    const outgoingTypeLabel =
      rec.outgoingFacilityType === 'national_hospital'
        ? I18nManager.t('optNationalHospital')
        : rec.outgoingFacilityType === 'private_clinic'
          ? I18nManager.t('optPrivateClinic')
          : rec.outgoingFacilityType === 'other'
            ? I18nManager.t('optOutgoingOther')
            : '-';

    const extraOutgoingRow =
      rec.referralType === 'outgoing'
        ? `<tr><th>${I18nManager.t('lblOutgoingFacilityType')}</th><td>${UI.escapeHtml(outgoingTypeLabel)}</td></tr>`
        : '';

    document.getElementById('viewModalBody').innerHTML = `
      <table class="table table-bordered table-sm mb-0">
        <tr><th style="width:40%">${I18nManager.t('thId')}</th><td class="fw-bold text-primary">${UI.escapeHtml(rec.id)}</td></tr>
        <tr><th>${I18nManager.t('lblPatientName')}</th><td class="fw-semibold">${UI.escapeHtml(rec.patientName)}</td></tr>
        <tr><th>${I18nManager.t('lblGender')} / ${I18nManager.t('lblAge')}</th><td>${UI.escapeHtml(genderText)} / ${UI.escapeHtml(String(rec.age))}</td></tr>
        <tr><th>${I18nManager.t('lblDepartment')}</th><td>${UI.escapeHtml(DataStore.getDepartmentLabel(rec.department))}</td></tr>
        <tr><th>${I18nManager.t('lblReferralType')}</th><td>${UI.escapeHtml(typeText)}</td></tr>
        ${extraOutgoingRow}
        <tr><th>${I18nManager.t('thSourceDest')}</th><td>${UI.escapeHtml(DataStore.getFacilityDisplay(rec))}</td></tr>
        ${datesSection}
        <tr><th>${I18nManager.t('lblDiagnosis')}</th><td>${UI.escapeHtml(DataStore.getDiagnosisLabel(rec))}</td></tr>
        <tr><th>${I18nManager.t('lblReferringDoctor')}</th><td>${UI.escapeHtml(DataStore.getDoctorLabel(rec.referringDoctor))}</td></tr>
        <tr><th>${I18nManager.t('lblNotes')}</th><td>${UI.escapeHtml(rec.notes || '-')}</td></tr>
      </table>`;
    this.modals.view.show();
  },

  exportToCSV() {
    if (!AuthManager.hasPermission('referrals:export')) {
      UI.showToast(I18nManager.t('msgAccessDenied'), true);
      return;
    }
    const rows = this.getFilteredRecords();
    if (rows.length === 0) {
      UI.showToast(I18nManager.t('noRecords'), true);
      return;
    }

    const headers = [
      'No', 'ID', 'Patient Name', 'Gender', 'Age', 'Department', 'Referral Type',
      'Source', 'Health Facility', 'Other Provincial Hospital', 'Date In', 'Date Out',
      'Diagnosis', 'Referring Doctor', 'Notes'
    ];

    const dataRows = rows.map((r, idx) => {
      const dateIn = r.referralInDate || '';
      const dateOut = r.referralType === 'feedback' ? (r.dischargeDate || '') : (r.referralOutDate || '');
      return [
        idx + 1,
        r.id,
        r.patientName,
        r.gender === 'male' ? I18nManager.t('optMale') : I18nManager.t('optFemale'),
        r.age,
        DataStore.getDepartmentLabel(r.department),
        r.referralType === 'feedback' ? I18nManager.t('optFeedback') : I18nManager.t('optOutgoing'),
        DataStore.getSourceDisplay(r),
        DataStore.getDestinationDisplay(r),
        DataStore.getOtherHospitalDisplay(r),
        dateIn,
        dateOut,
        DataStore.getDiagnosisLabel(r),
        DataStore.getDoctorLabel(r.referringDoctor),
        r.notes || ''
      ];
    });
    UI.downloadCSV('patient-referrals', headers, dataRows);
  },

  /* ===========================
     SETTINGS
     =========================== */
  async testConnection() {
    const url = document.getElementById('scriptUrlInput').value.trim();
    const alertEl = document.getElementById('settingsStatusAlert');
    if (!url) {
      alertEl.className = 'alert alert-warning mb-0';
      alertEl.textContent = I18nManager.t('settingsHelp');
      alertEl.classList.remove('d-none');
      return;
    }

    UI.showLoading(true);
    try {
      const json = await DataStore.ping(url);
      alertEl.className = 'alert alert-success mb-0';
      alertEl.textContent = `${I18nManager.t('msgConnSuccess')} (${json.totalRows} rows)`;
    } catch (err) {
      alertEl.className = 'alert alert-danger mb-0';
      alertEl.textContent = I18nManager.t('msgConnFail') + err.message;
    } finally {
      alertEl.classList.remove('d-none');
      UI.showLoading(false);
    }
  },

  saveSettings() {
    DataStore.setGasUrl(document.getElementById('scriptUrlInput').value);

    const branding = {
      titleKm: document.getElementById('brandTitleKm').value.trim(),
      titleEn: document.getElementById('brandTitleEn').value.trim(),
      subtitle: document.getElementById('brandSubtitle').value.trim(),
      logoDataUrl: this.pendingLogoDataUrl !== undefined ? this.pendingLogoDataUrl : (DataStore.branding.logoDataUrl || '')
    };
    DataStore.saveBranding(branding);
    this.applyBranding();

    this.updateConnectionBadge();
    this.modals.settings.hide();
    this.loadRecords();
  },

  populateBrandingInputs() {
    const b = DataStore.branding || {};
    this.pendingLogoDataUrl = b.logoDataUrl || '';
    document.getElementById('brandTitleKm').value = b.titleKm || '';
    document.getElementById('brandTitleEn').value = b.titleEn || '';
    document.getElementById('brandSubtitle').value = b.subtitle || '';
    document.getElementById('brandLogoFile').value = '';
    this.updateLogoPreview(this.pendingLogoDataUrl);
  },

  updateLogoPreview(dataUrl) {
    const img = document.getElementById('brandLogoPreviewImg');
    const icon = document.getElementById('brandLogoPreviewIcon');
    const src = dataUrl || APP_CONFIG.DEFAULT_LOGO_PATH;
    if (src) {
      img.onerror = () => {
        img.classList.add('d-none');
        icon.classList.remove('d-none');
      };
      img.src = src;
      img.classList.remove('d-none');
      icon.classList.add('d-none');
    } else {
      img.src = '';
      img.classList.add('d-none');
      icon.classList.remove('d-none');
    }
  },

  resetPendingLogo() {
    this.pendingLogoDataUrl = '';
    document.getElementById('brandLogoFile').value = '';
    this.updateLogoPreview('');
  },

  handleLogoUpload(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 160;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        this.pendingLogoDataUrl = canvas.toDataURL('image/png');
        this.updateLogoPreview(this.pendingLogoDataUrl);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  },

  applyBranding() {
    const b = DataStore.branding || {};
    const titleEl = document.getElementById('appSidebarLabel');
    const subEl = document.getElementById('sidebarSubtitle');
    const logoImg = document.getElementById('sidebarLogoImg');
    const logoIcon = document.getElementById('sidebarLogoDefaultIcon');

    const customTitle = I18nManager.lang === 'km'
      ? (b.titleKm || b.titleEn)
      : (b.titleEn || b.titleKm);
    const finalTitle = customTitle || I18nManager.t('appShortTitle');

    titleEl.textContent = finalTitle;
    document.title = finalTitle;
    subEl.textContent = b.subtitle || 'Referral System v2.0';

    const logoSrc = b.logoDataUrl || APP_CONFIG.DEFAULT_LOGO_PATH;
    if (logoSrc) {
      logoImg.onerror = () => {
        logoImg.classList.add('d-none');
        logoIcon.classList.remove('d-none');
      };
      logoImg.src = logoSrc;
      logoImg.classList.remove('d-none');
      logoIcon.classList.add('d-none');
    } else {
      logoImg.src = '';
      logoImg.classList.add('d-none');
      logoIcon.classList.remove('d-none');
    }

    // Sync Print Report Headers
    const printHospital = b.titleKm || 'មន្ទីរពេទ្យបង្អែកខេត្តសៀមរាប';
    document.querySelectorAll('.print-hospital-name').forEach((el) => {
      el.textContent = printHospital;
    });
    document.querySelectorAll('.print-logo-img').forEach((img) => {
      const fallback = img.parentElement.querySelector('.print-logo-fallback');
      if (logoSrc) {
        img.onerror = () => {
          img.classList.add('d-none');
          if (fallback) fallback.classList.remove('d-none');
        };
        img.src = logoSrc;
        img.classList.remove('d-none');
        if (fallback) fallback.classList.add('d-none');
      } else {
        img.src = '';
        img.classList.add('d-none');
        if (fallback) fallback.classList.remove('d-none');
      }
    });
  },

  clearDemoData() {
    if (!confirm(I18nManager.t('msgConfirmDelete'))) return;
    DataStore.clearLocalDemoRecords();
    if (!DataStore.gasUrl) {
      this.renderDashboard();
      this.renderReferralsTable();
    }
    UI.showToast(I18nManager.t('msgDeleted'));
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
