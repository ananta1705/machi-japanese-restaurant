/**
 * MACHI Japanese Restaurant: Admin Menu & Orders Script (JWT Authenticated)
 * Uses window.MACHI_API_BASE (from config.js) with native Fetch API.
 */
(function () {
  'use strict';

  const API_ROOT =
    window.MACHI_API_BASE ||
    `http://${window.location.hostname === '127.0.0.1' ? '127.0.0.1' : 'localhost'}:3000`;
  const MENUS_URL = `${API_ROOT}/menus`;
  const ORDERS_URL = `${API_ROOT}/orders`;
  const AUTH_URL = `${API_ROOT}/auth`;
  const AI_DRAFT_URL = `${API_ROOT}/ai/menu-draft`;
  const TOKEN_KEY = 'machi_admin_token';

  const state = {
    token: sessionStorage.getItem(TOKEN_KEY) || '',
    user: null,
    activeTab: 'menus',
    menus: [],
    orders: [],
    editingId: null,
    deletingId: null,
    selectedCategory: 'ALL',
    searchQuery: '',
    isLoading: false,
    isSubmitting: false,
  };

  const els = {
    apiStatus: document.getElementById('api-status-badge'),
    swaggerLink: document.getElementById('nav-swagger-link'),
    userBadge: document.getElementById('admin-user-badge'),
    btnLogout: document.getElementById('btn-admin-logout'),

    loginSection: document.getElementById('admin-login-section'),
    loginForm: document.getElementById('admin-login-form'),
    loginEmail: document.getElementById('login-email'),
    loginPassword: document.getElementById('login-password'),
    loginError: document.getElementById('login-error-box'),
    btnLoginSubmit: document.getElementById('btn-login-submit'),

    workspace: document.getElementById('admin-workspace'),
    tabBtnMenus: document.getElementById('tab-btn-menus'),
    tabBtnOrders: document.getElementById('tab-btn-orders'),
    tabPanelMenus: document.getElementById('tab-panel-menus'),
    tabPanelOrders: document.getElementById('tab-panel-orders'),

    statTotal: document.getElementById('stat-total-menus'),
    statAvailable: document.getElementById('stat-available-menus'),
    statCategories: document.getElementById('stat-categories-count'),

    form: document.getElementById('menu-form'),
    formTitle: document.getElementById('form-mode-title'),
    formSubtitle: document.getElementById('form-mode-subtitle'),
    formErrorBox: document.getElementById('form-error-box'),
    formErrorTitle: document.getElementById('form-error-title'),
    formErrorList: document.getElementById('form-error-list'),

    aiDraftInput: document.getElementById('ai-draft-input'),
    btnGenerateAiDraft: document.getElementById('btn-generate-ai-draft'),
    btnAiSamplePrompt: document.getElementById('btn-ai-sample-prompt'),
    aiDraftError: document.getElementById('ai-draft-error'),
    aiDraftNotice: document.getElementById('ai-draft-notice'),

    inputName: document.getElementById('menu-name'),
    inputDescription: document.getElementById('menu-description'),
    inputPrice: document.getElementById('menu-price'),
    inputCategory: document.getElementById('menu-category'),
    inputImageUrl: document.getElementById('menu-image-url'),
    inputAvailable: document.getElementById('menu-available'),
    btnSubmit: document.getElementById('btn-submit-menu'),
    btnCancelEdit: document.getElementById('btn-cancel-edit'),

    filterCategory: document.getElementById('filter-category'),
    searchInput: document.getElementById('search-menu'),
    btnRefresh: document.getElementById('btn-refresh-menus'),

    listLoading: document.getElementById('list-loading-state'),
    listError: document.getElementById('list-error-state'),
    listErrorText: document.getElementById('list-error-text'),
    btnRetryLoad: document.getElementById('btn-retry-load'),
    listEmpty: document.getElementById('list-empty-state'),
    menuList: document.getElementById('admin-menu-list'),
    resultCount: document.getElementById('list-result-count'),

    btnRefreshOrders: document.getElementById('btn-refresh-orders'),
    ordersCount: document.getElementById('orders-result-count'),
    ordersLoading: document.getElementById('orders-loading-state'),
    ordersError: document.getElementById('orders-error-state'),
    ordersEmpty: document.getElementById('orders-empty-state'),
    ordersList: document.getElementById('admin-orders-list'),

    toastRegion: document.getElementById('admin-toast-region'),
    deleteDialog: document.getElementById('delete-confirm-dialog'),
    deleteTargetName: document.getElementById('delete-target-name'),
    btnConfirmDelete: document.getElementById('btn-confirm-delete'),
    btnCancelDelete: document.getElementById('btn-cancel-delete'),
  };

  if (els.swaggerLink) {
    els.swaggerLink.href = `${API_ROOT}/api-docs`;
  }

  const localSeedHint = document.getElementById('local-seed-hint');
  if (localSeedHint && window.MACHI_IS_LOCAL === false) {
    localSeedHint.classList.add('hidden');
  }

  function authHeaders(extra = {}) {
    const headers = { Accept: 'application/json', ...extra };
    if (state.token) {
      headers.Authorization = `Bearer ${state.token}`;
    }
    return headers;
  }

  function formatRupiah(amount) {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(Number(amount) || 0);
  }

  function formatDate(isoString) {
    if (!isoString) return '-';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '-';
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }

  function escapeHtml(value) {
    const div = document.createElement('div');
    div.textContent = String(value ?? '');
    return div.innerHTML;
  }

  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    const typeClass =
      type === 'error'
        ? 'admin-toast-error'
        : type === 'info'
          ? 'admin-toast-info'
          : 'admin-toast-success';
    const label =
      type === 'error' ? 'Gagal' : type === 'info' ? 'Info' : 'Berhasil';
    toast.className = `admin-toast ${typeClass} flex items-start justify-between gap-3`;
    toast.setAttribute('role', 'status');
    toast.innerHTML = `
      <div>
        <strong class="font-heading font-extrabold uppercase text-[11px] tracking-wider block">${label}</strong>
        <span>${escapeHtml(message)}</span>
      </div>
      <button type="button" class="font-bold px-2 py-0.5 rounded hover:bg-black/10" aria-label="Tutup notifikasi">✕</button>
    `;
    toast.querySelector('button').addEventListener('click', () => toast.remove());
    els.toastRegion.appendChild(toast);
    setTimeout(() => {
      if (toast.isConnected) toast.remove();
    }, 4500);
  }

  function setApiStatus(connected, text) {
    if (!els.apiStatus) return;
    if (connected) {
      els.apiStatus.className = 'admin-badge admin-badge-available';
      els.apiStatus.textContent = text || 'API Terhubung';
    } else {
      els.apiStatus.className = 'admin-badge admin-badge-unavailable';
      els.apiStatus.textContent = text || 'API Tidak Terjangkau';
    }
  }

  function setAuthenticatedView(user) {
    state.user = user;
    const isAuth = Boolean(user && state.token);
    els.loginSection.classList.toggle('hidden', isAuth);
    els.workspace.classList.toggle('hidden', !isAuth);
    els.userBadge.classList.toggle('hidden', !isAuth);
    els.btnLogout.classList.toggle('hidden', !isAuth);
    if (isAuth) {
      els.userBadge.textContent = `${user.name} (${user.role})`;
    }
  }

  function handleUnauthorized(message) {
    state.token = '';
    sessionStorage.removeItem(TOKEN_KEY);
    setAuthenticatedView(null);
    if (message) {
      els.loginError.textContent = message;
      els.loginError.classList.remove('hidden');
    }
  }

  function clearFormErrors() {
    els.formErrorBox.classList.add('hidden');
    els.formErrorTitle.textContent = '';
    els.formErrorList.innerHTML = '';
  }

  function clearAiFeedback() {
    if (els.aiDraftError) {
      els.aiDraftError.classList.add('hidden');
      els.aiDraftError.innerHTML = '';
    }
    if (els.aiDraftNotice) {
      els.aiDraftNotice.classList.add('hidden');
      els.aiDraftNotice.innerHTML = '';
    }
  }

  function showAiError(title, messages) {
    if (!els.aiDraftError) return;
    const list = Array.isArray(messages) ? messages : [messages];
    const itemsHtml = list.map((msg) => `<li>${escapeHtml(msg)}</li>`).join('');
    els.aiDraftError.innerHTML = `
      <strong class="font-heading font-extrabold block mb-1 uppercase">${escapeHtml(title)}</strong>
      <ul class="list-disc pl-4 space-y-0.5">${itemsHtml}</ul>
    `;
    els.aiDraftError.classList.remove('hidden');
  }

  function showAiDraftNotice(data) {
    if (!els.aiDraftNotice) return;
    const warnings = Array.isArray(data.warnings) ? data.warnings : [];
    const warningsHtml =
      warnings.length > 0
        ? `
          <div class="mt-2 pt-2 border-t border-[#2E5E24]/25">
            <strong class="block font-bold mb-1">Catatan normalisasi output:</strong>
            <ul class="list-disc pl-4 space-y-0.5">
              ${warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}
            </ul>
          </div>
        `
        : '';
    const providerLabel = String(data.provider || 'ai').toUpperCase();
    const modelLabel = data.model ? ` (${data.model})` : '';

    els.aiDraftNotice.innerHTML = `
      <strong class="font-heading font-extrabold block mb-1 uppercase">Draf AI Siap Ditinjau (${escapeHtml(providerLabel + modelLabel)})</strong>
      <p>Hasil di form bawah hanya <strong>draf</strong> dan <strong>belum tersimpan</strong> ke PostgreSQL. Periksa setiap field, lalu tekan <strong>Tambah Menu (POST)</strong> untuk menyimpan.</p>
      ${warningsHtml}
    `;
    els.aiDraftNotice.classList.remove('hidden');
  }

  async function generateAiDraft() {
    if (!els.aiDraftInput || !els.btnGenerateAiDraft) return;
    clearAiFeedback();

    const rawText = els.aiDraftInput.value.trim();
    if (rawText.length < 5) {
      showAiError('Validasi Input AI', [
        'Masukkan teks ide menu minimal 5 karakter sebelum meminta draf AI.',
      ]);
      els.aiDraftInput.focus();
      return;
    }

    els.btnGenerateAiDraft.disabled = true;
    els.btnGenerateAiDraft.textContent = 'Menyusun Draf AI...';

    try {
      const response = await fetch(AI_DRAFT_URL, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ rawText }),
      });

      if (!response.ok) {
        const err = await parseApiError(response);
        if (err.status === 401) {
          handleUnauthorized('Sesi berakhir. Silakan login kembali.');
          return;
        }
        showAiError(err.title, err.messages);
        showToast(`${err.title}: ${err.messages[0]}`, 'error');
        return;
      }

      const data = await response.json();
      if (!data || !data.draft) {
        showAiError('Respons AI Tidak Valid', [
          'Server tidak mengembalikan objek draf menu yang diharapkan.',
        ]);
        return;
      }

      if (state.editingId !== null) {
        setFormMode(null);
      }

      els.inputName.value = String(data.draft.name ?? '');
      els.inputDescription.value = String(data.draft.description ?? '');
      els.inputPrice.value = String(data.draft.price ?? '');
      els.inputCategory.value = String(data.draft.category ?? 'Ramen');
      els.inputAvailable.checked = Boolean(data.draft.isAvailable);

      showAiDraftNotice(data);
      showToast(
        'Draf AI berhasil diisi ke form. Tinjau lalu tekan Tambah Menu (POST) untuk menyimpan.',
        'info',
      );
      els.inputName.focus();
    } catch {
      showAiError('Koneksi AI Gagal', [
        `Tidak dapat terhubung ke ${AI_DRAFT_URL}. Pastikan backend NestJS aktif.`,
      ]);
      showToast('Gagal terhubung ke endpoint AI backend.', 'error');
    } finally {
      els.btnGenerateAiDraft.disabled = false;
      els.btnGenerateAiDraft.textContent = 'Buat Draf AI (POST /ai/menu-draft)';
    }
  }

  function showFormErrors(title, messages) {
    els.formErrorTitle.textContent = title;
    els.formErrorList.innerHTML = '';
    const list = Array.isArray(messages) ? messages : [messages];
    list.forEach((msg) => {
      const li = document.createElement('li');
      li.textContent = msg;
      els.formErrorList.appendChild(li);
    });
    els.formErrorBox.classList.remove('hidden');
    els.formErrorBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function parseApiError(response) {
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    const rawMessage = payload && payload.message ? payload.message : null;
    const messages = Array.isArray(rawMessage)
      ? rawMessage
      : rawMessage
        ? [rawMessage]
        : [`Permintaan gagal dengan status HTTP ${response.status}.`];

    if (response.status === 400) {
      return { status: 400, title: 'Validasi Data Gagal (HTTP 400)', messages };
    }
    if (response.status === 401) {
      return { status: 401, title: 'Belum Login / Token Kedaluwarsa (HTTP 401)', messages };
    }
    if (response.status === 403) {
      return { status: 403, title: 'Akses Ditolak (HTTP 403)', messages };
    }
    if (response.status === 404) {
      return { status: 404, title: 'Data Tidak Ditemukan (HTTP 404)', messages };
    }
    if (response.status === 409) {
      return { status: 409, title: 'Konflik Data (HTTP 409)', messages };
    }
    return {
      status: response.status,
      title: `Kesalahan Server (HTTP ${response.status})`,
      messages,
    };
  }

  function switchTab(tab) {
    state.activeTab = tab;
    const isMenus = tab === 'menus';
    els.tabPanelMenus.classList.toggle('hidden', !isMenus);
    els.tabPanelOrders.classList.toggle('hidden', isMenus);
    els.tabBtnMenus.setAttribute('aria-selected', String(isMenus));
    els.tabBtnOrders.setAttribute('aria-selected', String(!isMenus));
    els.tabBtnMenus.className = isMenus
      ? 'admin-btn admin-btn-navy text-xs'
      : 'admin-btn admin-btn-secondary text-xs';
    els.tabBtnOrders.className = !isMenus
      ? 'admin-btn admin-btn-navy text-xs'
      : 'admin-btn admin-btn-secondary text-xs';

    if (!isMenus) {
      fetchOrders();
    }
  }

  // =========================================================================
  // AUTH
  // =========================================================================
  async function checkHealth() {
    try {
      const res = await fetch(`${API_ROOT}/health`, {
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        setApiStatus(true, 'API & DB Terhubung');
      } else {
        setApiStatus(false, `HTTP ${res.status}`);
      }
    } catch {
      setApiStatus(false, 'Backend Tidak Aktif');
    }
  }

  async function restoreSession() {
    await checkHealth();
    if (!state.token) {
      setAuthenticatedView(null);
      return;
    }

    try {
      const res = await fetch(`${AUTH_URL}/profile`, { headers: authHeaders() });
      if (!res.ok) {
        handleUnauthorized('');
        return;
      }
      const user = await res.json();
      if (user.role !== 'ADMIN') {
        handleUnauthorized('Akun ini bukan role ADMIN. Silakan masuk dengan akun admin.');
        return;
      }
      setAuthenticatedView(user);
      await fetchMenus();
    } catch {
      setAuthenticatedView(null);
    }
  }

  async function handleLogin(event) {
    event.preventDefault();
    els.loginError.classList.add('hidden');
    els.btnLoginSubmit.disabled = true;
    els.btnLoginSubmit.textContent = 'Memeriksa...';

    try {
      const res = await fetch(`${AUTH_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          email: els.loginEmail.value.trim(),
          password: els.loginPassword.value,
        }),
      });

      if (!res.ok) {
        const err = await parseApiError(res);
        els.loginError.textContent = err.messages.join(' ');
        els.loginError.classList.remove('hidden');
        return;
      }

      const data = await res.json();
      if (data.user?.role !== 'ADMIN') {
        els.loginError.textContent =
          'Akses khusus role ADMIN. Akun CUSTOMER tidak dapat mengelola katalog.';
        els.loginError.classList.remove('hidden');
        return;
      }

      state.token = data.accessToken;
      sessionStorage.setItem(TOKEN_KEY, state.token);
      els.loginForm.reset();
      setAuthenticatedView(data.user);
      showToast(`Selamat datang, ${data.user.name}.`, 'success');
      await fetchMenus();
    } catch {
      els.loginError.textContent = `Tidak dapat terhubung ke ${AUTH_URL}/login. Pastikan server backend aktif.`;
      els.loginError.classList.remove('hidden');
    } finally {
      els.btnLoginSubmit.disabled = false;
      els.btnLoginSubmit.textContent = 'Masuk Admin';
    }
  }

  // =========================================================================
  // MENUS CRUD
  // =========================================================================
  function updateSummaryStats() {
    const total = state.menus.length;
    const available = state.menus.filter((item) => item.isAvailable).length;
    const categories = new Set(state.menus.map((item) => item.category)).size;
    els.statTotal.textContent = String(total);
    els.statAvailable.textContent = String(available);
    els.statCategories.textContent = String(categories);
  }

  function getFilteredMenus() {
    return state.menus.filter((item) => {
      const matchCategory =
        state.selectedCategory === 'ALL' || item.category === state.selectedCategory;
      const q = state.searchQuery.trim().toLowerCase();
      const matchSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchCategory && matchSearch;
    });
  }

  function setListView(mode, errorText = '') {
    els.listLoading.classList.toggle('hidden', mode !== 'loading');
    els.listError.classList.toggle('hidden', mode !== 'error');
    els.listEmpty.classList.toggle('hidden', mode !== 'empty');
    els.menuList.classList.toggle('hidden', mode !== 'list');
    if (mode === 'error') {
      els.listErrorText.textContent = errorText;
    }
  }

  function renderMenus() {
    updateSummaryStats();
    const filtered = getFilteredMenus();
    els.resultCount.textContent = `Menampilkan ${filtered.length} dari ${state.menus.length} menu`;

    if (filtered.length === 0) {
      setListView('empty');
      return;
    }

    setListView('list');
    els.menuList.innerHTML = filtered
      .map((menu) => {
        const isEditing = state.editingId === menu.id;
        const statusBadge = menu.isAvailable
          ? '<span class="admin-badge admin-badge-available">Tersedia</span>'
          : '<span class="admin-badge admin-badge-unavailable">Habis</span>';
        const thumbHtml = menu.imageUrl
          ? `<img src="${escapeHtml(menu.imageUrl)}" alt="${escapeHtml(menu.name)}" class="w-16 h-16 rounded-xl object-cover border-2 border-sumi/20 shrink-0">`
          : '';

        return `
          <article class="admin-menu-card ${isEditing ? 'is-editing' : ''}" data-menu-id="${menu.id}">
            <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div class="flex items-start gap-3 min-w-0 flex-1">
                ${thumbHtml}
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2 mb-2">
                    <span class="text-xs font-heading font-extrabold text-sumi/60">#${menu.id}</span>
                    <span class="admin-badge admin-badge-category">${escapeHtml(menu.category)}</span>
                    ${statusBadge}
                  </div>
                  <h3 class="font-heading font-black text-lg text-sumi leading-snug">${escapeHtml(menu.name)}</h3>
                  <p class="text-sm text-sumi/80 mt-1 leading-relaxed">${escapeHtml(menu.description)}</p>
                  <div class="flex flex-wrap items-center gap-4 mt-3 text-xs text-sumi/70">
                    <strong class="font-heading font-black text-base text-aka-deep">${formatRupiah(menu.price)}</strong>
                    <span>Dibuat: ${formatDate(menu.createdAt)}</span>
                  </div>
                </div>
              </div>
              <div class="flex sm:flex-col gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-sumi/10">
                <button type="button" class="admin-btn admin-btn-navy text-xs flex-1 sm:flex-none" data-action="edit" data-id="${menu.id}">Edit</button>
                <button type="button" class="admin-btn admin-btn-danger text-xs flex-1 sm:flex-none" data-action="delete" data-id="${menu.id}">Hapus</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function setFormMode(menu = null) {
    clearFormErrors();
    if (menu) {
      state.editingId = menu.id;
      els.formTitle.textContent = `Edit Menu #${menu.id}`;
      els.formSubtitle.textContent = 'Perbarui data lalu simpan ke PostgreSQL via PATCH /menus/:id.';
      els.inputName.value = menu.name;
      els.inputDescription.value = menu.description;
      els.inputPrice.value = String(menu.price);
      els.inputCategory.value = menu.category;
      els.inputImageUrl.value = menu.imageUrl || '';
      els.inputAvailable.checked = Boolean(menu.isAvailable);
      els.btnSubmit.textContent = 'Simpan Perubahan (PATCH)';
      els.btnCancelEdit.classList.remove('hidden');
      els.inputName.focus();
    } else {
      state.editingId = null;
      els.formTitle.textContent = 'Tambah Menu Baru';
      els.formSubtitle.textContent = 'Data baru dikirim ke POST /menus dengan JWT Bearer token.';
      els.form.reset();
      els.inputAvailable.checked = true;
      els.btnSubmit.textContent = 'Tambah Menu (POST)';
      els.btnCancelEdit.classList.add('hidden');
    }
    if (state.menus.length > 0) renderMenus();
  }

  function setSubmitting(submitting) {
    state.isSubmitting = submitting;
    els.btnSubmit.disabled = submitting;
    els.btnCancelEdit.disabled = submitting;
    els.btnSubmit.textContent = submitting
      ? state.editingId
        ? 'Menyimpan...'
        : 'Mengirim...'
      : state.editingId
        ? 'Simpan Perubahan (PATCH)'
        : 'Tambah Menu (POST)';
  }

  async function fetchMenus() {
    state.isLoading = true;
    setListView('loading');
    els.btnRefresh.disabled = true;

    try {
      const response = await fetch(MENUS_URL, { headers: { Accept: 'application/json' } });
      if (!response.ok) {
        const err = await parseApiError(response);
        setApiStatus(false, `HTTP ${err.status}`);
        setListView('error', `${err.title}: ${err.messages.join(' ')}`);
        return;
      }
      const data = await response.json();
      state.menus = Array.isArray(data) ? data : [];
      setApiStatus(true, 'API & DB Terhubung');
      renderMenus();
    } catch {
      setApiStatus(false, 'Backend Tidak Aktif');
      setListView(
        'error',
        `Tidak dapat terhubung ke ${MENUS_URL}. Pastikan server NestJS (backend/) sedang berjalan.`,
      );
    } finally {
      state.isLoading = false;
      els.btnRefresh.disabled = false;
    }
  }

  async function submitMenuForm(event) {
    event.preventDefault();
    if (state.isSubmitting) return;

    clearFormErrors();
    setSubmitting(true);

    const payload = {
      name: els.inputName.value.trim(),
      description: els.inputDescription.value.trim(),
      price: Number(els.inputPrice.value),
      category: els.inputCategory.value,
      imageUrl: els.inputImageUrl.value.trim(),
      isAvailable: Boolean(els.inputAvailable.checked),
    };

    const isEdit = state.editingId !== null;
    const url = isEdit ? `${MENUS_URL}/${state.editingId}` : MENUS_URL;
    const method = isEdit ? 'PATCH' : 'POST';

    try {
      const response = await fetch(url, {
        method,
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const err = await parseApiError(response);
        if (err.status === 401) {
          handleUnauthorized('Sesi berakhir. Silakan login kembali.');
          return;
        }
        showFormErrors(err.title, err.messages);
        showToast(`${err.title}: ${err.messages[0]}`, 'error');
        if (err.status === 404 && isEdit) {
          setFormMode(null);
          await fetchMenus();
        }
        return;
      }

      const savedMenu = await response.json();
      showToast(
        isEdit
          ? `Menu "${savedMenu.name}" (#${savedMenu.id}) berhasil diperbarui.`
          : `Menu "${savedMenu.name}" (#${savedMenu.id}) berhasil ditambahkan.`,
        'success',
      );
      setFormMode(null);
      clearAiFeedback();
      await fetchMenus();
    } catch {
      showFormErrors('Koneksi Gagal', [`Gagal mengirim data ke ${MENUS_URL}.`]);
      showToast('Gagal terhubung ke backend NestJS.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  function openDeleteDialog(menuId) {
    const target = state.menus.find((m) => m.id === menuId);
    if (!target) {
      showToast(`Menu dengan ID ${menuId} tidak ditemukan.`, 'error');
      return;
    }
    state.deletingId = menuId;
    els.deleteTargetName.textContent = `${target.name} (#${target.id})`;
    if (typeof els.deleteDialog.showModal === 'function') {
      els.deleteDialog.showModal();
    } else {
      executeDelete(menuId);
    }
  }

  async function executeDelete(menuId) {
    els.btnConfirmDelete.disabled = true;
    els.btnConfirmDelete.textContent = 'Menghapus...';

    try {
      const response = await fetch(`${MENUS_URL}/${menuId}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });

      if (!response.ok) {
        const err = await parseApiError(response);
        if (err.status === 401) {
          handleUnauthorized('Sesi berakhir. Silakan login kembali.');
          return;
        }
        showToast(`${err.title}: ${err.messages[0]}`, 'error');
        await fetchMenus();
        return;
      }

      const result = await response.json();
      showToast(result.message || `Menu #${menuId} berhasil dihapus.`, 'success');
      if (state.editingId === menuId) setFormMode(null);
      await fetchMenus();
    } catch {
      showToast('Gagal menghapus menu. Periksa koneksi backend NestJS.', 'error');
    } finally {
      state.deletingId = null;
      els.btnConfirmDelete.disabled = false;
      els.btnConfirmDelete.textContent = 'Ya, Hapus Menu';
      if (els.deleteDialog.open) els.deleteDialog.close();
    }
  }

  // =========================================================================
  // ORDERS MANAGEMENT (ADMIN JWT)
  // =========================================================================
  function setOrdersView(mode, errorText = '') {
    els.ordersLoading.classList.toggle('hidden', mode !== 'loading');
    els.ordersError.classList.toggle('hidden', mode !== 'error');
    els.ordersEmpty.classList.toggle('hidden', mode !== 'empty');
    els.ordersList.classList.toggle('hidden', mode !== 'list');
    if (mode === 'error') {
      els.ordersError.textContent = errorText;
    }
  }

  function renderOrders() {
    els.ordersCount.textContent = `Total ${state.orders.length} pesanan tersimpan di PostgreSQL`;
    if (state.orders.length === 0) {
      setOrdersView('empty');
      return;
    }
    setOrdersView('list');
    els.ordersList.innerHTML = state.orders
      .map((order) => {
        const statusClass =
          order.status === 'SELESAI'
            ? 'admin-badge-available'
            : order.status === 'DIBATALKAN'
              ? 'admin-badge-unavailable'
              : 'admin-badge-category';
        const itemsHtml = (order.items || [])
          .map(
            (i) =>
              `<li class="flex justify-between text-xs text-sumi/80"><span>${escapeHtml(i.name)} × ${i.qty}</span><strong>${formatRupiah(i.subtotal)}</strong></li>`,
          )
          .join('');
        return `
          <article class="admin-menu-card space-y-3">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div class="flex flex-wrap items-center gap-2 mb-1">
                  <strong class="font-heading font-black text-base text-sumi">#${escapeHtml(order.orderCode)}</strong>
                  <span class="admin-badge ${statusClass}">${escapeHtml(order.status)}</span>
                  <span class="text-xs text-sumi/65">${formatDate(order.createdAt)}</span>
                </div>
                <p class="text-xs text-sumi/80">
                  <strong>${escapeHtml(order.customerName)}</strong> (${escapeHtml(order.phone)}) | Metode: <strong>${escapeHtml(order.method)}</strong>${order.tableNo ? ` (Meja ${escapeHtml(order.tableNo)})` : ''} | Bayar: <strong>${escapeHtml(order.paymentMethod)}</strong>
                </p>
              </div>
              <strong class="font-heading font-black text-lg text-aka-deep">${formatRupiah(order.totalAmount)}</strong>
            </div>
            <ul class="p-3 rounded-xl bg-washi/70 border border-sumi/15 space-y-1">${itemsHtml}</ul>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" class="admin-btn admin-btn-navy text-xs" data-order-status="SELESAI" data-order-id="${order.id}" ${order.status === 'SELESAI' ? 'disabled' : ''}>Tandai Selesai</button>
              <button type="button" class="admin-btn admin-btn-secondary text-xs" data-order-status="DIPROSES" data-order-id="${order.id}" ${order.status === 'DIPROSES' ? 'disabled' : ''}>Diproses</button>
              <button type="button" class="admin-btn admin-btn-danger text-xs" data-order-status="DIBATALKAN" data-order-id="${order.id}" ${order.status === 'DIBATALKAN' ? 'disabled' : ''}>Batalkan</button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  async function fetchOrders() {
    setOrdersView('loading');
    try {
      const res = await fetch(ORDERS_URL, { headers: authHeaders() });
      if (!res.ok) {
        const err = await parseApiError(res);
        if (err.status === 401) {
          handleUnauthorized('Sesi berakhir. Silakan login kembali.');
          return;
        }
        setOrdersView('error', `${err.title}: ${err.messages.join(' ')}`);
        return;
      }
      const data = await res.json();
      state.orders = Array.isArray(data) ? data : [];
      renderOrders();
    } catch {
      setOrdersView('error', `Gagal mengambil pesanan dari ${ORDERS_URL}.`);
    }
  }

  async function updateOrderStatus(orderId, status) {
    try {
      const res = await fetch(`${ORDERS_URL}/${orderId}/status`, {
        method: 'PATCH',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const err = await parseApiError(res);
        if (err.status === 401) {
          handleUnauthorized('Sesi berakhir. Silakan login kembali.');
          return;
        }
        showToast(`${err.title}: ${err.messages[0]}`, 'error');
        return;
      }
      showToast(`Status pesanan #${orderId} diubah menjadi ${status}.`, 'success');
      await fetchOrders();
    } catch {
      showToast('Gagal memperbarui status pesanan.', 'error');
    }
  }

  // =========================================================================
  // EVENT LISTENERS
  // =========================================================================
  els.loginForm.addEventListener('submit', handleLogin);
  els.btnLogout.addEventListener('click', () => {
    handleUnauthorized('');
    showToast('Anda telah keluar dari panel admin.', 'info');
  });

  els.tabBtnMenus.addEventListener('click', () => switchTab('menus'));
  els.tabBtnOrders.addEventListener('click', () => switchTab('orders'));

  els.form.addEventListener('submit', submitMenuForm);
  els.btnCancelEdit.addEventListener('click', () => {
    setFormMode(null);
    clearAiFeedback();
  });
  if (els.btnGenerateAiDraft) {
    els.btnGenerateAiDraft.addEventListener('click', generateAiDraft);
  }
  if (els.btnAiSamplePrompt && els.aiDraftInput) {
    els.btnAiSamplePrompt.addEventListener('click', () => {
      clearAiFeedback();
      els.aiDraftInput.value =
        'Ramen kuah wijen pedas dengan ayam cincang gurih, telur ajitama, dan chili oil buatan rumah harga sekitar 62rb';
      els.aiDraftInput.focus();
    });
  }
  els.btnRefresh.addEventListener('click', fetchMenus);
  els.btnRetryLoad.addEventListener('click', fetchMenus);
  els.btnRefreshOrders.addEventListener('click', fetchOrders);

  els.filterCategory.addEventListener('change', (e) => {
    state.selectedCategory = e.target.value;
    if (!state.isLoading) renderMenus();
  });

  // Debounced search (200ms) for smooth frontend filtering
  let searchTimer = null;
  els.searchInput.addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    const value = e.target.value;
    searchTimer = setTimeout(() => {
      state.searchQuery = value;
      if (!state.isLoading) renderMenus();
    }, 200);
  });

  els.menuList.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    const id = Number(button.dataset.id);
    if (!Number.isInteger(id)) return;
    if (action === 'edit') {
      const menu = state.menus.find((item) => item.id === id);
      if (menu) setFormMode(menu);
    } else if (action === 'delete') {
      openDeleteDialog(id);
    }
  });

  els.ordersList.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-order-status]');
    if (!btn) return;
    const orderId = Number(btn.dataset.orderId);
    const status = btn.dataset.orderStatus;
    if (Number.isInteger(orderId) && status) {
      updateOrderStatus(orderId, status);
    }
  });

  els.btnCancelDelete.addEventListener('click', () => {
    state.deletingId = null;
    if (els.deleteDialog.open) els.deleteDialog.close();
  });

  els.btnConfirmDelete.addEventListener('click', () => {
    if (state.deletingId !== null) executeDelete(state.deletingId);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.editingId !== null && !els.deleteDialog.open) {
      setFormMode(null);
    }
  });

  restoreSession();
})();
