/**
 * Authentication & Role-Based Access Control (RBAC) + Users & Roles Management
 */

const AuthManager = {
  currentUser: null,
  loginModal: null,

  init() {
    this.loginModal = new bootstrap.Modal(document.getElementById('loginModal'));
    document.getElementById('loginForm').addEventListener('submit', (e) => this.handleLoginSubmit(e));
    document.getElementById('btnLogout').addEventListener('click', () => this.logout());

    // Clear any legacy persistent session from older versions
    try {
      localStorage.removeItem(APP_CONFIG.STORAGE_KEYS.SESSION);
    } catch {
      // Ignore storage errors
    }

    this.restoreSession();
  },

  restoreSession() {
    try {
      const raw = sessionStorage.getItem(APP_CONFIG.STORAGE_KEYS.SESSION);
      if (raw) {
        const { userId } = JSON.parse(raw);
        const user = (DataStore.usersData.users || []).find((u) => u.id === userId && u.status === 'active');
        if (user) {
          this.currentUser = user;
          this.updateUserUI();
          return;
        }
      }
    } catch {
      // Ignore invalid or blocked sessionStorage
    }
    this.currentUser = null;
    this.updateUserUI();
    this.showLogin();
  },

  showLogin() {
    document.getElementById('loginForm').reset();
    document.getElementById('loginErrorAlert').classList.add('d-none');
    this.loginModal.show();
  },

  handleLoginSubmit(e) {
    e.preventDefault();
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    this.attemptLogin(username, password);
  },

  async attemptLogin(username, password) {
    const errEl = document.getElementById('loginErrorAlert');
    const hash = DataStore.hashPassword(password);
    const findUser = () =>
      (DataStore.usersData.users || []).find(
        (u) => u.username.toLowerCase() === username.toLowerCase() && u.passwordHash === hash && u.status === 'active'
      );

    let user = findUser();
    // If not found locally and Google Sheet is connected, sync latest users across browsers
    if (!user && DataStore.gasUrl) {
      await DataStore.syncUsersDataFromRemote();
      user = findUser();
    }

    if (!user) {
      errEl.textContent = I18nManager.t('msgLoginFailed');
      errEl.classList.remove('d-none');
      return;
    }

    errEl.classList.add('d-none');
    this.currentUser = user;
    try {
      sessionStorage.setItem(APP_CONFIG.STORAGE_KEYS.SESSION, JSON.stringify({ userId: user.id }));
    } catch {
      // Keep in-memory session if sessionStorage is restricted
    }
    this.loginModal.hide();
    this.updateUserUI();
    App.onAuthChanged();
    UI.showToast(I18nManager.t('msgLoginSuccess'));
  },

  logout() {
    this.currentUser = null;
    try {
      sessionStorage.removeItem(APP_CONFIG.STORAGE_KEYS.SESSION);
      localStorage.removeItem(APP_CONFIG.STORAGE_KEYS.SESSION);
    } catch {
      // Ignore storage errors
    }
    this.updateUserUI();
    this.showLogin();
    UI.showToast(I18nManager.t('msgLogoutSuccess'));
  },

  hasPermission(perm) {
    if (!this.currentUser || this.currentUser.status !== 'active') return false;
    const role = DataStore.getRoleById(this.currentUser.roleId);
    if (!role || !Array.isArray(role.permissions)) return false;
    return role.permissions.includes(perm);
  },

  updateUserUI() {
    const nameEl = document.getElementById('sidebarUserName');
    const roleEl = document.getElementById('sidebarUserRole');
    const logoutBtn = document.getElementById('btnLogout');

    if (this.currentUser) {
      const role = DataStore.getRoleById(this.currentUser.roleId);
      nameEl.textContent = this.currentUser.fullName;
      roleEl.textContent = role ? (role[I18nManager.lang] || role.en) : this.currentUser.roleId;
      logoutBtn.classList.remove('d-none');
    } else {
      nameEl.textContent = '-';
      roleEl.textContent = '-';
      logoutBtn.classList.add('d-none');
    }

    // Enforce RBAC on sidebar links & action buttons
    const canLists = this.hasPermission('lists:manage');
    const canUsers = this.hasPermission('users:manage');
    const canSettings = this.hasPermission('settings:manage');
    const canCreate = this.hasPermission('referrals:create');
    const canExport = this.hasPermission('referrals:export');

    document.querySelector('.sidebar-link[data-view="lists"]').classList.toggle('d-none', !canLists);
    document.querySelector('.sidebar-link[data-view="users"]').classList.toggle('d-none', !canUsers);
    document.getElementById('navSettingsBtn').classList.toggle('d-none', !canSettings);
    document.getElementById('btnTopbarAddNew').classList.toggle('d-none', !canCreate);
    document.getElementById('btnExportCsv').classList.toggle('d-none', !canExport);
  }
};

const UserRoleManager = {
  userModal: null,
  roleModal: null,
  editingUserId: null,
  editingRoleId: null,

  init() {
    this.userModal = new bootstrap.Modal(document.getElementById('userModal'));
    this.roleModal = new bootstrap.Modal(document.getElementById('roleModal'));

    document.getElementById('userForm').addEventListener('submit', (e) => this.handleUserSubmit(e));
    document.getElementById('roleForm').addEventListener('submit', (e) => this.handleRoleSubmit(e));

    document.getElementById('searchUserInput').addEventListener('input', UI.debounce(() => this.renderUsersTable(), 200));
    document.getElementById('filterUserRole').addEventListener('change', () => this.renderUsersTable());
    document.getElementById('filterUserStatus').addEventListener('change', () => this.renderUsersTable());

    document.getElementById('usersTableBody').addEventListener('click', (e) => this.handleUserTableAction(e));
    document.getElementById('rolesTableBody').addEventListener('click', (e) => this.handleRoleTableAction(e));
  },

  renderAll() {
    this.populateRoleFilter();
    this.renderUsersTable();
    this.renderRolesTable();
  },

  populateRoleFilter() {
    const filterSelect = document.getElementById('filterUserRole');
    const roles = (DataStore.usersData.roles || []).map((r) => ({ id: r.id, km: r.km, en: r.en }));
    UI.populateSelect(filterSelect, roles, I18nManager.t('filterAllRoles'));
  },

  renderUsersTable() {
    const tbody = document.getElementById('usersTableBody');
    const q = document.getElementById('searchUserInput').value.trim().toLowerCase();
    const roleFilter = document.getElementById('filterUserRole').value;
    const statusFilter = document.getElementById('filterUserStatus').value;

    const users = (DataStore.usersData.users || []).filter((u) => {
      if (roleFilter && u.roleId !== roleFilter) return false;
      if (statusFilter && u.status !== statusFilter) return false;
      if (q) {
        const hay = `${u.fullName} ${u.username}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (users.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-muted">${I18nManager.t('noRecords')}</td></tr>`;
      return;
    }

    tbody.innerHTML = users
      .map((u) => {
        const role = DataStore.getRoleById(u.roleId);
        const roleLabel = role ? (role[I18nManager.lang] || role.en) : u.roleId;
        const deptLabel = u.departmentId ? DataStore.getDepartmentLabel(u.departmentId) : '-';
        const statusBadge =
          u.status === 'active'
            ? `<span class="badge rounded-pill badge-feedback">${I18nManager.t('statusActive')}</span>`
            : `<span class="badge rounded-pill text-bg-secondary">${I18nManager.t('statusInactive')}</span>`;

        return `
          <tr>
            <td class="ps-3 fw-semibold">${UI.escapeHtml(u.fullName)}</td>
            <td><code>${UI.escapeHtml(u.username)}</code></td>
            <td><span class="badge text-bg-primary bg-opacity-10 text-primary border border-primary-subtle">${UI.escapeHtml(roleLabel)}</span></td>
            <td class="small">${UI.escapeHtml(deptLabel)}</td>
            <td>${statusBadge}</td>
            <td class="text-end pe-3 text-nowrap">
              <button type="button" class="btn btn-sm btn-outline-primary me-1" data-action="edit-user" data-id="${UI.escapeHtml(u.id)}" title="Edit">
                <i class="bi bi-pencil"></i>
              </button>
              <button type="button" class="btn btn-sm btn-outline-danger" data-action="delete-user" data-id="${UI.escapeHtml(u.id)}" title="Delete">
                <i class="bi bi-trash"></i>
              </button>
            </td>
          </tr>`;
      })
      .join('');
  },

  renderRolesTable() {
    const tbody = document.getElementById('rolesTableBody');
    const roles = DataStore.usersData.roles || [];
    const users = DataStore.usersData.users || [];

    if (roles.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-muted">${I18nManager.t('noRecords')}</td></tr>`;
      return;
    }

    tbody.innerHTML = roles
      .map((r) => {
        const userCount = users.filter((u) => u.roleId === r.id).length;
        const permBadges = (r.permissions || [])
          .map((pid) => {
            const pObj = ALL_PERMISSIONS.find((p) => p.id === pid);
            const label = pObj ? (pObj[I18nManager.lang] || pObj.en) : pid;
            return `<span class="badge text-bg-light border me-1 mb-1">${UI.escapeHtml(label)}</span>`;
          })
          .join('');

        return `
          <tr>
            <td class="ps-3 fw-semibold">${UI.escapeHtml(r.km)}</td>
            <td>${UI.escapeHtml(r.en)}</td>
            <td>${permBadges || '-'}</td>
            <td><span class="badge rounded-pill text-bg-secondary">${userCount}</span></td>
            <td class="text-end pe-3 text-nowrap">
              <button type="button" class="btn btn-sm btn-outline-primary me-1" data-action="edit-role" data-id="${UI.escapeHtml(r.id)}" title="Edit">
                <i class="bi bi-pencil"></i>
              </button>
              ${
                r.id === 'admin'
                  ? ''
                  : `<button type="button" class="btn btn-sm btn-outline-danger" data-action="delete-role" data-id="${UI.escapeHtml(r.id)}" title="Delete">
                       <i class="bi bi-trash"></i>
                     </button>`
              }
            </td>
          </tr>`;
      })
      .join('');
  },

  /* ===========================
     USER MODAL & CRUD
     =========================== */
  openAddUserModal() {
    this.editingUserId = null;
    document.getElementById('userForm').reset();
    document.getElementById('userModalTitle').textContent = I18nManager.t('modalAddUser');
    document.getElementById('userPassword').required = true;
    document.getElementById('userPasswordHint').classList.add('d-none');
    document.getElementById('userStatus').value = 'active';
    this.populateUserFormDropdowns();
    this.userModal.show();
  },

  openEditUserModal(id) {
    const user = (DataStore.usersData.users || []).find((u) => u.id === id);
    if (!user) return;

    this.editingUserId = id;
    document.getElementById('userForm').reset();
    document.getElementById('userModalTitle').textContent = I18nManager.t('modalEditUser');
    document.getElementById('userPassword').required = false;
    document.getElementById('userPasswordHint').classList.remove('d-none');

    this.populateUserFormDropdowns();
    document.getElementById('userFullName').value = user.fullName || '';
    document.getElementById('userUsername').value = user.username || '';
    document.getElementById('userRole').value = user.roleId || '';
    document.getElementById('userDepartment').value = user.departmentId || '';
    document.getElementById('userStatus').value = user.status || 'active';

    this.userModal.show();
  },

  populateUserFormDropdowns() {
    const roles = (DataStore.usersData.roles || []).map((r) => ({ id: r.id, km: r.km, en: r.en }));
    UI.populateSelect(document.getElementById('userRole'), roles, `-- ${I18nManager.t('lblRole')} --`, false);
    UI.populateSelect(document.getElementById('userDepartment'), DataStore.lists.departments, I18nManager.t('optSelectDept'), false);
  },

  async handleUserSubmit(e) {
    e.preventDefault();
    const fullName = document.getElementById('userFullName').value.trim();
    const username = document.getElementById('userUsername').value.trim();
    const password = document.getElementById('userPassword').value;
    const roleId = document.getElementById('userRole').value;
    const departmentId = document.getElementById('userDepartment').value;
    const status = document.getElementById('userStatus').value;

    if (!fullName || !username || !roleId || (!this.editingUserId && !password)) {
      UI.showToast(I18nManager.t('msgRequiredError'), true);
      return;
    }

    const users = DataStore.usersData.users;
    const duplicate = users.some(
      (u) => u.username.toLowerCase() === username.toLowerCase() && u.id !== this.editingUserId
    );
    if (duplicate) {
      UI.showToast(I18nManager.t('msgUsernameExists'), true);
      return;
    }

    if (this.editingUserId) {
      const target = users.find((u) => u.id === this.editingUserId);
      if (!target) return;

      // Prevent deactivating or demoting the last active Admin
      const wouldLoseAdmin = target.roleId === 'admin' && (roleId !== 'admin' || status !== 'active');
      if (wouldLoseAdmin && this.countActiveAdmins(target.id) === 0) {
        UI.showToast(I18nManager.t('msgCannotDisableLastAdmin'), true);
        return;
      }

      target.fullName = fullName;
      target.username = username;
      target.roleId = roleId;
      target.departmentId = departmentId;
      target.status = status;
      if (password) {
        target.passwordHash = DataStore.hashPassword(password);
      }
    } else {
      users.push({
        id: 'usr_' + Date.now().toString(36),
        fullName,
        username,
        passwordHash: DataStore.hashPassword(password),
        roleId,
        departmentId,
        status,
        createdAt: new Date().toISOString()
      });
    }

    await DataStore.saveUsersData(DataStore.usersData);
    this.userModal.hide();
    this.renderAll();

    // Refresh current session UI if editing self
    if (AuthManager.currentUser && AuthManager.currentUser.id === this.editingUserId) {
      AuthManager.restoreSession();
      App.onAuthChanged();
    }
    UI.showToast(I18nManager.t('msgUserSaved'));
  },

  countActiveAdmins(excludeUserId = null) {
    return (DataStore.usersData.users || []).filter(
      (u) => u.id !== excludeUserId && u.roleId === 'admin' && u.status === 'active'
    ).length;
  },

  async handleUserTableAction(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;

    if (action === 'edit-user') {
      this.openEditUserModal(id);
    } else if (action === 'delete-user') {
      if (AuthManager.currentUser && AuthManager.currentUser.id === id) {
        UI.showToast(I18nManager.t('msgCannotDeleteSelf'), true);
        return;
      }
      const target = (DataStore.usersData.users || []).find((u) => u.id === id);
      if (target && target.roleId === 'admin' && target.status === 'active' && this.countActiveAdmins(id) === 0) {
        UI.showToast(I18nManager.t('msgCannotDisableLastAdmin'), true);
        return;
      }
      if (!confirm(I18nManager.t('msgConfirmDelete'))) return;

      DataStore.usersData.users = DataStore.usersData.users.filter((u) => u.id !== id);
      await DataStore.saveUsersData(DataStore.usersData);
      this.renderAll();
      UI.showToast(I18nManager.t('msgDeleted'));
    }
  },

  /* ===========================
     ROLE MODAL & CRUD
     =========================== */
  renderPermissionCheckboxes(selected = []) {
    const container = document.getElementById('rolePermissionsContainer');
    container.innerHTML = ALL_PERMISSIONS.map((p) => {
      const checked = selected.includes(p.id) ? 'checked' : '';
      const disabled = this.editingRoleId === 'admin' && p.id === 'users:manage' ? 'disabled' : '';
      return `
        <div class="col-12 col-sm-6">
          <div class="form-check">
            <input class="form-check-input role-perm-check" type="checkbox" value="${UI.escapeHtml(p.id)}" id="perm_${UI.escapeHtml(p.id)}" ${checked} ${disabled}>
            <label class="form-check-label small" for="perm_${UI.escapeHtml(p.id)}">
              ${UI.escapeHtml(p[I18nManager.lang] || p.en)}
            </label>
          </div>
        </div>`;
    }).join('');
  },

  openAddRoleModal() {
    this.editingRoleId = null;
    document.getElementById('roleForm').reset();
    document.getElementById('roleModalTitle').textContent = I18nManager.t('modalAddRole');
    this.renderPermissionCheckboxes(['referrals:view']);
    this.roleModal.show();
  },

  openEditRoleModal(id) {
    const role = DataStore.getRoleById(id);
    if (!role) return;

    this.editingRoleId = id;
    document.getElementById('roleForm').reset();
    document.getElementById('roleModalTitle').textContent = I18nManager.t('modalEditRole');
    document.getElementById('roleNameKm').value = role.km || '';
    document.getElementById('roleNameEn').value = role.en || '';
    this.renderPermissionCheckboxes(role.permissions || []);
    this.roleModal.show();
  },

  async handleRoleSubmit(e) {
    e.preventDefault();
    const km = document.getElementById('roleNameKm').value.trim();
    const en = document.getElementById('roleNameEn').value.trim();
    if (!km || !en) {
      UI.showToast(I18nManager.t('msgRequiredError'), true);
      return;
    }

    const permissions = Array.from(document.querySelectorAll('.role-perm-check:checked')).map((el) => el.value);
    if (this.editingRoleId === 'admin' && !permissions.includes('users:manage')) {
      permissions.push('users:manage');
    }

    const roles = DataStore.usersData.roles;
    if (this.editingRoleId) {
      const role = roles.find((r) => r.id === this.editingRoleId);
      if (role) {
        role.km = km;
        role.en = en;
        role.permissions = permissions;
      }
    } else {
      const slug = en.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'role';
      roles.push({
        id: `${slug}_${Date.now().toString(36).slice(-4)}`,
        km,
        en,
        isSystem: false,
        permissions
      });
    }

    await DataStore.saveUsersData(DataStore.usersData);
    this.roleModal.hide();
    this.renderAll();
    AuthManager.updateUserUI();
    App.onAuthChanged();
    UI.showToast(I18nManager.t('msgRoleSaved'));
  },

  async handleRoleTableAction(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;

    if (action === 'edit-role') {
      this.openEditRoleModal(id);
    } else if (action === 'delete-role') {
      if (id === 'admin') {
        UI.showToast(I18nManager.t('msgCannotDeleteAdminRole'), true);
        return;
      }
      const inUse = (DataStore.usersData.users || []).some((u) => u.roleId === id);
      if (inUse) {
        UI.showToast(I18nManager.t('msgRoleInUse'), true);
        return;
      }
      if (!confirm(I18nManager.t('msgConfirmDelete'))) return;

      DataStore.usersData.roles = DataStore.usersData.roles.filter((r) => r.id !== id);
      await DataStore.saveUsersData(DataStore.usersData);
      this.renderAll();
      UI.showToast(I18nManager.t('msgDeleted'));
    }
  }
};
