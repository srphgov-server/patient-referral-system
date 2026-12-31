/**
 * Reusable UI Helpers & Component Renderers
 */

const UI = {
  toastInstance: null,

  initToast() {
    this.toastInstance = new bootstrap.Toast(document.getElementById('appToast'), { delay: 3000 });
  },

  showLoading(show) {
    document.getElementById('loadingOverlay').classList.toggle('show', show);
  },

  showToast(message, isError = false) {
    const toastEl = document.getElementById('appToast');
    const bodyEl = document.getElementById('appToastBody');
    toastEl.className = `toast align-items-center border-0 ${isError ? 'text-bg-danger' : 'text-bg-success'}`;
    bodyEl.textContent = message;
    this.toastInstance.show();
  },

  escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  populateSelect(selectEl, items, placeholderText, preserveValue = true) {
    const prev = preserveValue ? selectEl.value : '';
    const lang = I18nManager.lang;
    const options = [`<option value="">${this.escapeHtml(placeholderText)}</option>`];

    items.forEach((item) => {
      options.push(`<option value="${this.escapeHtml(item.id)}">${this.escapeHtml(item[lang] || item.km || item.en)}</option>`);
    });

    selectEl.innerHTML = options.join('');
    if (prev && items.some((i) => i.id === prev)) {
      selectEl.value = prev;
    }
  },

  renderReferralTypeBadge(type) {
    return type === 'feedback'
      ? `<span class="badge rounded-pill badge-feedback">${this.escapeHtml(I18nManager.t('optFeedback'))}</span>`
      : `<span class="badge rounded-pill badge-outgoing">${this.escapeHtml(I18nManager.t('optOutgoing'))}</span>`;
  },

  renderReferralDates(rec) {
    if (rec.referralType === 'feedback') {
      return `
        <div class="small"><span class="text-muted">${I18nManager.t('inDateShort')}:</span> ${this.escapeHtml(rec.referralInDate)}</div>
        <div class="small"><span class="text-muted">${I18nManager.t('outDateShort')}:</span> ${this.escapeHtml(rec.dischargeDate)}</div>
      `;
    }
    const inHtml = rec.referralInDate
      ? `<div class="small"><span class="text-muted">${I18nManager.t('inDateShort')}:</span> ${this.escapeHtml(rec.referralInDate)}</div>`
      : '';
    return `${inHtml}<div class="small"><span class="text-muted">${I18nManager.t('outDateShort')}:</span> ${this.escapeHtml(rec.referralOutDate)}</div>`;
  },

  renderRecordRow(rec, compact = false, rowNumber = null) {
    const genderText = rec.gender === 'male' ? I18nManager.t('optMale') : I18nManager.t('optFemale');
    const canEdit = typeof AuthManager === 'undefined' || AuthManager.hasPermission('referrals:edit');
    const canDelete = typeof AuthManager === 'undefined' || AuthManager.hasPermission('referrals:delete');

    const editBtn = canEdit
      ? `<button class="btn btn-sm btn-outline-primary me-1" data-action="edit" data-id="${this.escapeHtml(rec.id)}" title="Edit"><i class="bi bi-pencil"></i></button>`
      : '';
    const deleteBtn = canDelete
      ? `<button class="btn btn-sm btn-outline-danger" data-action="delete" data-id="${this.escapeHtml(rec.id)}" title="Delete"><i class="bi bi-trash"></i></button>`
      : '';

    const actionButtons = compact
      ? `<button class="btn btn-sm btn-outline-info" data-action="view" data-id="${this.escapeHtml(rec.id)}" title="View"><i class="bi bi-eye"></i></button>`
      : `<button class="btn btn-sm btn-outline-info me-1" data-action="view" data-id="${this.escapeHtml(rec.id)}" title="View"><i class="bi bi-eye"></i></button>${editBtn}${deleteBtn}`;

    if (compact) {
      return `
        <tr>
          <td class="ps-3 fw-semibold text-primary">${this.escapeHtml(rec.id)}</td>
          <td class="fw-semibold">${this.escapeHtml(rec.patientName)}</td>
          <td>${this.renderReferralTypeBadge(rec.referralType)}</td>
          <td class="small">${this.escapeHtml(DataStore.getFacilityDisplay(rec))}</td>
          <td>${this.renderReferralDates(rec)}</td>
          <td class="text-end pe-3">${actionButtons}</td>
        </tr>`;
    }

    const dateIn = rec.referralInDate || '-';
    const dateOut = rec.referralType === 'feedback' ? (rec.dischargeDate || '-') : (rec.referralOutDate || '-');

    const noCell = rowNumber !== null ? `<td class="ps-3 text-muted fw-semibold">${rowNumber}</td>` : '';
    const idClass = rowNumber !== null ? 'fw-semibold text-primary' : 'ps-3 fw-semibold text-primary';

    return `
      <tr>
        ${noCell}
        <td class="${idClass}">${this.escapeHtml(rec.id)}</td>
        <td class="fw-semibold">${this.escapeHtml(rec.patientName)}</td>
        <td>${this.escapeHtml(genderText)} / ${this.escapeHtml(String(rec.age))}</td>
        <td>${this.escapeHtml(DataStore.getDepartmentLabel(rec.department))}</td>
        <td>${this.renderReferralTypeBadge(rec.referralType)}</td>
        <td class="small">${this.escapeHtml(DataStore.getSourceDisplay(rec))}</td>
        <td class="small">${this.escapeHtml(DataStore.getDestinationDisplay(rec))}</td>
        <td class="small">${this.escapeHtml(DataStore.getOtherHospitalDisplay(rec))}</td>
        <td class="small text-nowrap">${this.escapeHtml(dateIn)}</td>
        <td class="small text-nowrap">${this.escapeHtml(dateOut)}</td>
        <td>${this.escapeHtml(DataStore.getDiagnosisLabel(rec))}</td>
        <td>${this.escapeHtml(DataStore.getDoctorLabel(rec.referringDoctor))}</td>
        <td class="text-end pe-3 text-nowrap">${actionButtons}</td>
      </tr>`;
  },

  debounce(fn, delay = 200) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  },

  formatLocalDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  getDateRange(range) {
    const now = new Date();
    if (range === 'today') {
      const today = this.formatLocalDate(now);
      return { from: today, to: today };
    }
    if (range === 'month') {
      return {
        from: this.formatLocalDate(new Date(now.getFullYear(), now.getMonth(), 1)),
        to: this.formatLocalDate(new Date(now.getFullYear(), now.getMonth() + 1, 0))
      };
    }
    if (range === 'year') {
      return {
        from: `${now.getFullYear()}-01-01`,
        to: `${now.getFullYear()}-12-31`
      };
    }
    return { from: '', to: '' };
  },

  bindQuickDateControls(groupId, fromId, toId, onChange) {
    const group = document.getElementById(groupId);
    const fromEl = document.getElementById(fromId);
    const toEl = document.getElementById(toId);

    const onManual = () => {
      group.querySelectorAll('[data-quick-date]').forEach((b) => b.classList.remove('active'));
      onChange();
    };
    fromEl.addEventListener('change', onManual);
    toEl.addEventListener('change', onManual);

    group.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-quick-date]');
      if (!btn) return;
      const range = btn.dataset.quickDate;
      const { from, to } = this.getDateRange(range);
      fromEl.value = from;
      toEl.value = to;
      group.querySelectorAll('[data-quick-date]').forEach((b) => {
        b.classList.toggle('active', b.dataset.quickDate === range);
      });
      onChange();
    });
  },

  renderProgressRow(label, count, pct, barClass = 'bg-primary') {
    return `
      <div class="mb-3">
        <div class="d-flex justify-content-between small mb-1">
          <span class="fw-medium text-truncate me-2">${this.escapeHtml(label)}</span>
          <span class="fw-bold text-dark">${count} <span class="text-muted fw-normal">(${pct}%)</span></span>
        </div>
        <div class="progress" style="height: 8px;">
          <div class="progress-bar ${barClass}" role="progressbar" style="width: ${pct}%"></div>
        </div>
      </div>`;
  },

  downloadCSV(filenamePrefix, headers, dataRows) {
    const csvLines = [headers.join(',')];
    dataRows.forEach((row) => {
      csvLines.push(row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','));
    });
    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filenamePrefix}-${this.formatLocalDate(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
};
