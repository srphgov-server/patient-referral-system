/**
 * Master List Management Controller
 * Controls Operational Districts, Cascading Health Centers, Departments, and Diagnoses.
 */

const ListManager = {
  selectedODKey: null,
  itemModal: null,
  editContext: null, // { type: 'od'|'facility'|'department'|'diagnosis', id?: string, odKey?: string }

  init() {
    this.itemModal = new bootstrap.Modal(document.getElementById('listItemModal'));

    const keys = Object.keys(DataStore.lists.operationalDistricts);
    this.selectedODKey = keys.length > 0 ? keys[0] : null;

    document.getElementById('listItemForm').addEventListener('submit', (e) => this.handleModalSubmit(e));

    // Delegated click handlers for list management containers
    document.getElementById('odListGroup').addEventListener('click', (e) => this.handleODListClick(e));
    document.getElementById('facilityListBody').addEventListener('click', (e) => this.handleFacilityClick(e));
    document.getElementById('deptListBody').addEventListener('click', (e) => this.handleSimpleListClick(e, 'department'));
    document.getElementById('doctorListBody').addEventListener('click', (e) => this.handleSimpleListClick(e, 'doctor'));
    document.getElementById('otherHospitalListBody').addEventListener('click', (e) => this.handleSimpleListClick(e, 'otherHospital'));
    document.getElementById('destinationHospitalListBody').addEventListener('click', (e) => this.handleSimpleListClick(e, 'destinationHospital'));
    document.getElementById('filterDoctorDept').addEventListener('change', () => this.renderDoctorsList());
  },

  renderAll() {
    this.renderODList();
    this.renderFacilityList();
    this.renderSimpleList('department', DataStore.lists.departments, 'deptListBody');
    this.renderSimpleList('otherHospital', DataStore.lists.otherHospitals || [], 'otherHospitalListBody');
    this.renderSimpleList('destinationHospital', DataStore.lists.destinationHospitals || [], 'destinationHospitalListBody');
    UI.populateSelect(
      document.getElementById('filterDoctorDept'),
      DataStore.lists.departments,
      I18nManager.t('filterAllDepts')
    );
    this.renderDoctorsList();
  },

  renderDoctorsList() {
    const tbody = document.getElementById('doctorListBody');
    const deptFilter = document.getElementById('filterDoctorDept').value;
    const allDoctors = DataStore.lists.doctors || [];
    const items = deptFilter ? allDoctors.filter((d) => d.departmentId === deptFilter) : allDoctors;

    if (items.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" class="text-center py-4 text-muted">${I18nManager.t('noRecords')}</td></tr>`;
      return;
    }

    tbody.innerHTML = items
      .map((item) => `
        <tr>
          <td class="ps-3 fw-medium">${UI.escapeHtml(item.km)}</td>
          <td>${UI.escapeHtml(item.en)}</td>
          <td><span class="badge text-bg-light border">${UI.escapeHtml(DataStore.getDepartmentLabel(item.departmentId))}</span></td>
          <td class="text-end pe-3 text-nowrap">
            <button type="button" class="btn btn-sm btn-outline-primary me-1" data-action="edit" data-id="${UI.escapeHtml(item.id)}">
              <i class="bi bi-pencil"></i>
            </button>
            <button type="button" class="btn btn-sm btn-outline-danger" data-action="delete" data-id="${UI.escapeHtml(item.id)}">
              <i class="bi bi-trash"></i>
            </button>
          </td>
        </tr>`)
      .join('');
  },

  renderODList() {
    const container = document.getElementById('odListGroup');
    const ods = DataStore.lists.operationalDistricts;
    const keys = Object.keys(ods);

    if (!this.selectedODKey || !ods[this.selectedODKey]) {
      this.selectedODKey = keys[0] || null;
    }

    if (keys.length === 0) {
      container.innerHTML = `<div class="p-3 text-muted small text-center">${I18nManager.t('noRecords')}</div>`;
      return;
    }

    container.innerHTML = keys
      .map((key) => {
        const od = ods[key];
        const activeClass = key === this.selectedODKey ? 'active' : '';
        const count = (od.facilities || []).length;
        const btnClass = key === this.selectedODKey ? 'btn-outline-light' : 'btn-outline-secondary';

        return `
          <div class="list-group-item list-group-item-action d-flex justify-content-between align-items-center ${activeClass}"
               role="button" data-action="select-od" data-key="${UI.escapeHtml(key)}">
            <div class="me-2 text-truncate">
              <div class="fw-semibold text-truncate">${UI.escapeHtml(od[I18nManager.lang] || od.km)}</div>
              <small class="${key === this.selectedODKey ? 'text-white-50' : 'text-muted'}">${UI.escapeHtml(od.en)} (${count})</small>
            </div>
            <div class="btn-group btn-group-sm flex-shrink-0">
              <button type="button" class="btn ${btnClass}" data-action="edit-od" data-key="${UI.escapeHtml(key)}" title="Edit">
                <i class="bi bi-pencil"></i>
              </button>
              <button type="button" class="btn ${btnClass}" data-action="delete-od" data-key="${UI.escapeHtml(key)}" title="Delete">
                <i class="bi bi-trash"></i>
              </button>
            </div>
          </div>`;
      })
      .join('');
  },

  renderFacilityList() {
    const tbody = document.getElementById('facilityListBody');
    const titleEl = document.getElementById('selectedODTitle');
    const btnAddFac = document.getElementById('btnAddFacility');
    const od = this.selectedODKey ? DataStore.lists.operationalDistricts[this.selectedODKey] : null;

    if (!od) {
      titleEl.textContent = I18nManager.t('lblSelectODManage');
      btnAddFac.disabled = true;
      tbody.innerHTML = `<tr><td colspan="3" class="text-center py-4 text-muted">${I18nManager.t('noRecords')}</td></tr>`;
      return;
    }

    titleEl.textContent = `${od[I18nManager.lang] || od.km}`;
    btnAddFac.disabled = false;

    const facilities = od.facilities || [];
    if (facilities.length === 0) {
      tbody.innerHTML = `<tr><td colspan="3" class="text-center py-4 text-muted">${I18nManager.t('noRecords')}</td></tr>`;
      return;
    }

    tbody.innerHTML = facilities
      .map((fac) => `
        <tr>
          <td class="ps-3 fw-medium">${UI.escapeHtml(fac.km)}</td>
          <td>${UI.escapeHtml(fac.en)}</td>
          <td class="text-end pe-3 text-nowrap">
            <button type="button" class="btn btn-sm btn-outline-primary me-1" data-action="edit-facility" data-id="${UI.escapeHtml(fac.id)}">
              <i class="bi bi-pencil"></i>
            </button>
            <button type="button" class="btn btn-sm btn-outline-danger" data-action="delete-facility" data-id="${UI.escapeHtml(fac.id)}">
              <i class="bi bi-trash"></i>
            </button>
          </td>
        </tr>`)
      .join('');
  },

  renderSimpleList(type, items, tbodyId) {
    const tbody = document.getElementById(tbodyId);
    if (!items || items.length === 0) {
      tbody.innerHTML = `<tr><td colspan="3" class="text-center py-4 text-muted">${I18nManager.t('noRecords')}</td></tr>`;
      return;
    }

    tbody.innerHTML = items
      .map((item) => `
        <tr>
          <td class="ps-3 fw-medium">${UI.escapeHtml(item.km)}</td>
          <td>${UI.escapeHtml(item.en)}</td>
          <td class="text-end pe-3 text-nowrap">
            <button type="button" class="btn btn-sm btn-outline-primary me-1" data-action="edit" data-id="${UI.escapeHtml(item.id)}">
              <i class="bi bi-pencil"></i>
            </button>
            <button type="button" class="btn btn-sm btn-outline-danger" data-action="delete" data-id="${UI.escapeHtml(item.id)}">
              <i class="bi bi-trash"></i>
            </button>
          </td>
        </tr>`)
      .join('');
  },

  openAddModal(type) {
    this.editContext = { type, odKey: this.selectedODKey };
    document.getElementById('listItemForm').reset();
    document.getElementById('listItemModalTitle').textContent = this.getModalTitle(type, false);
    this.toggleDoctorDeptField(type === 'doctor');
    if (type === 'doctor') {
      const deptFilter = document.getElementById('filterDoctorDept').value;
      if (deptFilter) document.getElementById('listItemDept').value = deptFilter;
    }
    this.itemModal.show();
  },

  toggleDoctorDeptField(show) {
    const group = document.getElementById('listItemDeptGroup');
    const select = document.getElementById('listItemDept');
    group.classList.toggle('d-none', !show);
    select.required = show;
    if (show) {
      UI.populateSelect(select, DataStore.lists.departments, I18nManager.t('optSelectDept'), false);
    }
  },

  openEditModal(type, id, odKey = null) {
    let item = null;
    if (type === 'od') {
      item = DataStore.lists.operationalDistricts[id];
    } else if (type === 'facility') {
      const od = DataStore.lists.operationalDistricts[odKey];
      item = od ? od.facilities.find((f) => f.id === id) : null;
    } else if (type === 'department') {
      item = DataStore.lists.departments.find((d) => d.id === id);
    } else if (type === 'doctor') {
      item = (DataStore.lists.doctors || []).find((d) => d.id === id);
    } else if (type === 'otherHospital') {
      item = (DataStore.lists.otherHospitals || []).find((h) => h.id === id);
    } else if (type === 'destinationHospital') {
      item = (DataStore.lists.destinationHospitals || []).find((h) => h.id === id);
    }

    if (!item) return;
    this.editContext = { type, id, odKey };
    this.toggleDoctorDeptField(type === 'doctor');
    if (type === 'doctor') {
      document.getElementById('listItemDept').value = item.departmentId || '';
    }
    document.getElementById('listItemKm').value = item.km || '';
    document.getElementById('listItemEn').value = item.en || '';
    document.getElementById('listItemModalTitle').textContent = this.getModalTitle(type, true);
    this.itemModal.show();
  },

  getModalTitle(type, isEdit) {
    const map = {
      od: I18nManager.t('btnAddOD'),
      facility: I18nManager.t('btnAddFacility'),
      department: I18nManager.t('btnAddDept'),
      doctor: I18nManager.t('btnAddDoctor'),
      otherHospital: I18nManager.t('btnAddOtherHospital'),
      destinationHospital: I18nManager.t('btnAddDestinationHospital')
    };
    return (isEdit ? '✎ ' : '+ ') + (map[type] || '');
  },

  async handleModalSubmit(e) {
    e.preventDefault();
    const km = document.getElementById('listItemKm').value.trim();
    const en = document.getElementById('listItemEn').value.trim();
    if (!km || !en) {
      UI.showToast(I18nManager.t('msgRequiredError'), true);
      return;
    }

    const { type, id, odKey } = this.editContext;
    const lists = DataStore.lists;
    const slug = en.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'item';
    const newId = `${slug}_${Date.now().toString(36).slice(-4)}`;

    if (type === 'od') {
      if (id && lists.operationalDistricts[id]) {
        lists.operationalDistricts[id].km = km;
        lists.operationalDistricts[id].en = en;
      } else {
        lists.operationalDistricts[newId] = { km, en, facilities: [] };
        this.selectedODKey = newId;
      }
    } else if (type === 'facility') {
      const od = lists.operationalDistricts[odKey];
      if (!od) return;
      if (id) {
        const fac = od.facilities.find((f) => f.id === id);
        if (fac) {
          fac.km = km;
          fac.en = en;
        }
      } else {
        od.facilities.push({ id: newId, km, en });
      }
    } else if (type === 'department' || type === 'doctor' || type === 'otherHospital' || type === 'destinationHospital') {
      if (type === 'doctor') {
        const departmentId = document.getElementById('listItemDept').value;
        if (!departmentId) {
          UI.showToast(I18nManager.t('msgRequiredError'), true);
          return;
        }
        if (!Array.isArray(lists.doctors)) lists.doctors = [];
        if (id) {
          const item = lists.doctors.find((x) => x.id === id);
          if (item) {
            item.km = km;
            item.en = en;
            item.departmentId = departmentId;
          }
        } else {
          lists.doctors.push({ id: newId, departmentId, km, en });
        }
      } else {
        if (type === 'otherHospital' && !Array.isArray(lists.otherHospitals)) {
          lists.otherHospitals = [];
        }
        if (type === 'destinationHospital' && !Array.isArray(lists.destinationHospitals)) {
          lists.destinationHospitals = [];
        }
        const arr =
          type === 'department'
            ? lists.departments
            : type === 'otherHospital'
              ? lists.otherHospitals
              : lists.destinationHospitals;
        if (id) {
          const item = arr.find((x) => x.id === id);
          if (item) {
            item.km = km;
            item.en = en;
          }
        } else {
          arr.push({ id: newId, km, en });
        }
      }
    }

    await DataStore.saveLists(lists);
    this.itemModal.hide();
    this.renderAll();
    App.refreshReferenceDropdowns();
    UI.showToast(I18nManager.t('msgListUpdated'));
  },

  async handleODListClick(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const key = btn.dataset.key;

    if (action === 'select-od') {
      this.selectedODKey = key;
      this.renderODList();
      this.renderFacilityList();
    } else if (action === 'edit-od') {
      e.stopPropagation();
      this.openEditModal('od', key);
    } else if (action === 'delete-od') {
      e.stopPropagation();
      if (!confirm(I18nManager.t('msgConfirmDelete'))) return;
      delete DataStore.lists.operationalDistricts[key];
      if (this.selectedODKey === key) {
        this.selectedODKey = Object.keys(DataStore.lists.operationalDistricts)[0] || null;
      }
      await DataStore.saveLists(DataStore.lists);
      this.renderAll();
      App.refreshReferenceDropdowns();
      UI.showToast(I18nManager.t('msgListUpdated'));
    }
  },

  async handleFacilityClick(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;

    if (action === 'edit-facility') {
      this.openEditModal('facility', id, this.selectedODKey);
    } else if (action === 'delete-facility') {
      if (!confirm(I18nManager.t('msgConfirmDelete'))) return;
      const od = DataStore.lists.operationalDistricts[this.selectedODKey];
      if (od) {
        od.facilities = od.facilities.filter((f) => f.id !== id);
        await DataStore.saveLists(DataStore.lists);
        this.renderAll();
        App.refreshReferenceDropdowns();
        UI.showToast(I18nManager.t('msgListUpdated'));
      }
    }
  },

  async handleSimpleListClick(e, type) {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;

    if (action === 'edit') {
      this.openEditModal(type, id);
    } else if (action === 'delete') {
      if (!confirm(I18nManager.t('msgConfirmDelete'))) return;
      if (type === 'department') {
        DataStore.lists.departments = DataStore.lists.departments.filter((d) => d.id !== id);
      } else if (type === 'otherHospital') {
        DataStore.lists.otherHospitals = (DataStore.lists.otherHospitals || []).filter((h) => h.id !== id);
      } else if (type === 'destinationHospital') {
        DataStore.lists.destinationHospitals = (DataStore.lists.destinationHospitals || []).filter((h) => h.id !== id);
      } else {
        DataStore.lists.doctors = (DataStore.lists.doctors || []).filter((d) => d.id !== id);
      }
      await DataStore.saveLists(DataStore.lists);
      this.renderAll();
      App.refreshReferenceDropdowns();
      UI.showToast(I18nManager.t('msgListUpdated'));
    }
  },

  async resetToDefaults() {
    if (!confirm(I18nManager.t('msgConfirmResetLists'))) return;
    await DataStore.resetLists();
    this.selectedODKey = Object.keys(DataStore.lists.operationalDistricts)[0] || null;
    this.renderAll();
    App.refreshReferenceDropdowns();
    UI.showToast(I18nManager.t('msgListUpdated'));
  }
};
