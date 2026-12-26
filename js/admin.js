/**
 * Admin Dashboard Controller
 * Powers oneretail_member management, Excel upload/export (.xlsx),
 * interactive photo zoom/crop/scale, team rosters, prizes, and winners.
 */

document.addEventListener('DOMContentLoaded', () => {
    const state = window.stateManager;
    const sound = window.soundEffects;

    // ========================================================
    // TOAST NOTIFICATIONS
    // ========================================================
    let toastTimeout = null;
    function showToast(message, type = 'success') {
        let toast = document.getElementById('adminToast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'adminToast';
            toast.className = 'admin-toast';
            document.body.appendChild(toast);
        }
        toast.className = `admin-toast toast-${type} active`;
        toast.innerHTML = `<span>${type === 'success' ? '✅' : '⚠️'}</span><span>${message}</span>`;
        if (toastTimeout) clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => {
            toast.classList.remove('active');
        }, 3200);
    }

    // ========================================================
    // SYSTEM ALERT & CONFIRM LIGHTBOX MODAL (REPLACES BROWSER ALERT/CONFIRM)
    // ========================================================
    let adminAlertCallback = null;
    let adminConfirmResolver = null;

    function showAdminAlert(message, options = {}) {
        const title = options.title || 'แจ้งเตือนระบบ';
        const icon = options.icon || '⚠️';
        adminAlertCallback = typeof options.onClose === 'function' ? options.onClose : null;
        adminConfirmResolver = null;

        const modal = document.getElementById('adminAlertModal');
        const titleEl = document.getElementById('adminAlertModalTitle');
        const iconEl = document.getElementById('adminAlertModalIcon');
        const iconLargeEl = document.getElementById('adminAlertModalIconLarge');
        const msgEl = document.getElementById('adminAlertModalMessage');
        const cancelBtn = document.getElementById('btnCancelAdminAlertModal');
        const confirmTextEl = document.getElementById('adminAlertConfirmText');
        const confirmBtn = document.getElementById('btnConfirmAdminAlertModal');

        if (titleEl) titleEl.textContent = title;
        if (iconEl) iconEl.textContent = icon;
        if (iconLargeEl) iconLargeEl.textContent = icon;
        if (msgEl) msgEl.textContent = message || '';
        if (cancelBtn) cancelBtn.style.display = 'none';
        if (confirmTextEl) confirmTextEl.textContent = options.confirmText || 'ตกลง';
        if (confirmBtn) confirmBtn.style.background = '';

        if (modal) modal.style.display = 'flex';
        if (sound && typeof sound.playClick === 'function') sound.playClick();
    }

    function showAdminConfirm(message, options = {}) {
        return new Promise((resolve) => {
            const title = options.title || 'ยืนยันการทำรายการ';
            const icon = options.icon || '⚠️';
            adminAlertCallback = null;
            adminConfirmResolver = resolve;

            const modal = document.getElementById('adminAlertModal');
            const titleEl = document.getElementById('adminAlertModalTitle');
            const iconEl = document.getElementById('adminAlertModalIcon');
            const iconLargeEl = document.getElementById('adminAlertModalIconLarge');
            const msgEl = document.getElementById('adminAlertModalMessage');
            const cancelBtn = document.getElementById('btnCancelAdminAlertModal');
            const confirmTextEl = document.getElementById('adminAlertConfirmText');
            const confirmBtn = document.getElementById('btnConfirmAdminAlertModal');

            if (titleEl) titleEl.textContent = title;
            if (iconEl) iconEl.textContent = icon;
            if (iconLargeEl) iconLargeEl.textContent = icon;
            if (msgEl) msgEl.textContent = message || '';
            if (cancelBtn) cancelBtn.style.display = 'inline-flex';
            if (confirmTextEl) confirmTextEl.textContent = options.confirmText || 'ยืนยัน';
            if (confirmBtn) {
                confirmBtn.style.background = options.danger
                    ? 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)'
                    : '';
            }

            if (modal) modal.style.display = 'flex';
            if (sound && typeof sound.playClick === 'function') sound.playClick();
        });
    }

    function closeAdminAlertModal(confirmed = false) {
        const modal = document.getElementById('adminAlertModal');
        if (modal) modal.style.display = 'none';
        if (adminConfirmResolver) {
            const resolver = adminConfirmResolver;
            adminConfirmResolver = null;
            resolver(Boolean(confirmed));
        } else if (adminAlertCallback) {
            const cb = adminAlertCallback;
            adminAlertCallback = null;
            try { cb(); } catch (e) { console.warn(e); }
        }
        if (sound && typeof sound.playClick === 'function') sound.playClick();
    }

    window.showAdminAlert = showAdminAlert;
    window.showAdminConfirm = showAdminConfirm;
    window.closeAdminAlert = closeAdminAlertModal;
    window.alert = function (msg) {
        showAdminAlert(String(msg || ''));
    };

    const closeAdminAlertModalBtn = document.getElementById('closeAdminAlertModalBtn');
    const btnCancelAdminAlertModal = document.getElementById('btnCancelAdminAlertModal');
    const btnConfirmAdminAlertModal = document.getElementById('btnConfirmAdminAlertModal');
    const adminAlertModal = document.getElementById('adminAlertModal');
    if (closeAdminAlertModalBtn) closeAdminAlertModalBtn.addEventListener('click', () => closeAdminAlertModal(false));
    if (btnCancelAdminAlertModal) btnCancelAdminAlertModal.addEventListener('click', () => closeAdminAlertModal(false));
    if (btnConfirmAdminAlertModal) btnConfirmAdminAlertModal.addEventListener('click', () => closeAdminAlertModal(true));
    if (adminAlertModal) {
        adminAlertModal.addEventListener('click', (e) => {
            if (e.target === adminAlertModal) closeAdminAlertModal(false);
        });
    }
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && adminAlertModal && adminAlertModal.style.display === 'flex') {
            closeAdminAlertModal(false);
        }
    });

    // ========================================================
    // DOM ELEMENTS
    // ========================================================
    // Metric Elements
    // Sort State for crsdg-member-table
    let currentSortColumn = 'idx';
    let currentSortDirection = 'asc';

    window.handleTableSort = function (sortKey) {
        if (!sortKey) return;
        if (currentSortColumn === sortKey) {
            currentSortDirection = currentSortDirection === 'asc' ? 'desc' : 'asc';
        } else {
            currentSortColumn = sortKey;
            currentSortDirection = 'asc';
        }
        if (sound) sound.playClick();
        renderParticipants();
    };

    // Format Thai Date & Time helper (พ.ศ. / เวลา)
    function formatThaiDateTime(isoString) {
        if (!isoString) return '-';
        try {
            const d = new Date(isoString);
            if (isNaN(d.getTime())) return String(isoString);
            const day = String(d.getDate()).padStart(2, '0');
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const year = d.getFullYear() + 543;
            const hours = String(d.getHours()).padStart(2, '0');
            const mins = String(d.getMinutes()).padStart(2, '0');
            return `${day}/${month}/${year} ${hours}:${mins}`;
        } catch {
            return String(isoString);
        }
    }

    const editChosenTeamSelect = document.getElementById('editChosenTeamSelect');
    const editRegisteredStatusSelect = document.getElementById('editRegisteredStatusSelect');
    const editMemberStatusSelect = document.getElementById('editMemberStatusSelect');
    const partMemberSelect = document.getElementById('partMember');

    // Reset Registration Modal Elements
    const btnOpenResetRegModal = document.getElementById('btnOpenResetRegModal');
    const resetRegModal = document.getElementById('resetRegModal');
    const closeResetRegModalBtn = document.getElementById('closeResetRegModalBtn');
    const cancelResetRegModalBtn = document.getElementById('cancelResetRegModalBtn');
    const confirmResetRegBtn = document.getElementById('confirmResetRegBtn');
    const resetRegModalCount = document.getElementById('resetRegModalCount');

    const statParticipants = document.getElementById('statParticipants');
    const statPrizes = document.getElementById('statPrizes');
    const statWinners = document.getElementById('statWinners');
    const statRemaining = document.getElementById('statRemaining');

    // Tab buttons & panes
    const tabBtns = document.querySelectorAll('.admin-tab-btn');
    const tabPanes = document.querySelectorAll('.admin-tab-pane');

    // Tab 1 Elements: oneretail_member & Actions Bar
    const btnOpenExcelModal = document.getElementById('btnOpenExcelModal');
    const btnToggleSingleAdd = document.getElementById('btnToggleSingleAdd');
    const btnOpenDeleteModal = document.getElementById('btnOpenDeleteModal');
    const btnExportExcel = document.getElementById('btnExportExcel');
    const singleAddBox = document.getElementById('singleAddBox');
    const btnCloseSingleAdd = document.getElementById('btnCloseSingleAdd');
    const addParticipantForm = document.getElementById('addParticipantForm');
    const partPhotoInput = document.getElementById('partPhotoInput');
    const btnChoosePhoto = document.getElementById('btnChoosePhoto');
    const btnRemovePhoto = document.getElementById('btnRemovePhoto');
    const avatarPreviewBox = document.getElementById('avatarPreviewBox');
    const avatarPreviewImg = document.getElementById('avatarPreviewImg');
    const avatarPlaceholder = document.getElementById('avatarPlaceholder');
    const participantsTableBody = document.getElementById('participantsTableBody');
    const tableCountBadge = document.getElementById('tableCountBadge');
    const searchParticipantInput = document.getElementById('searchParticipant');
    const filterTeamSelect = document.getElementById('filterTeamSelect');
    const filterStatusSelect = document.getElementById('filterStatusSelect');
    const tablePhotoInput = document.getElementById('tablePhotoInput');

    // Lightbox 1: Excel Upload Modal Elements
    const excelUploadModal = document.getElementById('excelUploadModal');
    const closeExcelUploadModalBtn = document.getElementById('closeExcelUploadModalBtn');
    const cancelExcelUploadBtn = document.getElementById('cancelExcelUploadBtn');
    const excelModalDropzone = document.getElementById('excelModalDropzone');
    const btnBrowseExcelFile = document.getElementById('btnBrowseExcelFile');
    const excelFileInput = document.getElementById('excelFileInput');
    const selectedFileBadge = document.getElementById('selectedFileBadge');
    const selectedFileName = document.getElementById('selectedFileName');
    const selectedFileSize = document.getElementById('selectedFileSize');
    const excelParsedPreview = document.getElementById('excelParsedPreview');
    const excelParsedSummary = document.getElementById('excelParsedSummary');
    const excelModalPreviewTableBody = document.getElementById('excelModalPreviewTableBody');
    const confirmExcelUploadBtn = document.getElementById('confirmExcelUploadBtn');
    const btnSwitchToTextPaste = document.getElementById('btnSwitchToTextPaste');

    // Lightbox 2: Delete All Members Confirmation Modal Elements
    const confirmDeleteAllModal = document.getElementById('confirmDeleteAllModal');
    const closeDeleteAllModalBtn = document.getElementById('closeDeleteAllModalBtn');
    const cancelDeleteAllModalBtn = document.getElementById('cancelDeleteAllModalBtn');
    const confirmDeleteAllBtn = document.getElementById('confirmDeleteAllBtn');
    const deleteModalCount = document.getElementById('deleteModalCount');

    // Integrated Photo Cropper in Edit Member Modal
    const editCropCanvas = document.getElementById('editCropCanvas');
    const editCropCanvasWrapper = document.getElementById('editCropCanvasWrapper');
    const editCropPreviewCanvas = document.getElementById('editCropPreviewCanvas');
    const editPhotoFileInput = document.getElementById('editPhotoFileInput');
    const btnEditBrowsePhoto = document.getElementById('btnEditBrowsePhoto');
    const btnEditRemovePhoto = document.getElementById('btnEditRemovePhoto');
    const editZoomRangeInput = document.getElementById('editZoomRangeInput');
    const btnEditZoomIn = document.getElementById('btnEditZoomIn');
    const btnEditZoomOut = document.getElementById('btnEditZoomOut');
    const editZoomLevelText = document.getElementById('editZoomLevelText');
    const btnEditRotateCrop = document.getElementById('btnEditRotateCrop');
    const btnEditResetCrop = document.getElementById('btnEditResetCrop');
    const editPreviewNameDisplay = document.getElementById('editPreviewNameDisplay');

    // Bulk Import Text/CSV Modal Elements
    const importCsvBtn = document.getElementById('importCsvBtn');
    const importModal = document.getElementById('importModal');
    const importCloseBtn = document.getElementById('importCloseBtn');
    const importCancelBtn = document.getElementById('importCancelBtn');
    const importSubmitBtn = document.getElementById('importSubmitBtn');
    const importTextarea = document.getElementById('importTextarea');

    // Edit Member Modal Elements
    const editMemberModal = document.getElementById('editMemberModal');
    const closeEditModalBtn = document.getElementById('closeEditModalBtn');
    const cancelEditModalBtn = document.getElementById('cancelEditModalBtn');
    const editMemberForm = document.getElementById('editMemberForm');
    const editOriginalEmpId = document.getElementById('editOriginalEmpId');
    const editEmpIdInput = document.getElementById('editEmpIdInput');
    const editEmpNameInput = document.getElementById('editEmpNameInput');
    const editGroupInput = document.getElementById('editGroupInput');
    const editAvatarBox = document.getElementById('editAvatarBox');
    const btnEditChangePhoto = document.getElementById('btnEditChangePhoto');

    // Photo Crop, Zoom & Scale Modal Elements
    const photoCropModal = document.getElementById('photoCropModal');
    const closeCropModalBtn = document.getElementById('closeCropModalBtn');
    const cancelCropBtn = document.getElementById('cancelCropBtn');
    const saveCropBtn = document.getElementById('saveCropBtn');
    const btnChooseAnotherPhoto = document.getElementById('btnChooseAnotherPhoto');
    const modalCropFileInput = document.getElementById('modalCropFileInput');
    const cropCanvas = document.getElementById('cropCanvas');
    const cropCanvasWrapper = document.getElementById('cropCanvasWrapper');
    const cropPreviewCanvas = document.getElementById('cropPreviewCanvas');
    const zoomRangeInput = document.getElementById('zoomRangeInput');
    const zoomLevelText = document.getElementById('zoomLevelText');
    const btnZoomIn = document.getElementById('btnZoomIn');
    const btnZoomOut = document.getElementById('btnZoomOut');
    const btnRotateCrop = document.getElementById('btnRotateCrop');
    const btnResetCrop = document.getElementById('btnResetCrop');
    const cropEmpName = document.getElementById('cropEmpName');
    const cropEmpId = document.getElementById('cropEmpId');

    // Tab 3 & 4 Elements: Prizes & Winners
    const addPrizeForm = document.getElementById('addPrizeForm');
    const prizesTableBody = document.getElementById('prizesTableBody');
    const winnersTableBody = document.getElementById('winnersTableBody');
    const resetWinnersBtn = document.getElementById('resetWinnersBtn');
    const exportWinnersBtn = document.getElementById('exportWinnersBtn');

    // ========================================================
    // STATE FOR PHOTO CROPPER & PENDING EXCEL
    // ========================================================
    let currentNewPhotoBase64 = '';
    let pendingExcelRows = [];

    // Cropper State
    const cropperState = {
        targetEmpId: null,
        targetMember: null,
        img: null,
        scale: 1.0,
        offsetX: 0,
        offsetY: 0,
        rotation: 0,
        isDragging: false,
        dragStartX: 0,
        dragStartY: 0,
        imgBaseX: 0,
        imgBaseY: 0,
        cropSize: 220, // size of circular crop guide
        canvasSize: 280
    };

    // ========================================================
    // AVATAR HTML GENERATOR & LOOP-PROOF IMAGE HANDLING
    // ========================================================
    window.brokenImageUrls = window.brokenImageUrls || new Set();
    window.markBrokenImage = function (url) {
        if (url) window.brokenImageUrls.add(String(url).trim());
    };

    function getAvatarHTML(participant, size = 36) {
        if (!participant) return '';
        const name = participant.EmpName || participant.name || 'พนักงาน';
        const empId = participant.EmployeeID || participant.id || '';

        const nameParts = name.replace(/^(คุณ|นาย|นางสาว|นาง|ดร\.)\s*/, '').trim().split(' ');
        const initials = nameParts.length > 1
            ? (nameParts[0].charAt(0) + nameParts[1].charAt(0))
            : name.slice(0, 2);

        let hash = 0;
        for (let i = 0; i < empId.length; i++) {
            hash = empId.charCodeAt(i) + ((hash << 5) - hash);
        }
        const colors = [
            'linear-gradient(135deg, #3b82f6, #1d4ed8)',
            'linear-gradient(135deg, #10b981, #047857)',
            'linear-gradient(135deg, #f59e0b, #b45309)',
            'linear-gradient(135deg, #ec4899, #be185d)',
            'linear-gradient(135deg, #8b5cf6, #6d28d9)',
            'linear-gradient(135deg, #06b6d4, #0e7490)'
        ];
        const bg = colors[Math.abs(hash) % colors.length];

        const photoUrl = participant.photo ? String(participant.photo).trim() : '';
        const isPhotoUsable = photoUrl && photoUrl.length > 30 && !window.brokenImageUrls.has(photoUrl);

        if (isPhotoUsable) {
            return `
                <div class="employee-avatar-wrapper" style="width: ${size}px; height: ${size}px; background: ${bg};" title="คลิกเพื่อซูม/ตัด/เปลี่ยนรูปภาพ">
                    <img src="${photoUrl}" alt="${name}" class="employee-avatar-img"
                        onerror="this.onerror=null; window.markBrokenImage?.(this.src); this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='flex';">
                    <span class="avatar-initials-badge" style="display: none;">${initials}</span>
                    <div class="avatar-cam-overlay">📷</div>
                </div>
            `;
        }

        return `
            <div class="employee-avatar-wrapper" style="width: ${size}px; height: ${size}px; background: ${bg};" title="คลิกเพื่อซูม/ตัด/อัปโหลดรูปภาพ">
                <span class="avatar-initials-badge">${initials}</span>
                <div class="avatar-cam-overlay">📷</div>
            </div>
        `;
    }

    // ========================================================
    // RENDER FUNCTIONS
    // ========================================================

    // ========================================================
    // LIGHTBOX: RESET REGISTRATION MODAL
    // ========================================================
    if (btnOpenResetRegModal && resetRegModal) {
        btnOpenResetRegModal.addEventListener('click', () => {
            const members = state.getMembers();
            if (resetRegModalCount) resetRegModalCount.textContent = members.length;
            resetRegModal.style.display = 'flex';
            if (sound) sound.playClick();
        });
    }

    if (closeResetRegModalBtn && resetRegModal) {
        closeResetRegModalBtn.addEventListener('click', () => resetRegModal.style.display = 'none');
    }
    if (cancelResetRegModalBtn && resetRegModal) {
        cancelResetRegModalBtn.addEventListener('click', () => resetRegModal.style.display = 'none');
    }

    if (confirmResetRegBtn) {
        confirmResetRegBtn.addEventListener('click', async () => {
            const res = state.resetAllRegistrations();
            showToast(res.message);
            if (sound) sound.playClick();
            if (resetRegModal) resetRegModal.style.display = 'none';

            if (window.FirebaseSync) {
                try {
                    if (typeof window.FirebaseSync.resetAllMembersRegistrationInCloud === 'function') {
                        await window.FirebaseSync.resetAllMembersRegistrationInCloud();
                        console.log('[Admin] Reset all member registrations in Firebase oneretail_member');
                    }
                } catch (err) {
                    console.error('[Admin] Error resetting registrations in Firebase:', err);
                }
            }
            renderAll();
        });
    }

    // ========================================================
    // THEME TOGGLE (LIGHT / DARK MODE - DEFAULT: DARK)
    // ========================================================
    function initThemeToggle() {
        const themeToggleBtn = document.getElementById('themeToggleBtn');
        const themeIconDark = document.getElementById('themeIconDark');
        const themeIconLight = document.getElementById('themeIconLight');
        const themeLabelText = document.getElementById('themeLabelText');

        function applyTheme(theme) {
            const isLight = theme === 'light';
            if (isLight) {
                document.documentElement.classList.add('light-mode');
                document.body.classList.add('light-mode');
                if (themeIconDark) themeIconDark.style.display = 'none';
                if (themeIconLight) themeIconLight.style.display = 'inline-block';
                if (themeLabelText) themeLabelText.textContent = 'โหมดสว่าง';
            } else {
                document.documentElement.classList.remove('light-mode');
                document.body.classList.remove('light-mode');
                if (themeIconDark) themeIconDark.style.display = 'inline-block';
                if (themeIconLight) themeIconLight.style.display = 'none';
                if (themeLabelText) themeLabelText.textContent = 'โหมดมืด';
            }
        }

        const savedTheme = localStorage.getItem('crsdg_theme') || 'dark';
        applyTheme(savedTheme);

        if (themeToggleBtn) {
            themeToggleBtn.addEventListener('click', () => {
                const currentIsLight = document.body.classList.contains('light-mode');
                const nextTheme = currentIsLight ? 'dark' : 'light';
                localStorage.setItem('crsdg_theme', nextTheme);
                applyTheme(nextTheme);
                showToast(`เปลี่ยนเป็น${nextTheme === 'light' ? 'โหมดสว่าง ☀️' : 'โหมดมืด 🌙'}`);
                if (sound) sound.playClick();
            });
        }
    }

    // ========================================================
    // FULLSCREEN TOGGLE (ขยายจอ / ย่อจอ)
    // ========================================================
    function initFullscreenToggle() {
        const fsBtn = document.getElementById('fullscreenToggleBtn');
        const fsIcon = document.getElementById('fsIcon');
        const fsLabel = document.getElementById('fsLabelText');
        if (!fsBtn) return;

        const expandSvg = `<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />`;
        const compressSvg = `<path d="M4 14h6m0 0v6m0-6L3 21M20 10h-6m0 0V4m0 6l7-7M14 20v-6m0 0h6m-6 0l7 7M10 4v6m0 0H4m0 0l7-7" />`;

        function updateFullscreenUI() {
            const isFs = !!document.fullscreenElement;
            if (fsIcon) fsIcon.innerHTML = isFs ? compressSvg : expandSvg;
            if (fsLabel) fsLabel.textContent = isFs ? 'ย่อจอ' : 'ขยายจอ';
            fsBtn.setAttribute('title', isFs ? 'ย่อจอ (F)' : 'ขยายเต็มจอ (F)');
        }

        function toggleFs() {
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(err => {
                    console.warn('Fullscreen request failed:', err);
                });
            } else {
                if (document.exitFullscreen) {
                    document.exitFullscreen().catch(() => { });
                }
            }
        }

        fsBtn.addEventListener('click', () => {
            toggleFs();
            if (sound) sound.playClick();
        });

        document.addEventListener('fullscreenchange', updateFullscreenUI);

        // Keyboard shortcut 'F' (only when not typing in an input/textarea)
        document.addEventListener('keydown', (e) => {
            if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable)) {
                return;
            }
            if (e.key === 'f' || e.key === 'F') {
                e.preventDefault();
                toggleFs();
            }
        });

        updateFullscreenUI();

        // รักษาและส่งต่อสถานะการเปิด/ปิดลงทุนของหน้า admin เมื่อกดปุ่ม "แสดงพอร์ต"
        const btnNavShowPort = document.getElementById('btnNavShowPort');
        if (btnNavShowPort) {
            btnNavShowPort.addEventListener('click', () => {
                if (state && typeof state.syncVoteSettingsToCloud === 'function') {
                    state.syncVoteSettingsToCloud();
                }
            });
        }
    }

    // ========================================================
    // TAB 0: REGISTRATION DASHBOARD (oneretail_member)
    // ========================================================
    function formatShortGroupLabel(name) {
        if (!name) return '-';
        const trimmed = String(name).trim();
        const abbrevMap = {
            'Performance and Rewards': 'P&R',
            'Sales Strategy and Planning': 'Sales Strat.',
            'AL Channel Partner': 'AL Partner',
            'AL QA': 'AL QA',
            'Academy': 'Academy'
        };
        if (abbrevMap[trimmed]) return abbrevMap[trimmed];
        let short = trimmed
            .replace(/^กลุ่มที่\s*/i, 'กลุ่ม ')
            .replace(/^ฝ่าย\s*/i, '')
            .replace(/^แผนก\s*/i, '');
        if (short.length > 14) {
            short = short.substring(0, 12) + '...';
        }
        return short;
    }

    function renderRegistrationDashboard() {
        const members = state.getMembers();
        const total = members.length;
        const registered = members.filter(m => m.registered === true && m.registeredAt).length;
        const pending = Math.max(0, total - registered);
        const regPct = total > 0 ? Math.round((registered / total) * 100) : 0;
        const pendingPct = total > 0 ? (100 - regPct) : 0;

        // Group by group
        const groupMap = new Map();
        members.forEach(m => {
            const grp = (m.Group || m.department || 'ไม่ระบุกลุ่ม').trim();
            if (!groupMap.has(grp)) {
                groupMap.set(grp, { name: grp, total: 0, registered: 0, pending: 0 });
            }
            const g = groupMap.get(grp);
            g.total++;
            if (m.registered === true && m.registeredAt) {
                g.registered++;
            } else {
                g.pending++;
            }
        });

        const groups = Array.from(groupMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'th'));

        // Update metrics
        const regTotalCount = document.getElementById('regTotalCount');
        const regGuestCount = document.getElementById('regGuestCount');
        const regSuccessCount = document.getElementById('regSuccessCount');
        const regSuccessPct = document.getElementById('regSuccessPct');
        const regPendingCount = document.getElementById('regPendingCount');
        const regPendingPct = document.getElementById('regPendingPct');
        const regGroupsCount = document.getElementById('regGroupsCount');

        // Count Guests and total unique Tables
        const guestCount = members.filter(m => {
            return String(m.Member || m.member || '').trim().toLowerCase() === 'guest';
        }).length;

        const uniqueTableSet = new Set();
        members.forEach(m => {
            const tbl = String(m.Table || m.table || '').trim();
            if (tbl && tbl !== '-') uniqueTableSet.add(tbl);
        });

        if (regTotalCount) regTotalCount.textContent = total.toLocaleString();
        if (regGuestCount) regGuestCount.textContent = guestCount.toLocaleString();
        if (regSuccessCount) regSuccessCount.textContent = registered.toLocaleString();
        if (regSuccessPct) regSuccessPct.textContent = `(${regPct}%)`;
        if (regPendingCount) regPendingCount.textContent = pending.toLocaleString();
        if (regPendingPct) regPendingPct.textContent = `(${pendingPct}%)`;
        if (regGroupsCount) regGroupsCount.textContent = uniqueTableSet.size.toLocaleString();

        // Render Stacked Bar Chart
        const chartContainer = document.getElementById('regStackedBarChart');
        if (chartContainer) {
            if (groups.length === 0) {
                chartContainer.innerHTML = `
                    <div style="text-align: center; color: var(--text-secondary); padding: 40px; width: 100%;">
                        ยังไม่มีข้อมูลพนักงานในระบบ (กรุณานำเข้าข้อมูลในเมนูผู้ร่วมงาน)
                    </div>
                `;
            } else {
                const maxGroupTotal = Math.max(...groups.map(g => g.total), 1);
                const trackMaxHeightPx = 200;

                chartContainer.innerHTML = groups.map(g => {
                    const groupPct = g.total > 0 ? Math.round((g.registered / g.total) * 100) : 0;
                    const barHeightPx = Math.max(50, Math.round((g.total / maxGroupTotal) * trackMaxHeightPx));
                    const regHeightPx = Math.round((g.registered / g.total) * barHeightPx);
                    const unregHeightPx = barHeightPx - regHeightPx;
                    const shortName = formatShortGroupLabel(g.name);

                    return `
                        <div class="stacked-bar-col">
                            <div style="font-size: 0.74rem; color: #00e5ff; font-weight: 400; margin-bottom: 4px;">
                                ${g.total} คน
                            </div>
                            <div class="stacked-bar-track" style="height: ${barHeightPx}px;" title="${g.name}: ลงทะเบียน ${g.registered}/${g.total} คน (${groupPct}%)">
                                ${unregHeightPx > 0 ? `
                                    <div class="bar-seg-unreg" style="height: ${unregHeightPx}px;" title="ยังไม่ลงทะเบียน: ${g.pending} คน">
                                        ${unregHeightPx > 18 ? g.pending : ''}
                                    </div>
                                ` : ''}
                                ${regHeightPx > 0 ? `
                                    <div class="bar-seg-reg" style="height: ${regHeightPx}px;" title="ลงทะเบียนแล้ว: ${g.registered} คน">
                                        ${regHeightPx > 18 ? g.registered : ''}
                                    </div>
                                ` : ''}
                            </div>
                            <div class="bar-group-label" title="${g.name}">${shortName}</div>
                            <span class="bar-group-pct">${groupPct}%</span>
                        </div>
                    `;
                }).join('');
            }
        }

        // Render 24-Hour Registration Timeline Line Chart
        render24hRegistrationLineChart(members);

        // Render Summary Breakdown Table
        const tableBody = document.getElementById('regGroupSummaryTableBody');
        const countTag = document.getElementById('regTableCountTag');
        if (countTag) countTag.textContent = `ทั้งหมด ${groups.length} กลุ่ม`;

        if (tableBody) {
            if (groups.length === 0) {
                tableBody.innerHTML = `<tr><td colspan="5" class="table-empty">ยังไม่มีข้อมูลกลุ่ม</td></tr>`;
            } else {
                tableBody.innerHTML = groups.map(g => {
                    const groupPct = g.total > 0 ? Math.round((g.registered / g.total) * 100) : 0;
                    return `
                        <tr>
                            <td>
                                <strong style="color: #ffffff; font-size: 0.85rem;">${g.name}</strong>
                            </td>
                            <td style="text-align: center;">
                                <span class="badge" style="background: rgba(255,255,255,0.08);">${g.total} คน</span>
                            </td>
                            <td style="text-align: center;">
                                <span class="badge" style="background: rgba(16,185,129,0.15); color: #34d399; font-weight: 600;">
                                    ${g.registered} คน
                                </span>
                            </td>
                            <td style="text-align: center;">
                                <span class="badge" style="background: rgba(245,158,11,0.15); color: #fbbf24; font-weight: 600;">
                                    ${g.pending} คน
                                </span>
                            </td>
                            <td>
                                <div style="display: flex; align-items: center; justify-content: space-between; font-size: 0.76rem; color: var(--text-secondary);">
                                    <span>${g.registered}/${g.total} คน</span>
                                    <strong style="color: ${groupPct === 100 ? '#10b981' : '#00e5ff'};">${groupPct}%</strong>
                                </div>
                                <div class="table-progress-bar">
                                    <div class="table-progress-fill" style="width: ${groupPct}%;"></div>
                                </div>
                            </td>
                        </tr>
                    `;
                }).join('');
            }
        }

        renderRegistrationTableMatrix(members);
        renderRegistrationRewardHbar(members);
    }

    // ========================================================
    // HORIZONTAL STACKED BAR CHART BY emp_reward
    // ========================================================
    function renderRegistrationRewardHbar(members) {
        const listEl = document.getElementById('regRewardHbarList');
        const summaryEl = document.getElementById('regRewardHbarSummary');
        if (!listEl) return;

        const normalizeRewardLabel = (raw) => {
            const s = String(raw || '').trim();
            if (!s || s === '-') return 'ไม่ระบุระดับ / Guest';
            const low = s.toLowerCase().replace(/\s+/g, ' ');
            if (low === 'grand ambassador') return 'Grand Ambassador';
            if (low === 'ambassador') return 'Ambassador';
            if (low === 'diamond') return 'Diamond';
            if (low === 'rising star') return 'Rising Star';
            return s;
        };

        const tierMeta = (label) => {
            const low = label.toLowerCase();
            if (low === 'grand ambassador') return { cls: 'seat-ga', prio: 1 };
            if (low === 'ambassador') return { cls: 'seat-amb', prio: 2 };
            if (low === 'diamond') return { cls: 'seat-dia', prio: 3 };
            if (low === 'rising star') return { cls: 'seat-rs', prio: 4 };
            if (low.includes('ไม่ระบุ')) return { cls: 'seat-empty', prio: 99 };
            return { cls: 'seat-other', prio: 10 };
        };

        const map = new Map();
        (members || []).forEach(m => {
            const label = normalizeRewardLabel(m.emp_reward || m.EmpReward);
            if (!map.has(label)) {
                map.set(label, { label, total: 0, registered: 0, pending: 0 });
            }
            const item = map.get(label);
            item.total++;
            if (m.registered === true || m.isRegistered === true) item.registered++;
            else item.pending++;
        });

        const rows = Array.from(map.values()).sort((a, b) => {
            const pa = tierMeta(a.label).prio;
            const pb = tierMeta(b.label).prio;
            if (pa !== pb) return pa - pb;
            return a.label.localeCompare(b.label, 'th');
        });

        if (summaryEl) {
            summaryEl.textContent = `${rows.length} ระดับ • รวม ${(members || []).length} ท่าน`;
        }

        if (rows.length === 0) {
            listEl.innerHTML = `<div style="text-align: center; padding: 20px; color: var(--text-secondary); font-size: 0.86rem;">ยังไม่มีข้อมูลพนักงานในระบบ</div>`;
            return;
        }

        listEl.innerHTML = rows.map(r => {
            const regPct = r.total > 0 ? Math.round((r.registered / r.total) * 100) : 0;
            const unregPct = r.total > 0 ? (100 - regPct) : 0;
            const meta = tierMeta(r.label);

            return `
                <div class="reg-hbar-row">
                    <div class="reg-hbar-label" title="${r.label}">
                        <span class="reg-seat-box ${meta.cls}" style="width:12px; height:12px;"></span>
                        <span>${r.label}</span>
                    </div>
                    <div class="reg-hbar-track" title="${r.label}: ลงทะเบียนแล้ว ${r.registered} คน / ยังไม่ลงทะเบียน ${r.pending} คน (รวม ${r.total} คน)">
                        ${r.registered > 0 ? `<div class="reg-hbar-seg-reg" style="width: ${regPct}%;">${regPct >= 8 ? `ลงแล้ว ${r.registered}` : r.registered}</div>` : ''}
                        ${r.pending > 0 ? `<div class="reg-hbar-seg-unreg" style="width: ${unregPct}%;">${unregPct >= 10 ? `ยังไม่ลง ${r.pending}` : r.pending}</div>` : ''}
                    </div>
                    <div class="reg-hbar-stats">
                        <span>${r.registered}/${r.total} คน</span>
                        <span class="reg-hbar-pct-pill">${regPct}%</span>
                    </div>
                </div>
            `;
        }).join('');
    }

    // ========================================================
    // LIVE TABLE SEAT MATRIX (3 Columns, 10 Seats/Table + Hover Roster Popover)
    // ========================================================
    let regTableRosterLookup = new Map();
    let regPopoverHideTimer = null;

    function getOrCreateTableHoverPopover() {
        let pop = document.getElementById('regTableHoverPopover');
        if (!pop) {
            pop = document.createElement('div');
            pop.id = 'regTableHoverPopover';
            pop.className = 'reg-table-hover-popover';
            pop.addEventListener('mouseenter', () => {
                if (regPopoverHideTimer) {
                    clearTimeout(regPopoverHideTimer);
                    regPopoverHideTimer = null;
                }
            });
            pop.addEventListener('mouseleave', () => {
                pop.style.display = 'none';
            });
            document.body.appendChild(pop);
        }
        return pop;
    }

    function showTableRosterPopover(tableCode, anchorEl) {
        const entry = regTableRosterLookup.get(tableCode);
        if (!entry || !anchorEl) return;
        const pop = getOrCreateTableHoverPopover();
        if (regPopoverHideTimer) {
            clearTimeout(regPopoverHideTimer);
            regPopoverHideTimer = null;
        }

        const allList = [...entry.allMembers].sort((a, b) => {
            const ra = (a.registered === true || a.isRegistered === true) ? 0 : 1;
            const rb = (b.registered === true || b.isRegistered === true) ? 0 : 1;
            if (ra !== rb) return ra - rb;
            return String(a.emp_name || a.EmpName || a.name || '').localeCompare(String(b.emp_name || b.EmpName || b.name || ''), 'th');
        });

        const rowsHtml = allList.map((m, i) => {
            const isReg = (m.registered === true || m.isRegistered === true);
            const empId = String(m.employee_id || m.EmployeeID || m.id || '-').trim();
            const empName = String(m.emp_name || m.EmpName || m.name || '-').trim();
            const empReward = String(m.emp_reward || m.EmpReward || '-').trim() || '-';
            const statusHtml = isReg
                ? `<span class="reg-pop-status-ok">✅ ลงแล้ว</span>`
                : `<span class="reg-pop-status-wait">ยังไม่ลง</span>`;
            return `
                <tr class="${isReg ? 'row-registered' : 'row-unregistered'}">
                    <td style="text-align:center;">${i + 1}</td>
                    <td>${empId}</td>
                    <td>${empName}</td>
                    <td>${empReward}</td>
                    <td style="text-align:right;">${statusHtml}</td>
                </tr>
            `;
        }).join('');

        pop.innerHTML = `
            <div class="reg-table-popover-head">
                <div class="reg-table-popover-title">🪑 รายชื่อโต๊ะ ${entry.code}</div>
                <div class="reg-table-popover-stat">ลงแล้ว ${entry.registeredMembers.length} / ${allList.length} คน</div>
            </div>
            <table class="reg-table-popover-table">
                <thead>
                    <tr>
                        <th style="width: 28px; text-align:center;">#</th>
                        <th style="width: 64px;">รหัส</th>
                        <th>ชื่อ - นามสกุล</th>
                        <th style="width: 132px;">emp_reward</th>
                        <th style="width: 78px; text-align:right;">สถานะ</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>
        `;

        pop.style.display = 'block';

        // Smart viewport positioning
        const rect = anchorEl.getBoundingClientRect();
        const popW = pop.offsetWidth || 470;
        const popH = pop.offsetHeight || 280;
        let left = rect.right + 10;
        if (left + popW > window.innerWidth - 12) {
            left = Math.max(12, rect.left - popW - 10);
        }
        let top = rect.top - 10;
        if (top + popH > window.innerHeight - 12) {
            top = Math.max(12, window.innerHeight - popH - 12);
        }
        pop.style.left = `${left}px`;
        pop.style.top = `${top}px`;
    }

    function scheduleHideTableRosterPopover() {
        if (regPopoverHideTimer) clearTimeout(regPopoverHideTimer);
        regPopoverHideTimer = setTimeout(() => {
            const pop = document.getElementById('regTableHoverPopover');
            if (pop) pop.style.display = 'none';
        }, 160);
    }

    function renderRegistrationTableMatrix(members) {
        const gridEl = document.getElementById('regTableMatrixGrid');
        const summaryEl = document.getElementById('regTableMatrixSummary');
        if (!gridEl) return;

        // Group members by Table
        const tableMap = new Map();
        (members || []).forEach(m => {
            const tbl = String(m.Table || m.table || '').trim();
            if (!tbl || tbl === '-') return;
            if (!tableMap.has(tbl)) {
                tableMap.set(tbl, { code: tbl, total: 0, allMembers: [], registeredMembers: [] });
            }
            const entry = tableMap.get(tbl);
            entry.total++;
            entry.allMembers.push(m);
            if (m.registered === true || m.isRegistered === true) {
                entry.registeredMembers.push(m);
            }
        });

        regTableRosterLookup = tableMap;

        const sortedTables = Array.from(tableMap.values()).sort((a, b) =>
            a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' })
        );

        const totalRegSeated = sortedTables.reduce((sum, t) => sum + t.registeredMembers.length, 0);
        if (summaryEl) {
            summaryEl.textContent = `${sortedTables.length} โต๊ะ • ลงทะเบียนแล้ว ${totalRegSeated} ที่นั่ง`;
        }

        if (sortedTables.length === 0) {
            gridEl.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; padding: 24px; color: var(--text-secondary); font-size: 0.88rem;">ยังไม่มีข้อมูลหมายเลขโต๊ะ (Table) ในตาราง oneretail_member</div>`;
            return;
        }

        const getSeatClassAndPriority = (empReward) => {
            const norm = String(empReward || '').trim().toLowerCase().replace(/\s+/g, ' ');
            if (norm === 'grand ambassador' || norm.includes('grand')) return { cls: 'seat-ga', prio: 1, label: 'Grand Ambassador' };
            if (norm === 'ambassador' || norm.includes('ambassador')) return { cls: 'seat-amb', prio: 2, label: 'Ambassador' };
            if (norm === 'diamond' || norm.includes('diamond')) return { cls: 'seat-dia', prio: 3, label: 'Diamond' };
            if (norm === 'rising star' || norm.includes('rising')) return { cls: 'seat-rs', prio: 4, label: 'Rising Star' };
            return { cls: 'seat-other', prio: 5, label: empReward ? String(empReward).trim() : 'ลงทะเบียนแล้ว' };
        };

        // Split tables evenly into 4 columns (4 แถวแนวตั้ง)
        const COL_COUNT = 4;
        const perCol = Math.max(1, Math.ceil(sortedTables.length / COL_COUNT));
        const chunks = [];
        for (let i = 0; i < sortedTables.length; i += perCol) {
            chunks.push(sortedTables.slice(i, i + perCol));
        }

        gridEl.innerHTML = chunks.map(chunk => {
            const rowsHtml = chunk.map(tbl => {
                // Sort registered attendees by emp_reward tier priority
                const regList = [...tbl.registeredMembers].sort((a, b) => {
                    const pa = getSeatClassAndPriority(a.emp_reward || a.EmpReward).prio;
                    const pb = getSeatClassAndPriority(b.emp_reward || b.EmpReward).prio;
                    return pa - pb;
                });

                const slotCount = tbl.total;
                let boxesHtml = '';
                for (let s = 0; s < slotCount; s++) {
                    if (s < regList.length) {
                        const m = regList[s];
                        const info = getSeatClassAndPriority(m.emp_reward || m.EmpReward);
                        const empId = String(m.employee_id || m.EmployeeID || m.id || '').trim();
                        const empName = String(m.emp_name || m.EmpName || m.name || '').trim();
                        const timeTxt = m.registeredAt ? formatThaiDateTime(m.registeredAt) : '-';
                        const tip = `โต๊ะ ${tbl.code} ที่นั่ง ${s + 1}: ${empName} (${empId}) • ${info.label} • ลงทะเบียน ${timeTxt}`.replace(/"/g, '&quot;');
                        boxesHtml += `<span class="reg-seat-box ${info.cls}" title="${tip}"></span>`;
                    } else {
                        boxesHtml += `<span class="reg-seat-box seat-empty" title="โต๊ะ ${tbl.code} ที่นั่ง ${s + 1}: ยังไม่ลง"></span>`;
                    }
                }

                const isFull = tbl.total > 0 && regList.length >= tbl.total;
                return `
                    <div class="reg-table-row-item">
                        <span class="reg-table-code">${tbl.code}</span>
                        <div class="reg-seat-boxes">${boxesHtml}</div>
                        <span class="reg-table-ratio ${isFull ? 'is-full' : ''}" data-table-code="${tbl.code}">${regList.length}/${tbl.total}</span>
                    </div>
                `;
            }).join('');

            return `<div class="reg-table-col-panel">${rowsHtml}</div>`;
        }).join('');

        // Bind hover listeners on each table's total ratio badge (x/10)
        gridEl.querySelectorAll('.reg-table-ratio[data-table-code]').forEach(el => {
            el.addEventListener('mouseenter', () => {
                const code = el.getAttribute('data-table-code');
                showTableRosterPopover(code, el);
            });
            el.addEventListener('mouseleave', () => {
                scheduleHideTableRosterPopover();
            });
        });

        // Bind Seating Map 90%x90% Lightbox Button once
        const btnOpenMap = document.getElementById('btnOpenSeatingMapModal');
        const mapModal = document.getElementById('seatingMapLightboxModal');
        const btnCloseMap = document.getElementById('btnCloseSeatingMapModal');
        if (btnOpenMap && mapModal && !btnOpenMap.dataset.bound) {
            btnOpenMap.dataset.bound = '1';
            btnOpenMap.addEventListener('click', () => {
                mapModal.style.display = 'flex';
                if (sound) sound.playClick();
            });
            if (btnCloseMap) {
                btnCloseMap.addEventListener('click', () => {
                    mapModal.style.display = 'none';
                });
            }
            mapModal.addEventListener('click', (e) => {
                if (e.target === mapModal) mapModal.style.display = 'none';
            });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && mapModal.style.display !== 'none') {
                    mapModal.style.display = 'none';
                }
            });
        }
    }

    // ========================================================
    // 24-HOUR REGISTRATION TIMELINE LINE CHART
    // ========================================================
    function render24hRegistrationLineChart(members) {
        const container = document.getElementById('reg24hLineChartContainer');
        const peakBadgeText = document.getElementById('regPeakHourText');
        if (!container) return;

        // 24-hour buckets (00:00 to 23:00)
        const hourlyCounts = new Array(24).fill(0);
        let validCount = 0;

        members.forEach(m => {
            if (m.registered === true && m.registeredAt) {
                const d = new Date(m.registeredAt);
                if (!isNaN(d.getTime())) {
                    const hour = d.getHours();
                    if (hour >= 0 && hour < 24) {
                        hourlyCounts[hour]++;
                        validCount++;
                    }
                }
            }
        });

        // Find peak registration hour
        let maxVal = 0;
        let peakHour = -1;
        hourlyCounts.forEach((cnt, h) => {
            if (cnt > maxVal) {
                maxVal = cnt;
                peakHour = h;
            }
        });

        if (peakBadgeText) {
            if (maxVal > 0 && peakHour !== -1) {
                const startStr = String(peakHour).padStart(2, '0') + ':00';
                const endStr = String((peakHour + 1) % 24).padStart(2, '0') + ':00';
                peakBadgeText.textContent = `ช่วงเวลาสูงสุด: ${startStr} - ${endStr} น. (${maxVal} คน)`;
            } else {
                peakBadgeText.textContent = `ช่วงเวลาสูงสุด: -`;
            }
        }

        if (validCount === 0 && members.every(m => !m.registeredAt)) {
            container.innerHTML = `
                <div style="text-align: center; color: var(--text-secondary); padding: 40px; width: 100%;">
                    <div style="font-size: 2.2rem; margin-bottom: 8px;">⏱️</div>
                    <div style="font-size: 0.92rem; font-weight: 500; color: #cbd5e1;">ยังไม่มีข้อมูลช่วงเวลาลงทะเบียน 24 ชั่วโมง</div>
                    <div style="font-size: 0.8rem; margin-top: 4px; color: var(--text-secondary); opacity: 0.85;">
                        เมื่อพนักงานเริ่มลงทะเบียนในระบบ กราฟเส้นจะคำนวณและแสดงความถี่ตามช่วงเวลาจริง (00:00 - 23:00 น.)
                    </div>
                </div>
            `;
            return;
        }

        // SVG Dimensions
        const svgW = 540;
        const svgH = 220;
        const padLeft = 36;
        const padRight = 24;
        const padTop = 26;
        const padBottom = 32;

        const plotW = svgW - padLeft - padRight;
        const plotH = svgH - padTop - padBottom;
        const baselineY = padTop + plotH;

        // Y-axis scaling
        const maxY = Math.max(maxVal, 4);
        const niceMaxY = maxY <= 4 ? 4 : (maxY <= 10 ? Math.ceil(maxY / 2) * 2 : Math.ceil(maxY / 5) * 5);

        // Calculate (x, y) coordinates for all 24 hours
        const points = [];
        for (let h = 0; h < 24; h++) {
            const x = padLeft + (h / 23) * plotW;
            const y = baselineY - (hourlyCounts[h] / niceMaxY) * plotH;
            points.push({ x, y, val: hourlyCounts[h], hour: h });
        }

        // Smooth Cubic Bezier Spline
        let linePath = `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
        for (let i = 0; i < points.length - 1; i++) {
            const p0 = points[i === 0 ? 0 : i - 1];
            const p1 = points[i];
            const p2 = points[i + 1];
            const p3 = points[i + 2] || p2;

            const cp1x = p1.x + (p2.x - p0.x) / 6;
            const cp1y = p1.y + (p2.y - p0.y) / 6;
            const cp2x = p2.x - (p3.x - p1.x) / 6;
            const cp2y = p2.y - (p3.y - p1.y) / 6;

            linePath += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
        }

        const areaPath = `${linePath} L ${points[23].x.toFixed(1)},${baselineY} L ${points[0].x.toFixed(1)},${baselineY} Z`;

        // Horizontal Grid Lines & Y labels (4 lines)
        let gridLinesHTML = '';
        const ySteps = 4;
        for (let step = 0; step <= ySteps; step++) {
            const stepVal = Math.round((niceMaxY / ySteps) * step);
            const yPos = baselineY - (stepVal / niceMaxY) * plotH;
            gridLinesHTML += `
                <line x1="${padLeft}" y1="${yPos.toFixed(1)}" x2="${svgW - padRight}" y2="${yPos.toFixed(1)}" class="reg-line-grid" />
                <text x="${padLeft - 8}" y="${(yPos + 3.5).toFixed(1)}" text-anchor="end" class="reg-line-axis-text">${stepVal}</text>
            `;
        }

        // X-axis Time Labels: 00:00, 04:00, 08:00, 12:00, 16:00, 20:00, 23:00
        const xIntervals = [0, 4, 8, 12, 16, 20, 23];
        let xLabelsHTML = '';
        xIntervals.forEach(h => {
            const pt = points[h];
            const timeLabel = String(h).padStart(2, '0') + ':00';
            xLabelsHTML += `
                <text x="${pt.x.toFixed(1)}" y="${svgH - 12}" text-anchor="middle" class="reg-line-axis-text">${timeLabel}</text>
                <line x1="${pt.x.toFixed(1)}" y1="${baselineY}" x2="${pt.x.toFixed(1)}" y2="${baselineY + 4}" stroke="rgba(255,255,255,0.2)" />
            `;
        });

        // Interactive Data Points (Dots and Counts)
        let dotsHTML = '';
        points.forEach(pt => {
            const timeRange = `${String(pt.hour).padStart(2, '0')}:00 - ${String((pt.hour + 1) % 24).padStart(2, '0')}:00 น.`;
            const hasData = pt.val > 0;
            const isPeak = pt.val === maxVal && maxVal > 0;

            dotsHTML += `
                <g class="reg-line-dot-group">
                    <title>${timeRange}: ลงทะเบียน ${pt.val} คน</title>
                    ${isPeak ? `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="7" fill="#00e5ff" opacity="0.2" />` : ''}
                    <circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="${hasData ? 3.5 : 2}" class="reg-dot-point ${hasData ? 'has-data' : ''}" />
                    ${hasData ? `
                        <text x="${pt.x.toFixed(1)}" y="${(pt.y - 7).toFixed(1)}" text-anchor="middle" class="reg-dot-label">${pt.val}</text>
                    ` : ''}
                </g>
            `;
        });

        container.innerHTML = `
            <svg class="reg-line-svg" viewBox="0 0 ${svgW} ${svgH}" preserveAspectRatio="xMidYMid meet">
                <defs>
                    <linearGradient id="lineAreaGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#00e5ff" stop-opacity="0.38"/>
                        <stop offset="60%" stop-color="#00e5ff" stop-opacity="0.10"/>
                        <stop offset="100%" stop-color="#00e5ff" stop-opacity="0.0"/>
                    </linearGradient>
                </defs>
                <!-- Grid Lines -->
                ${gridLinesHTML}
                <!-- X Axis Baseline -->
                <line x1="${padLeft}" y1="${baselineY}" x2="${svgW - padRight}" y2="${baselineY}" stroke="rgba(255,255,255,0.15)" stroke-width="1" />
                <!-- Area Fill -->
                <path d="${areaPath}" class="reg-area-path" />
                <!-- Smooth Line (บางลง) -->
                <path d="${linePath}" class="reg-line-path" stroke-width="1.5" />
                <!-- X Labels -->
                ${xLabelsHTML}
                <!-- Dots & Labels -->
                ${dotsHTML}
            </svg>
        `;
    }

    // ========================================================
    // REGISTRATION QR CODE MODAL
    // ========================================================
    function initRegistrationQrModal() {
        const btnOpenRegQrModal = document.getElementById('btnOpenRegQrModal');
        const registrationQrModal = document.getElementById('registrationQrModal');
        const closeRegQrModalBtn = document.getElementById('closeRegQrModalBtn');
        const regQrCodeImg = document.getElementById('regQrCodeImg');
        const regPageUrlInput = document.getElementById('regPageUrlInput');
        const btnCopyRegUrl = document.getElementById('btnCopyRegUrl');
        const btnDownloadQr = document.getElementById('btnDownloadQr');
        const btnPrintQr = document.getElementById('btnPrintQr');
        const btnOpenRegDirect = document.getElementById('btnOpenRegDirect');

        function openQrModal() {
            if (!registrationQrModal) return;
            const origin = window.location.origin;
            const path = window.location.pathname.substring(0, window.location.pathname.lastIndexOf('/') + 1);
            const regUrl = `${origin}${path}register.html`;

            if (regPageUrlInput) regPageUrlInput.value = regUrl;
            if (btnOpenRegDirect) btnOpenRegDirect.href = regUrl;

            // Generate crisp QR Code via high-resolution QR API
            const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=12&data=${encodeURIComponent(regUrl)}`;
            if (regQrCodeImg) regQrCodeImg.src = qrApiUrl;
            if (btnDownloadQr) btnDownloadQr.href = qrApiUrl;

            registrationQrModal.style.display = 'flex';
            if (sound) sound.playClick();
        }

        if (btnOpenRegQrModal) btnOpenRegQrModal.addEventListener('click', openQrModal);
        if (closeRegQrModalBtn && registrationQrModal) {
            closeRegQrModalBtn.addEventListener('click', () => registrationQrModal.style.display = 'none');
        }

        const btnCloseQrModalAction = document.getElementById('btnCloseQrModalAction');
        if (btnCloseQrModalAction && registrationQrModal) {
            btnCloseQrModalAction.addEventListener('click', () => {
                registrationQrModal.style.display = 'none';
                if (sound) sound.playClick();
            });
        }

        if (btnCopyRegUrl && regPageUrlInput) {
            btnCopyRegUrl.addEventListener('click', () => {
                const text = regPageUrlInput.value;
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(text).then(() => {
                        showToast('คัดลอกลิงก์ลงทะเบียนเรียบร้อยแล้ว ✅');
                    }).catch(() => {
                        regPageUrlInput.select();
                        document.execCommand('copy');
                        showToast('คัดลอกลิงก์ลงทะเบียนเรียบร้อยแล้ว ✅');
                    });
                } else {
                    regPageUrlInput.select();
                    document.execCommand('copy');
                    showToast('คัดลอกลิงก์ลงทะเบียนเรียบร้อยแล้ว ✅');
                }
            });
        }

        if (btnPrintQr) {
            btnPrintQr.addEventListener('click', () => {
                const printWin = window.open('', '_blank');
                if (!printWin) return;
                const regUrl = regPageUrlInput ? regPageUrlInput.value : '';
                printWin.document.write(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>QR Code ลงทะเบียนเข้าร่วมงาน - CRSDG NEW YEAR 2026</title>
                        <link href="https://fonts.googleapis.com/css2?family=Kanit:wght@400;600;700&display=swap" rel="stylesheet">
                        <style>
                            body { font-family: 'Kanit', sans-serif; text-align: center; padding: 40px; color: #000; }
                            h1 { font-size: 26px; margin-bottom: 6px; }
                            p { font-size: 16px; color: #555; margin-bottom: 24px; }
                            img { width: 320px; height: 320px; border: 2px solid #ccc; padding: 12px; border-radius: 16px; }
                            .url { margin-top: 20px; font-size: 14px; color: #2563eb; word-break: break-all; }
                        </style>
                    </head>
                    <body>
                        <h1>🎉 CRSDG NEW YEAR 2026</h1>
                        <p>สแกน QR Code ด้วยมือถือเพื่อลงทะเบียนเข้าร่วมกิจกรรม & โหวตทีมชนะ</p>
                        <img src="${regQrCodeImg ? regQrCodeImg.src : ''}" alt="QR Code">
                        <div class="url">${regUrl}</div>
                        <script>window.onload = function() { window.print(); };</script>
                    </body>
                    </html>
                `);
                printWin.document.close();
            });
        }
    }

    function safeRender(fn, name) {
        try {
            fn();
        } catch (e) {
            console.warn(`[Admin] Error in ${name}:`, e);
        }
    }

    function renderAll() {
        safeRender(renderStats, 'renderStats');
        safeRender(renderRegistrationDashboard, 'renderRegistrationDashboard');
        safeRender(renderGroupFilterOptions, 'renderGroupFilterOptions');
        safeRender(renderParticipants, 'renderParticipants');
        safeRender(renderGifts, 'renderGifts');
        safeRender(renderGiftWinners, 'renderGiftWinners');
        safeRender(renderPrizes, 'renderPrizes');
        safeRender(renderWinners, 'renderWinners');
    }

    function renderStats() {
        const members = state.getMembers();
        const prizes = state.getPrizes();
        const winners = state.getWinners();
        const eligible = state.getEligibleParticipants();

        if (statParticipants) statParticipants.textContent = `${members.length} ท่าน`;
        if (statPrizes) statPrizes.textContent = prizes.reduce((sum, p) => sum + (parseInt(p.quantity) || 1), 0);
        if (statWinners) statWinners.textContent = winners.length;
        if (statRemaining) statRemaining.textContent = eligible.length;
        if (tableCountBadge) tableCountBadge.textContent = members.length;
    }

    function renderGroupFilterOptions() {
        if (!filterTeamSelect) return;
        const members = state.getMembers();
        const currentVal = filterTeamSelect.value;

        const tierOrder = (val) => {
            const low = String(val || '').trim().toLowerCase();
            if (low === 'grand ambassador') return 1;
            if (low === 'ambassador') return 2;
            if (low === 'diamond') return 3;
            if (low === 'rising star') return 4;
            return 10;
        };

        const rewards = Array.from(new Set(
            members.map(m => String(m.emp_reward || m.EmpReward || '').trim()).filter(v => v && v !== '-')
        )).sort((a, b) => {
            const pa = tierOrder(a);
            const pb = tierOrder(b);
            if (pa !== pb) return pa - pb;
            return a.localeCompare(b, 'th');
        });

        const hasEmpty = members.some(m => {
            const v = String(m.emp_reward || m.EmpReward || '').trim();
            return !v || v === '-';
        });

        let optionsHTML = `<option value="all">emp_reward: ทั้งหมด</option>`;
        rewards.forEach(r => {
            optionsHTML += `<option value="${r}">${r}</option>`;
        });
        if (hasEmpty) {
            optionsHTML += `<option value="__empty__">(ไม่ระบุ / Guest)</option>`;
        }

        filterTeamSelect.innerHTML = optionsHTML;
        if (rewards.includes(currentVal) || currentVal === 'all' || (hasEmpty && currentVal === '__empty__')) {
            filterTeamSelect.value = currentVal;
        }
    }

    // ========================================================
    // TAB 1: RENDER oneretail_member TABLE (30 per page pagination)
    // ========================================================
    const PARTICIPANTS_PAGE_SIZE = 30;
    let participantsCurrentPage = 1;
    const participantsPaginationBarEl = document.getElementById('participantsPaginationBar');
    const participantsPaginationInfoEl = document.getElementById('participantsPaginationInfo');
    const participantsPaginationControlsEl = document.getElementById('participantsPaginationControls');

    window.goToParticipantsPage = function (pageNum) {
        const target = parseInt(pageNum, 10) || 1;
        participantsCurrentPage = Math.max(1, target);
        renderParticipants();
        const tbl = document.getElementById('participantsTable');
        if (tbl) {
            tbl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    };

    function renderParticipantsPagination(totalItems, totalPages, startIdx, endIdx) {
        if (!participantsPaginationBarEl) return;
        if (totalItems === 0) {
            participantsPaginationBarEl.style.display = 'none';
            return;
        }

        participantsPaginationBarEl.style.display = 'flex';
        if (participantsPaginationInfoEl) {
            participantsPaginationInfoEl.textContent = `แสดงรายการที่ ${startIdx + 1} - ${endIdx} จากทั้งหมด ${totalItems} ท่าน (หน้า ${participantsCurrentPage} / ${totalPages})`;
        }

        if (!participantsPaginationControlsEl) return;
        let html = '';

        // Previous button
        html += `<button type="button" class="btn-page-nav" onclick="goToParticipantsPage(${participantsCurrentPage - 1})" ${participantsCurrentPage <= 1 ? 'disabled' : ''}>‹ ก่อนหน้า</button>`;

        // Smart page numbers with ellipsis
        const pagesToShow = [];
        if (totalPages <= 7) {
            for (let p = 1; p <= totalPages; p++) pagesToShow.push(p);
        } else {
            pagesToShow.push(1);
            if (participantsCurrentPage > 3) pagesToShow.push('...');
            const startP = Math.max(2, participantsCurrentPage - 1);
            const endP = Math.min(totalPages - 1, participantsCurrentPage + 1);
            for (let p = startP; p <= endP; p++) pagesToShow.push(p);
            if (participantsCurrentPage < totalPages - 2) pagesToShow.push('...');
            pagesToShow.push(totalPages);
        }

        pagesToShow.forEach(p => {
            if (p === '...') {
                html += `<span class="pagination-ellipsis">…</span>`;
            } else {
                html += `<button type="button" class="btn-page-num ${p === participantsCurrentPage ? 'active' : ''}" onclick="goToParticipantsPage(${p})">${p}</button>`;
            }
        });

        // Next button
        html += `<button type="button" class="btn-page-nav" onclick="goToParticipantsPage(${participantsCurrentPage + 1})" ${participantsCurrentPage >= totalPages ? 'disabled' : ''}>ถัดไป ›</button>`;

        participantsPaginationControlsEl.innerHTML = html;
    }

    function renderParticipants() {
        if (!participantsTableBody) return;
        const members = state.getMembers();
        const winners = state.getWinners();
        const winnerIds = new Set();
        const winnerPrizeMap = new Map();
        winners.forEach(w => {
            const wId = String(w.empId || (w.participant && w.participant.id) || '').trim();
            if (wId) {
                winnerIds.add(wId);
                winnerIds.add(wId.replace(/^0+/, ''));
                winnerIds.add(wId.padStart(5, '0'));
                const prizeObj = w.prize || { title: w.prizeTitle || 'Lucky Draw', icon: '🎁' };
                winnerPrizeMap.set(wId, prizeObj);
                winnerPrizeMap.set(wId.replace(/^0+/, ''), prizeObj);
                winnerPrizeMap.set(wId.padStart(5, '0'), prizeObj);
            }
        });

        const searchQuery = (searchParticipantInput ? searchParticipantInput.value : '').toLowerCase().trim();
        const groupFilter = filterTeamSelect ? filterTeamSelect.value : 'all';
        const statusFilter = filterStatusSelect ? filterStatusSelect.value : 'all';

        const filtered = members.filter(m => {
            const empId = String(m.employee_id || m.EmployeeID || m.id || '').toLowerCase();
            const empName = String(m.emp_name || m.EmpName || m.name || '').toLowerCase();
            const branch = String(m.emp_branch || m.EmpBranch || '').toLowerCase();
            const zone = String(m.emp_zone || m.EmpZone || '').toLowerCase();
            const rh = String(m.emp_rh || m.Group || m.department || '').toLowerCase();
            const reward = String(m.emp_reward || '').toLowerCase();
            const position = String(m.emp_position || m.EmpPosition || '').toLowerCase();
            const tableNo = String(m.Table || m.table || '').toLowerCase();

            // Search Filter across all identifiable attributes
            if (searchQuery && !empId.includes(searchQuery) && !empName.includes(searchQuery) && !branch.includes(searchQuery) && !zone.includes(searchQuery) && !rh.includes(searchQuery) && !reward.includes(searchQuery) && !position.includes(searchQuery) && !tableNo.includes(searchQuery)) {
                return false;
            }

            // emp_reward Filter
            if (groupFilter !== 'all') {
                const rawReward = String(m.emp_reward || m.EmpReward || '').trim();
                if (groupFilter === '__empty__') {
                    if (rawReward && rawReward !== '-') return false;
                } else if (rawReward !== groupFilter) {
                    return false;
                }
            }

            // Winner Status Filter
            const isWinner = winnerIds.has(m.EmployeeID || m.id);
            if (statusFilter === 'winner' && !isWinner) return false;
            if (statusFilter === 'eligible' && isWinner) return false;

            return true;
        });

        if (tableCountBadge) tableCountBadge.textContent = filtered.length;

        // Sorting Logic (Ascending / Descending)
        if (currentSortColumn && currentSortColumn !== 'none') {
            filtered.sort((a, b) => {
                const idA = String(a.EmployeeID || a.id || '');
                const idB = String(b.EmployeeID || b.id || '');

                if (currentSortColumn === 'idx') {
                    const idxA = members.findIndex(m => (m.EmployeeID || m.id) === idA);
                    const idxB = members.findIndex(m => (m.EmployeeID || m.id) === idB);
                    return currentSortDirection === 'asc' ? idxA - idxB : idxB - idxA;
                }

                if (currentSortColumn === 'id') {
                    const numA = parseInt(idA, 10);
                    const numB = parseInt(idB, 10);
                    if (!isNaN(numA) && !isNaN(numB)) {
                        return currentSortDirection === 'asc' ? numA - numB : numB - numA;
                    }
                    const cmp = idA.localeCompare(idB, 'th', { numeric: true });
                    return currentSortDirection === 'asc' ? cmp : -cmp;
                }

                if (currentSortColumn === 'name') {
                    const nameA = String(a.EmpName || a.name || '');
                    const nameB = String(b.EmpName || b.name || '');
                    const cmp = nameA.localeCompare(nameB, 'th');
                    return currentSortDirection === 'asc' ? cmp : -cmp;
                }

                if (currentSortColumn === 'group') {
                    const grpA = String(a.emp_rh || a.Group || a.department || '');
                    const grpB = String(b.emp_rh || b.Group || b.department || '');
                    const cmp = grpA.localeCompare(grpB, 'th');
                    return currentSortDirection === 'asc' ? cmp : -cmp;
                }

                if (currentSortColumn === 'branch') {
                    const cmp = String(a.emp_branch || '').localeCompare(String(b.emp_branch || ''), 'th');
                    return currentSortDirection === 'asc' ? cmp : -cmp;
                }

                if (currentSortColumn === 'zone') {
                    const cmp = String(a.emp_zone || '').localeCompare(String(b.emp_zone || ''), 'th');
                    return currentSortDirection === 'asc' ? cmp : -cmp;
                }

                if (currentSortColumn === 'reward') {
                    const cmp = String(a.emp_reward || '').localeCompare(String(b.emp_reward || ''), 'th');
                    return currentSortDirection === 'asc' ? cmp : -cmp;
                }

                if (currentSortColumn === 'position') {
                    const cmp = String(a.emp_position || '').localeCompare(String(b.emp_position || ''), 'th');
                    return currentSortDirection === 'asc' ? cmp : -cmp;
                }

                if (currentSortColumn === 'table') {
                    const cmp = String(a.Table || a.table || '').localeCompare(String(b.Table || b.table || ''), 'th', { numeric: true });
                    return currentSortDirection === 'asc' ? cmp : -cmp;
                }

                if (currentSortColumn === 'member') {
                    const normMem = (x) => {
                        const s = String(x.Member || x.member || '').trim().toLowerCase();
                        if (s === 'guest') return 'Guest';
                        if (s === 'member' || s === 'mamber') return 'Member';
                        return '';
                    };
                    const cmp = normMem(a).localeCompare(normMem(b));
                    return currentSortDirection === 'asc' ? cmp : -cmp;
                }

                if (currentSortColumn === 'registered' || currentSortColumn === 'regTime') {
                    const regA = (a.registered === true && a.registeredAt) ? a.registeredAt : '';
                    const regB = (b.registered === true && b.registeredAt) ? b.registeredAt : '';
                    const cmp = regA.localeCompare(regB);
                    return currentSortDirection === 'asc' ? cmp : -cmp;
                }

                if (currentSortColumn === 'prize') {
                    const pzA = winnerPrizeMap.get(idA)?.title || '';
                    const pzB = winnerPrizeMap.get(idB)?.title || '';
                    const cmp = pzA.localeCompare(pzB, 'th');
                    return currentSortDirection === 'asc' ? cmp : -cmp;
                }

                return 0;
            });
        }

        // Update Sorting Indicators in Table Headers
        const sortHeaders = document.querySelectorAll('.crsdg-member-table th.sortable-th');
        sortHeaders.forEach(th => {
            const key = th.getAttribute('data-sort');
            const iconEl = th.querySelector('.sort-icon');
            th.classList.remove('sort-asc', 'sort-desc');
            if (key === currentSortColumn) {
                th.classList.add(currentSortDirection === 'asc' ? 'sort-asc' : 'sort-desc');
                if (iconEl) iconEl.textContent = currentSortDirection === 'asc' ? '▲' : '▼';
            } else {
                if (iconEl) iconEl.textContent = '⇅';
            }
        });

        if (filtered.length === 0) {
            const allMembers = state.getMembers();
            if (allMembers.length === 0) {
                participantsTableBody.innerHTML = `
                    <tr>
                        <td colspan="12">
                            <div class="table-empty-container">
                                <div class="table-empty-icon">👥</div>
                                <div class="table-empty-title">ยังไม่มีข้อมูลพนักงานในตาราง oneretail_member</div>
                                <div class="table-empty-desc">
                                    เริ่มนำเข้าข้อมูลพนักงานจากไฟล์ Excel (.xlsx / .xls / .csv) หรือคลิกเพิ่มพนักงานรายบุคคล
                                </div>
                                <button type="button" class="btn-primary btn-empty-upload" onclick="openExcelUploadModal()">
                                    <svg class="btn-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                                        <polyline points="17 8 12 3 7 8"/>
                                        <line x1="12" y1="3" x2="12" y2="15"/>
                                    </svg>
                                    <span>อัปโหลดไฟล์ Excel (.xlsx)</span>
                                </button>
                            </div>
                        </td>
                    </tr>
                `;
            } else {
                participantsTableBody.innerHTML = `
                    <tr>
                        <td colspan="12" class="table-empty" style="text-align: center; padding: 24px; color: var(--text-secondary);">
                            🔍 ไม่พบข้อมูลพนักงานที่ตรงกับเงื่อนไขการค้นหา
                        </td>
                    </tr>
                `;
            }
            renderParticipantsPagination(0, 1, 0, 0);
            return;
        }

        // Paginate: 30 items per page
        const totalFiltered = filtered.length;
        const totalPages = Math.max(1, Math.ceil(totalFiltered / PARTICIPANTS_PAGE_SIZE));
        if (participantsCurrentPage > totalPages) participantsCurrentPage = totalPages;
        if (participantsCurrentPage < 1) participantsCurrentPage = 1;
        const startIdx = (participantsCurrentPage - 1) * PARTICIPANTS_PAGE_SIZE;
        const endIdx = Math.min(startIdx + PARTICIPANTS_PAGE_SIZE, totalFiltered);
        const pageItems = filtered.slice(startIdx, endIdx);

        participantsTableBody.innerHTML = pageItems.map((m, idx) => {
            const globalRowNum = startIdx + idx + 1;
            const empId = m.employee_id || m.EmployeeID || m.id;
            const empName = m.emp_name || m.EmpName || m.name;
            const empBranch = m.emp_branch || m.EmpBranch || '-';
            const empZone = m.emp_zone || m.EmpZone || '-';
            const empRh = m.emp_rh || m.Group || m.department || '-';
            const empReward = m.emp_reward || '-';
            const empPosition = m.emp_position || m.EmpPosition || '-';
            const tableNo = m.Table || m.table || '-';
            const isWinner = winnerIds.has(empId);

            // Deterministic badge color for RH
            let grpColor = '#3b82f6';
            if (empRh.toLowerCase().includes('2')) grpColor = '#f97316';
            else if (empRh.toLowerCase().includes('3')) grpColor = '#10b981';
            else if (empRh.toLowerCase().includes('4')) grpColor = '#eab308';
            else if (empRh.toLowerCase().includes('5')) grpColor = '#a855f7';

            // ลงทะเบียน (วันและเวลา) - หากยังไม่มีข้อมูลใส่วันและเวลาให้แสดงสถานะ "ยังไม่ลงทะเบียน"
            let registeredHTML = `<span class="badge badge-neutral" style="font-size: 0.7rem; opacity: 0.55; padding: 2px 6px;">ยังไม่ลงทะเบียน</span>`;
            if (m.registered === true && m.registeredAt) {
                registeredHTML = `<span class="reg-time-badge" title="เวลาลงทะเบียน: ${m.registeredAt}"><span style="color: #10b981; margin-right: 3px;">●</span>${formatThaiDateTime(m.registeredAt)}</span>`;
            }

            // ผลสุ่มรางวัล (บันทึกลง oneretail_member และแสดงผล: หากได้รับรางวัล แสดงชื่อรางวัล, หากลงทะเบียนแล้ว รอสุ่ม, ยังไม่ลงทะเบียน แสดง -)
            const cleanEmpId = String(empId || '').trim();
            const pzFromMap = winnerPrizeMap.get(cleanEmpId) || winnerPrizeMap.get(cleanEmpId.padStart(5, '0')) || winnerPrizeMap.get(cleanEmpId.replace(/^0+/, ''));
            const pzTitle = (pzFromMap ? (pzFromMap.title || pzFromMap) : null) || m.wonPrize || m.prizeTitle || m.prizeResult || (isWinner ? 'ได้รับรางวัลแล้ว' : null);

            let prizeHTML = `<span class="empty-cell-dash">-</span>`;
            if (isWinner || m.hasWon || pzTitle) {
                const finalTitle = pzTitle || 'ได้รับรางวัลแล้ว';
                const pzIcon = (pzFromMap && pzFromMap.icon) ? pzFromMap.icon : '🎁';
                prizeHTML = `
                    <span class="badge badge-success winner-prize-pill" title="${finalTitle}">
                        <span>${pzIcon}</span>
                        <span class="winner-prize-name">${finalTitle}</span>
                    </span>
                `;
            } else if (m.registered === true && m.registeredAt) {
                prizeHTML = `<span class="badge badge-neutral" style="font-size: 0.72rem; padding: 2px 7px; color: #93c5fd; background: rgba(59, 130, 246, 0.12); border: 1px solid rgba(59, 130, 246, 0.3);">รอผลการสุ่ม</span>`;
            } else {
                prizeHTML = `<span class="empty-cell-dash">-</span>`;
            }

            return `
                <tr>
                    <td class="col-td-num" style="text-align: center; color: var(--text-secondary); font-size: 0.76rem; font-family: 'Kanit', sans-serif;">${globalRowNum}</td>
                    <td class="col-td-photo" style="text-align: center;" onclick="openCropperForMember('${empId}')">
                        ${getAvatarHTML(m, 28)}
                    </td>
                    <td class="col-td-id">
                        <span class="empid-badge">${empId}</span>
                    </td>
                    <td class="col-td-name" title="${empName}">
                        <strong>${empName}</strong>
                    </td>
                    <td style="font-size: 0.8rem; color: #cbd5e1;" title="${empBranch}">${empBranch}</td>
                    <td class="col-td-group" title="${empRh}">
                        <span class="team-pill-badge" style="background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.14); color: #ffffff;" title="${empRh}">
                            <span class="team-dot" style="background: ${grpColor};"></span>
                            <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${empRh}</span>
                        </span>
                    </td>
                    <td style="font-size: 0.8rem; color: #fde68a;" title="${empReward}">${empReward}</td>
                    <td class="col-td-member" style="text-align: center;">
                        ${(() => {
                            const ms = String(m.Member || m.member || '').trim().toLowerCase();
                            if (ms === 'guest') {
                                return `<span class="badge" style="font-size: 0.72rem; padding: 2px 8px; font-weight: 500; border-radius: 9999px; background: rgba(245, 158, 11, 0.18); color: #fcd34d; border: 1px solid rgba(251, 191, 36, 0.45);">Guest</span>`;
                            }
                            if (ms === 'member' || ms === 'mamber') {
                                return `<span class="badge badge-success" style="font-size: 0.72rem; padding: 2px 8px; font-weight: 500; border-radius: 9999px;">Member</span>`;
                            }
                            return `<span class="empty-cell-dash">-</span>`;
                        })()}
                    </td>
                    <td style="text-align: center;">
                        ${tableNo && tableNo !== '-' ? `<span class="badge badge-info" style="font-size: 0.74rem; padding: 2px 8px;">${tableNo}</span>` : `<span class="empty-cell-dash">-</span>`}
                    </td>
                    <td class="col-td-registered">
                        ${registeredHTML}
                    </td>
                    <td class="col-td-status" style="text-align: left;">
                        ${prizeHTML}
                    </td>
                    <td class="col-td-actions" style="text-align: center;">
                        <div style="display: inline-flex; gap: 5px; align-items: center; justify-content: center;">
                            <button type="button" class="btn-action-sm btn-secondary" onclick="openEditMemberModal('${empId}')" title="แก้ไขข้อมูลและรูปภาพพนักงาน">
                                ✏️ แก้ไข
                            </button>
                            <button type="button" class="btn-action-sm btn-action-del" onclick="deleteMemberItem('${empId}')" title="ลบข้อมูล">
                                🗑️
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        renderParticipantsPagination(totalFiltered, totalPages, startIdx, endIdx);
    }

    // Filter event listeners & Clear Controls
    const btnClearSearchParticipant = document.getElementById('btnClearSearchParticipant');
    const btnClearParticipantFilter = document.getElementById('btnClearParticipantFilter');

    window.clearParticipantSearchInput = function () {
        if (searchParticipantInput) {
            searchParticipantInput.value = '';
            if (btnClearSearchParticipant) btnClearSearchParticipant.style.display = 'none';
        }
    };

    if (searchParticipantInput) {
        searchParticipantInput.value = ''; // Always clear on load
        searchParticipantInput.setAttribute('autocomplete', 'off');
        searchParticipantInput.addEventListener('input', () => {
            participantsCurrentPage = 1;
            if (btnClearSearchParticipant) {
                btnClearSearchParticipant.style.display = searchParticipantInput.value.trim() ? 'flex' : 'none';
            }
            renderParticipants();
        });
        searchParticipantInput.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                participantsCurrentPage = 1;
                window.clearParticipantSearchInput();
                renderParticipants();
            }
        });
    }

    if (btnClearSearchParticipant && searchParticipantInput) {
        btnClearSearchParticipant.addEventListener('click', () => {
            window.clearParticipantSearchInput();
            renderParticipants();
            searchParticipantInput.focus();
        });
    }

    if (btnClearParticipantFilter) {
        btnClearParticipantFilter.addEventListener('click', () => {
            window.clearParticipantSearchInput();
            if (filterTeamSelect) filterTeamSelect.value = 'all';
            if (filterStatusSelect) filterStatusSelect.value = 'all';
            renderParticipants();
            showToast('ล้างการค้นหาและตัวกรองพนักงานทั้งหมดแล้ว 🔄');
            if (sound) sound.playClick();
        });
    }

    if (filterTeamSelect) filterTeamSelect.addEventListener('change', () => renderParticipants());
    if (filterStatusSelect) filterStatusSelect.addEventListener('change', () => renderParticipants());

    // Toggle Single Add Box
    if (btnToggleSingleAdd && singleAddBox) {
        btnToggleSingleAdd.addEventListener('click', () => {
            const isHidden = singleAddBox.style.display === 'none';
            singleAddBox.style.display = isHidden ? 'block' : 'none';
            btnToggleSingleAdd.innerHTML = isHidden ? '✕ ปิดฟอร์ม' : '<span>+ เพิ่มพนักงาน</span>';
        });
    }
    if (btnCloseSingleAdd && singleAddBox) {
        btnCloseSingleAdd.addEventListener('click', () => {
            singleAddBox.style.display = 'none';
            if (btnToggleSingleAdd) btnToggleSingleAdd.innerHTML = '<span>+ เพิ่มพนักงาน</span>';
        });
    }

    // ========================================================
    // LIGHTBOX 1: EXCEL UPLOAD MODAL (.xlsx, .xls, .csv)
    // ========================================================
    function formatFileSize(bytes) {
        if (!bytes) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    }

    function openExcelUploadModal() {
        if (!excelUploadModal) return;
        // Reset modal form
        if (excelFileInput) excelFileInput.value = '';
        if (selectedFileBadge) selectedFileBadge.style.display = 'none';
        if (excelParsedPreview) excelParsedPreview.style.display = 'none';
        if (confirmExcelUploadBtn) confirmExcelUploadBtn.disabled = true;
        pendingExcelRows = [];
        excelUploadModal.style.display = 'flex';
        if (sound) sound.playClick();
    }
    window.openExcelUploadModal = openExcelUploadModal;

    function closeExcelUploadModal() {
        if (excelUploadModal) excelUploadModal.style.display = 'none';
        pendingExcelRows = [];
    }
    window.closeExcelUploadModal = closeExcelUploadModal;

    if (btnOpenExcelModal) {
        btnOpenExcelModal.addEventListener('click', openExcelUploadModal);
    }
    if (closeExcelUploadModalBtn) {
        closeExcelUploadModalBtn.addEventListener('click', closeExcelUploadModal);
    }
    if (cancelExcelUploadBtn) {
        cancelExcelUploadBtn.addEventListener('click', closeExcelUploadModal);
    }
    if (excelUploadModal) {
        excelUploadModal.addEventListener('click', (e) => {
            if (e.target === excelUploadModal) closeExcelUploadModal();
        });
    }

    if (btnBrowseExcelFile && excelFileInput) {
        btnBrowseExcelFile.addEventListener('click', (e) => {
            e.stopPropagation();
            excelFileInput.click();
        });
    }

    if (excelModalDropzone && excelFileInput) {
        excelModalDropzone.addEventListener('click', (e) => {
            if (e.target !== btnBrowseExcelFile && !btnBrowseExcelFile.contains(e.target)) {
                excelFileInput.click();
            }
        });

        excelModalDropzone.addEventListener('dragover', (e) => {
            e.preventDefault();
            excelModalDropzone.classList.add('dragover');
        });
        excelModalDropzone.addEventListener('dragleave', () => {
            excelModalDropzone.classList.remove('dragover');
        });
        excelModalDropzone.addEventListener('drop', (e) => {
            e.preventDefault();
            excelModalDropzone.classList.remove('dragover');
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                handleExcelFile(e.dataTransfer.files[0]);
            }
        });

        excelFileInput.addEventListener('change', (e) => {
            if (e.target.files && e.target.files.length > 0) {
                handleExcelFile(e.target.files[0]);
            }
        });
    }

    function handleExcelFile(file) {
        if (!file) return;
        if (typeof XLSX === 'undefined') {
            alert('กำลังโหลดไลบรารี Excel กรุณาลองใหม่อีกครั้ง');
            return;
        }

        // Show selected file badge
        if (selectedFileBadge && selectedFileName && selectedFileSize) {
            selectedFileName.textContent = file.name;
            selectedFileSize.textContent = `(${formatFileSize(file.size)})`;
            selectedFileBadge.style.display = 'inline-flex';
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                const rawRows = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

                if (!rawRows || rawRows.length === 0) {
                    alert('ไฟล์ Excel ว่างเปล่า');
                    return;
                }

                // Detect headers and row mapping
                parseAndPreviewExcelRows(rawRows);
            } catch (err) {
                console.error('Excel parse error:', err);
                alert('เกิดข้อผิดพลาดในการอ่านไฟล์ Excel: ' + err.message);
            }
        };
        reader.readAsArrayBuffer(file);
    }

    function parseAndPreviewExcelRows(rawRows) {
        if (!rawRows || rawRows.length < 2) {
            alert('ไฟล์ Excel ต้องมีแถวหัวตารางและข้อมูลอย่างน้อย 1 รายการ');
            return;
        }

        // Detect 9-column header row (employee_id, emp_name, emp_branch, emp_zone, emp_rh, emp_reward, emp_position, Member, Table)
        let headerRowIdx = 0;
        let colEmpId = 0;
        let colEmpName = 1;
        let colBranch = 2;
        let colZone = 3;
        let colRh = 4;
        let colReward = 5;
        let colPosition = 6;
        let colMember = 7;
        let colTable = 8;

        for (let r = 0; r < Math.min(5, rawRows.length); r++) {
            const row = rawRows[r].map(c => String(c).toLowerCase().trim().replace(/[\s_-]/g, ''));
            const foundId = row.findIndex(c => c === 'employeeid' || c === 'empid' || c.includes('employeeid') || c.includes('รหัส'));
            const foundName = row.findIndex(c => c === 'empname' || c === 'name' || c.includes('empname') || c.includes('ชื่อ'));

            if (foundId !== -1 && foundName !== -1) {
                headerRowIdx = r;
                colEmpId = foundId;
                colEmpName = foundName;

                const foundBranch = row.findIndex(c => c === 'empbranch' || c.includes('branch') || c.includes('สาขา'));
                const foundZone = row.findIndex(c => c === 'empzone' || c.includes('zone') || c.includes('เขต'));
                const foundRh = row.findIndex(c => c === 'emprh' || c === 'rh' || c === 'group' || c.includes('กลุ่ม'));
                const foundReward = row.findIndex(c => c === 'empreward' || c.includes('reward') || c.includes('รางวัล'));
                const foundPosition = row.findIndex(c => c === 'empposition' || c.includes('position') || c.includes('ตำแหน่ง'));
                const foundMember = row.findIndex((c, idx) => idx !== foundId && idx !== foundName && (c === 'member' || c === 'mamber' || c.includes('member') || c.includes('สมาชิก')));
                const foundTable = row.findIndex(c => c === 'table' || c.includes('table') || c.includes('โต๊ะ'));

                colBranch = foundBranch !== -1 ? foundBranch : -1;
                colZone = foundZone !== -1 ? foundZone : -1;
                colRh = foundRh !== -1 ? foundRh : -1;
                colReward = foundReward !== -1 ? foundReward : -1;
                colPosition = foundPosition !== -1 ? foundPosition : -1;
                colMember = foundMember !== -1 ? foundMember : -1;
                colTable = foundTable !== -1 ? foundTable : -1;
                break;
            }
        }

        const getCell = (row, idx) => (idx !== -1 && row[idx] !== undefined && row[idx] !== null) ? String(row[idx]).trim() : '';

        const parsedMembers = [];
        for (let r = headerRowIdx + 1; r < rawRows.length; r++) {
            const row = rawRows[r];
            if (!row || row.length === 0) continue;

            const id = getCell(row, colEmpId);
            const name = getCell(row, colEmpName);
            const branch = getCell(row, colBranch);
            const zone = getCell(row, colZone);
            const rh = getCell(row, colRh);
            const reward = getCell(row, colReward);
            const position = getCell(row, colPosition);
            const tableNo = getCell(row, colTable);
            const group = rh || zone || '';

            let memberStatus = '';
            const rawMem = getCell(row, colMember);
            if (rawMem) {
                const lowerMem = rawMem.toLowerCase();
                if (lowerMem === 'guest') {
                    memberStatus = 'Guest';
                } else if (lowerMem === 'member' || lowerMem === 'mamber' || lowerMem === 'yes' || lowerMem === 'true' || lowerMem === '1' || lowerMem === 'สมาชิก' || (rawMem !== '-' && rawMem !== '0' && lowerMem !== 'false' && lowerMem !== 'no')) {
                    memberStatus = 'Member';
                }
            }

            if (id && name) {
                parsedMembers.push({
                    employee_id: id,
                    EmployeeID: id,
                    emp_name: name,
                    EmpName: name,
                    emp_branch: branch,
                    emp_zone: zone,
                    emp_rh: rh,
                    emp_reward: reward,
                    emp_position: position,
                    Member: memberStatus,
                    member: memberStatus,
                    Table: tableNo,
                    Group: group
                });
            }
        }

        if (parsedMembers.length === 0) {
            alert('ไม่พบข้อมูลพนักงานที่ถูกต้องในไฟล์ Excel (ต้องมีคอลัมน์ employee_id และ emp_name)');
            return;
        }

        pendingExcelRows = parsedMembers;

        if (excelParsedSummary) {
            excelParsedSummary.innerHTML = `พบข้อมูลพนักงานทั้งหมด <strong>${parsedMembers.length}</strong> รายการ จากไฟล์ Excel:`;
        }
        if (excelModalPreviewTableBody) {
            excelModalPreviewTableBody.innerHTML = parsedMembers.slice(0, 8).map((m, idx) => `
                <tr>
                    <td style="text-align: center; color: var(--text-secondary);">${idx + 1}</td>
                    <td><span class="empid-badge">${m.employee_id}</span></td>
                    <td><strong>${m.emp_name}</strong></td>
                    <td style="font-size: 0.78rem;">${m.emp_branch || '-'}</td>
                    <td style="font-size: 0.78rem;">${m.emp_zone || '-'}</td>
                    <td><span class="badge badge-info" style="font-size: 0.72rem;">${m.emp_rh || '-'}</span></td>
                    <td style="font-size: 0.78rem; color: #fde68a;">${m.emp_reward || '-'}</td>
                    <td style="font-size: 0.78rem;">${m.emp_position || '-'}</td>
                    <td style="text-align: center;">${m.Member ? `<span class="badge badge-success" style="font-size: 0.72rem;">Member</span>` : `-`}</td>
                    <td style="text-align: center;">${m.Table || '-'}</td>
                </tr>
            `).join('') + (parsedMembers.length > 8 ? `<tr><td colspan="10" style="text-align:center; color: var(--text-secondary); padding: 8px;">... และอีก ${parsedMembers.length - 8} รายการ</td></tr>` : '');
        }

        if (excelParsedPreview) {
            excelParsedPreview.style.display = 'block';
        }

        if (confirmExcelUploadBtn) {
            confirmExcelUploadBtn.disabled = false;
        }
    }

    // Confirm Excel Import
    if (confirmExcelUploadBtn) {
        confirmExcelUploadBtn.addEventListener('click', () => {
            if (!pendingExcelRows || pendingExcelRows.length === 0) return;

            const modeRadios = document.getElementsByName('importModeRadio');
            let mode = 'append';
            for (let r of modeRadios) {
                if (r.checked) {
                    mode = r.value;
                    break;
                }
            }

            const rowsToImport = [...pendingExcelRows];

            // 1. ปิดหน้า Lightbox ทันที ไม่ให้ค้างบนหน้าจอ
            closeExcelUploadModal();
            if (excelFileInput) excelFileInput.value = '';
            pendingExcelRows = [];

            // 2. บันทึกลงตาราง oneretail_member ใน Local State เพื่อแสดงผลทันที
            state.importMembers(rowsToImport, mode);
            renderAll();
            if (sound) sound.playClick();

            showToast(`กำลังบันทึกข้อมูล ${rowsToImport.length} ท่านลงใน Firebase (oneretail_member)...`);

            // 3. บันทึกตรงไปยัง Firebase Cloud Firestore ตาราง oneretail_member
            if (window.FirebaseSync && typeof window.FirebaseSync.importMembersToCloud === 'function') {
                window.FirebaseSync.importMembersToCloud(rowsToImport, mode).then(res => {
                    if (res && res.success) {
                        showToast(`✅ บันทึกข้อมูล ${rowsToImport.length} ท่านลงใน Firebase ตาราง oneretail_member เรียบร้อยแล้ว`);
                        renderAll();
                    } else {
                        showToast(`⚠️ บันทึกข้อมูลในเครื่องแล้ว (Firebase: ${res?.error || 'เชื่อมต่อขัดข้อง'})`);
                    }
                }).catch(err => {
                    console.error('[Admin] Firebase write error:', err);
                    showToast(`⚠️ บันทึกในเครื่องเรียบร้อย (Firebase: ${err.message})`);
                });
            } else {
                showToast(`นำเข้าสำเร็จ ${rowsToImport.length} ท่าน! (บันทึกลงตาราง oneretail_member เรียบร้อย)`);
            }
        });
    }

    if (btnSwitchToTextPaste) {
        btnSwitchToTextPaste.addEventListener('click', () => {
            closeExcelUploadModal();
            if (importModal) importModal.style.display = 'flex';
        });
    }

    // ========================================================
    // LIGHTBOX 2: CONFIRM DELETE ALL MEMBERS MODAL (PASSWORD: 111111)
    // ========================================================
    const deleteAdminPasswordInput = document.getElementById('deleteAdminPasswordInput');
    const deletePasswordErrorMsg = document.getElementById('deletePasswordErrorMsg');

    function resetDeleteModalState() {
        if (deleteAdminPasswordInput) {
            deleteAdminPasswordInput.value = '';
        }
        if (deletePasswordErrorMsg) {
            deletePasswordErrorMsg.style.display = 'none';
        }
        if (confirmDeleteAllBtn) {
            confirmDeleteAllBtn.disabled = true;
            confirmDeleteAllBtn.style.opacity = '0.45';
            confirmDeleteAllBtn.style.cursor = 'not-allowed';
        }
    }

    function openDeleteAllModal() {
        const members = state.getMembers();
        if (members.length === 0) {
            alert('ไม่มีข้อมูลพนักงานในตาราง oneretail_member ให้ลบ');
            return;
        }
        if (deleteModalCount) {
            deleteModalCount.textContent = members.length;
        }
        resetDeleteModalState();
        if (confirmDeleteAllModal) {
            confirmDeleteAllModal.style.display = 'flex';
        }
        if (deleteAdminPasswordInput) {
            setTimeout(() => deleteAdminPasswordInput.focus(), 120);
        }
        if (sound) sound.playClick();
    }
    window.openDeleteAllModal = openDeleteAllModal;

    function closeDeleteAllModal() {
        if (confirmDeleteAllModal) {
            confirmDeleteAllModal.style.display = 'none';
        }
        resetDeleteModalState();
    }
    window.closeDeleteAllModal = closeDeleteAllModal;

    if (btnOpenDeleteModal) {
        btnOpenDeleteModal.addEventListener('click', openDeleteAllModal);
    }
    if (closeDeleteAllModalBtn) {
        closeDeleteAllModalBtn.addEventListener('click', closeDeleteAllModal);
    }
    if (cancelDeleteAllModalBtn) {
        cancelDeleteAllModalBtn.addEventListener('click', closeDeleteAllModal);
    }
    if (confirmDeleteAllModal) {
        confirmDeleteAllModal.addEventListener('click', (e) => {
            if (e.target === confirmDeleteAllModal) closeDeleteAllModal();
        });
    }

    if (deleteAdminPasswordInput && confirmDeleteAllBtn) {
        deleteAdminPasswordInput.addEventListener('input', () => {
            const pwd = deleteAdminPasswordInput.value.trim();
            if (pwd === '111111') {
                confirmDeleteAllBtn.disabled = false;
                confirmDeleteAllBtn.style.opacity = '1';
                confirmDeleteAllBtn.style.cursor = 'pointer';
                if (deletePasswordErrorMsg) deletePasswordErrorMsg.style.display = 'none';
            } else {
                confirmDeleteAllBtn.disabled = true;
                confirmDeleteAllBtn.style.opacity = '0.45';
                confirmDeleteAllBtn.style.cursor = 'not-allowed';
                if (pwd.length >= 6 && deletePasswordErrorMsg) {
                    deletePasswordErrorMsg.style.display = 'block';
                } else if (deletePasswordErrorMsg) {
                    deletePasswordErrorMsg.style.display = 'none';
                }
            }
        });

        deleteAdminPasswordInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !confirmDeleteAllBtn.disabled) {
                confirmDeleteAllBtn.click();
            }
        });
    }

    if (confirmDeleteAllBtn) {
        confirmDeleteAllBtn.addEventListener('click', () => {
            if (deleteAdminPasswordInput && deleteAdminPasswordInput.value.trim() !== '111111') {
                if (deletePasswordErrorMsg) deletePasswordErrorMsg.style.display = 'block';
                deleteAdminPasswordInput.focus();
                return;
            }
            const res = state.clearAllMembers();
            closeDeleteAllModal();
            showToast(res.message || 'ลบข้อมูลพนักงานทั้งหมดออกจากตาราง oneretail_member เรียบร้อยแล้ว');
            if (sound) sound.playClick();
            renderAll();

            if (window.FirebaseSync && typeof window.FirebaseSync.clearAllMembersFromCloud === 'function') {
                window.FirebaseSync.clearAllMembersFromCloud().then(() => {
                    console.log('[Admin] Cleared all members in Firebase oneretail_member');
                }).catch(err => {
                    console.error('[Admin] Error clearing members from Firebase:', err);
                });
            }
        });
    }

    // Export current members to Excel
    if (btnExportExcel) {
        btnExportExcel.addEventListener('click', () => {
            const members = state.getMembers();
            if (members.length === 0) {
                alert('ยังไม่มีข้อมูลสมาชิกในตาราง oneretail_member ให้ส่งออก');
                return;
            }

            const winners = state.getWinners();
            const winnerPrizeMap = new Map();
            winners.forEach(w => {
                const wId = String(w.empId || w.participant?.id || '').trim();
                if (wId) winnerPrizeMap.set(wId, w.prizeTitle || w.prize?.title || 'ได้รับรางวัล');
            });

            const exportData = members.map((m, idx) => ({
                'employee_id': m.employee_id || m.EmployeeID || m.id || '',
                'emp_name': m.emp_name || m.EmpName || m.name || '',
                'emp_branch': m.emp_branch || m.EmpBranch || '',
                'emp_zone': m.emp_zone || m.EmpZone || '',
                'emp_rh': m.emp_rh || m.Group || m.department || '',
                'emp_reward': m.emp_reward || '',
                'emp_position': m.emp_position || m.EmpPosition || '',
                'Member': (() => {
                    const ms = String(m.Member || m.member || '').trim().toLowerCase();
                    if (ms === 'guest') return 'Guest';
                    if (ms === 'member' || ms === 'mamber') return 'Member';
                    return '';
                })(),
                'Table': m.Table || m.table || '',
                'ลงทะเบียน': (m.registered === true && m.registeredAt) ? formatThaiDateTime(m.registeredAt) : (m.registered === true ? 'ลงทะเบียนแล้ว' : 'ยังไม่ลงทะเบียน'),
                'ผลสุ่มรางวัล': winnerPrizeMap.get(String(m.employee_id || m.EmployeeID || m.id || '').trim()) || 'มีสิทธิ์ลุ้น'
            }));

            const wb = XLSX.utils.book_new();
            const ws = XLSX.utils.json_to_sheet(exportData);
            XLSX.utils.book_append_sheet(wb, ws, 'oneretail_member');
            XLSX.writeFile(wb, `oneretail_member_export_${new Date().toISOString().slice(0, 10)}.xlsx`);
            showToast(`ส่งออกข้อมูลสมาชิก ${members.length} ท่านเป็นไฟล์ Excel สำเร็จ`);
        });
    }

    // ========================================================
    // BULK IMPORT TEXT / CSV MODAL
    // ========================================================
    if (importCsvBtn && importModal) {
        importCsvBtn.addEventListener('click', () => importModal.style.display = 'flex');
    }
    if (importCloseBtn && importModal) {
        importCloseBtn.addEventListener('click', () => importModal.style.display = 'none');
    }
    if (importCancelBtn && importModal) {
        importCancelBtn.addEventListener('click', () => importModal.style.display = 'none');
    }
    if (importSubmitBtn && importTextarea) {
        importSubmitBtn.addEventListener('click', () => {
            const raw = importTextarea.value.trim();
            if (!raw) return;

            const lines = raw.split('\n');
            const newMembers = [];

            lines.forEach((line) => {
                const parts = line.split(/[,\t]/).map(s => s.trim().replace(/^["']|["']$/g, ''));
                if (parts.length >= 2) {
                    const id = parts[0];
                    const name = parts[1];
                    const grp = parts[2] || 'Team A';
                    let memberStatus = '';
                    if (parts[3] !== undefined && parts[3] !== null) {
                        const rawMem = String(parts[3]).trim().toLowerCase();
                        if (rawMem === 'member' || rawMem === 'mamber' || rawMem === '1' || rawMem === 'yes' || rawMem === 'true' || rawMem === 'สมาชิก') {
                            memberStatus = 'Member';
                        }
                    }

                    if (id && name) {
                        newMembers.push({
                            EmployeeID: id,
                            EmpName: name,
                            Group: grp,
                            Member: memberStatus,
                            member: memberStatus
                        });
                    }
                }
            });

            if (newMembers.length > 0) {
                state.importMembers(newMembers, 'append');
                showToast(`นำเข้ารายชื่อสำเร็จ ${newMembers.length} ท่าน!`);
                importTextarea.value = '';
                importModal.style.display = 'none';
                renderAll();
            } else {
                alert('ไม่พบข้อมูล หรือรูปแบบข้อมูลไม่ถูกต้อง (ต้องมีอย่างน้อย: EmployeeID, EmpName)');
            }
        });
    }

    // ========================================================
    // SINGLE ADD MEMBER FORM (oneretail_member)
    // ========================================================
    if (avatarPreviewBox && btnChoosePhoto && partPhotoInput) {
        avatarPreviewBox.addEventListener('click', () => partPhotoInput.click());
        btnChoosePhoto.addEventListener('click', () => partPhotoInput.click());

        partPhotoInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;
            openCropperForFile(file, null, (croppedBase64) => {
                currentNewPhotoBase64 = croppedBase64;
                avatarPreviewImg.src = croppedBase64;
                avatarPreviewImg.style.display = 'block';
                avatarPlaceholder.style.display = 'none';
                if (btnRemovePhoto) btnRemovePhoto.style.display = 'inline-block';
            });
        });
    }

    if (btnRemovePhoto) {
        btnRemovePhoto.addEventListener('click', () => {
            currentNewPhotoBase64 = '';
            partPhotoInput.value = '';
            avatarPreviewImg.src = '';
            avatarPreviewImg.style.display = 'none';
            avatarPlaceholder.style.display = 'flex';
            btnRemovePhoto.style.display = 'none';
        });
    }

    if (addParticipantForm) {
        addParticipantForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const empId = document.getElementById('partId').value.trim();
            const empName = document.getElementById('partName').value.trim();
            const group = document.getElementById('partDept').value.trim() || 'Team A';
            const partMemberEl = document.getElementById('partMember');
            const memberStatus = partMemberEl ? partMemberEl.value : 'Member';

            if (!empId) {
                alert('กรุณากรอกรหัสพนักงาน');
                document.getElementById('partId').focus();
                return;
            }
            if (!empName) {
                alert('กรุณากรอกชื่อ-นามสกุลพนักงาน');
                document.getElementById('partName').focus();
                return;
            }

            let finalPhoto = currentNewPhotoBase64 || '';
            if (finalPhoto && window.FirebaseStorageManager) {
                try {
                    showToast('กำลังปรับขนาดและอัปโหลดรูปภาพสู่ Firebase Storage...');
                    const uploadRes = await window.FirebaseStorageManager.uploadMemberPhoto(empId, finalPhoto);
                    finalPhoto = uploadRes.downloadUrl || uploadRes.dataUrl;
                } catch (fbErr) {
                    console.warn('[Admin] Firebase upload warning:', fbErr);
                }
            }

            const res = state.addMember({
                EmployeeID: empId,
                EmpName: empName,
                Group: group,
                Member: memberStatus,
                photo: finalPhoto
            });

            if (!res.success) {
                alert(res.message);
                return;
            }

            if (window.FirebaseSync && typeof window.FirebaseSync.saveMember === 'function') {
                window.FirebaseSync.saveMember({
                    EmployeeID: empId,
                    EmpName: empName,
                    Group: group,
                    Member: memberStatus,
                    photo: finalPhoto,
                    registered: null,
                    registeredAt: null,
                    chosenTeam: null,
                    prize: null
                }).catch(err => console.error('[Admin] Firebase saveMember error:', err));
            }

            // Reset form
            addParticipantForm.reset();
            currentNewPhotoBase64 = '';
            if (avatarPreviewImg) avatarPreviewImg.style.display = 'none';
            if (avatarPlaceholder) avatarPlaceholder.style.display = 'flex';
            if (btnRemovePhoto) btnRemovePhoto.style.display = 'none';

            renderAll();
            showToast(res.message);
            if (sound) sound.playClick();
        });
    }

    // ========================================================
    // INTEGRATED EDIT MEMBER MODAL & INLINE PHOTO CROPPER
    // ========================================================
    const editCropper = {
        ctx: null,
        previewCtx: null,
        img: null,
        originalImgSrc: '',
        scale: 1.0,
        offsetX: 0,
        offsetY: 0,
        rotation: 0,
        isDragging: false,
        dragStartX: 0,
        dragStartY: 0,
        imgBaseX: 0,
        imgBaseY: 0,
        canvasSize: 260,
        cropSize: 200,
        hasPhoto: false,
        photoChanged: false
    };

    function initEditCropperCanvas() {
        if (!editCropCanvas) return;
        editCropper.ctx = editCropCanvas.getContext('2d');
        editCropper.previewCtx = editCropPreviewCanvas ? editCropPreviewCanvas.getContext('2d') : null;
    }

    function updateEditZoomLabel(scale) {
        if (!editZoomLevelText) return;
        const pct = Math.round(scale * 100);
        if (pct < 100) {
            const shrink = 100 - pct;
            editZoomLevelText.textContent = `${pct}% (ย่อ -${shrink}%)`;
        } else if (pct > 100) {
            const grow = pct - 100;
            editZoomLevelText.textContent = `${pct}% (+${grow}%)`;
        } else {
            editZoomLevelText.textContent = '100%';
        }
    }

    function renderEditCropper() {
        if (!editCropper.ctx) return;
        const ctx = editCropper.ctx;
        const w = editCropper.canvasSize;
        const h = editCropper.canvasSize;

        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#050b18';
        ctx.fillRect(0, 0, w, h);

        if (!editCropper.hasPhoto || !editCropper.img) {
            // Placeholder when no photo
            ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
            ctx.font = '36px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('👤', w / 2, h / 2 - 10);
            ctx.font = '12px "Kanit", sans-serif';
            ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.fillText('ยังไม่มีรูปภาพ (คลิกเลือกรูปภาพ)', w / 2, h / 2 + 25);
            renderEditCropperPreview();
            return;
        }

        ctx.save();
        ctx.translate(w / 2 + editCropper.offsetX, h / 2 + editCropper.offsetY);
        ctx.rotate((editCropper.rotation * Math.PI) / 180);
        ctx.scale(editCropper.scale, editCropper.scale);

        const imgW = editCropper.img.width;
        const imgH = editCropper.img.height;
        ctx.drawImage(editCropper.img, -imgW / 2, -imgH / 2);
        ctx.restore();

        renderEditCropperPreview();
    }

    function renderEditCropperPreview() {
        if (!editCropper.previewCtx) return;
        const pCtx = editCropper.previewCtx;
        const pw = 48;
        const ph = 48;

        pCtx.clearRect(0, 0, pw, ph);

        if (!editCropper.hasPhoto || !editCropper.img) {
            pCtx.fillStyle = '#1e293b';
            pCtx.fillRect(0, 0, pw, ph);
            pCtx.fillStyle = '#94a3b8';
            pCtx.font = '20px sans-serif';
            pCtx.textAlign = 'center';
            pCtx.textBaseline = 'middle';
            pCtx.fillText('👤', pw / 2, ph / 2);
            return;
        }

        pCtx.save();
        pCtx.beginPath();
        pCtx.arc(pw / 2, ph / 2, pw / 2, 0, Math.PI * 2);
        pCtx.closePath();
        pCtx.clip();

        const sourceSize = editCropper.cropSize;
        const sourceX = (editCropper.canvasSize - sourceSize) / 2;
        const sourceY = (editCropper.canvasSize - sourceSize) / 2;

        pCtx.drawImage(editCropCanvas, sourceX, sourceY, sourceSize, sourceSize, 0, 0, pw, ph);
        pCtx.restore();
    }

    function setEditCropperZoom(newScale, isUserAction = false) {
        // Allow zooming out down to 0.30 (-70% shrink) up to 3.0x zoom
        editCropper.scale = Math.min(3.0, Math.max(0.30, newScale));
        if (isUserAction) {
            editCropper.photoChanged = true;
        }
        if (editZoomRangeInput) editZoomRangeInput.value = editCropper.scale.toFixed(2);
        updateEditZoomLabel(editCropper.scale);
        renderEditCropper();
    }

    // Auto-detect and trim baked-in black sidebars from previously cropped images
    function trimBakedBlackBorders(img) {
        try {
            // Guard against remote URLs or empty images: only inspect local data URLs
            // to completely prevent Canvas tainting SecurityError
            if (!img || !img.src || !img.src.startsWith('data:')) {
                return null;
            }
            const c = document.createElement('canvas');
            c.width = img.width;
            c.height = img.height;
            const ctx = c.getContext('2d');
            ctx.drawImage(img, 0, 0);
            const imgData = ctx.getImageData(0, 0, img.width, img.height);
            const d = imgData.data;
            const w = img.width;
            const h = img.height;

            const isDarkPixel = (x, y) => {
                const idx = (y * w + x) * 4;
                return d[idx] < 28 && d[idx + 1] < 28 && d[idx + 2] < 42;
            };

            const isColDark = (x) => {
                let darkCount = 0;
                const step = 2;
                const samples = Math.floor(h / step);
                for (let y = 0; y < h; y += step) {
                    if (isDarkPixel(x, y)) darkCount++;
                }
                return (darkCount / samples) > 0.85;
            };

            let left = 0;
            while (left < w * 0.35 && isColDark(left)) left++;

            let right = w - 1;
            while (right > w * 0.65 && isColDark(right)) right--;

            if (left > 3 || right < w - 4) {
                const trimmedW = right - left + 1;
                const outCanvas = document.createElement('canvas');
                outCanvas.width = trimmedW;
                outCanvas.height = h;
                const outCtx = outCanvas.getContext('2d');
                outCtx.drawImage(c, left, 0, trimmedW, h, 0, 0, trimmedW, h);
                return outCanvas.toDataURL('image/jpeg', 0.95);
            }
        } catch (e) {
            console.warn('trimBakedBlackBorders error', e);
        }
        return null;
    }

    // Auto-scale and center photo so it covers the circular crop guide completely without black sidebars
    function autoFitAndCenterCropper(img) {
        editCropper.offsetX = 0;
        editCropper.offsetY = 0;
        editCropper.rotation = 0;

        const cropSize = editCropper.cropSize; // 200
        const minDim = Math.min(img.width, img.height);
        const coverScale = cropSize / minDim;
        editCropper.scale = Math.max(1.0, Math.round(coverScale * 100) / 100);

        if (editZoomRangeInput) {
            editZoomRangeInput.value = editCropper.scale.toFixed(2);
        }
        updateEditZoomLabel(editCropper.scale);
        renderEditCropper();
    }

    function resetEditCropper() {
        if (editCropper.img) {
            autoFitAndCenterCropper(editCropper.img);
        } else {
            editCropper.offsetX = 0;
            editCropper.offsetY = 0;
            editCropper.rotation = 0;
            editCropper.scale = 1.0;
            if (editZoomRangeInput) editZoomRangeInput.value = '1.0';
            updateEditZoomLabel(1.0);
            renderEditCropper();
        }
    }

    function loadEditCropperImage(src) {
        initEditCropperCanvas();
        if (!src || src.length < 30) {
            editCropper.img = null;
            editCropper.originalImgSrc = '';
            editCropper.hasPhoto = false;
            renderEditCropper();
            return;
        }

        editCropper.originalImgSrc = src;
        const isRemote = typeof src === 'string' && (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('//'));

        const img = new Image();
        if (isRemote) {
            img.crossOrigin = 'anonymous';
        }

        img.onload = () => {
            const trimmedDataUrl = trimBakedBlackBorders(img);
            if (trimmedDataUrl) {
                const cleanedImg = new Image();
                cleanedImg.onload = () => {
                    editCropper.img = cleanedImg;
                    editCropper.hasPhoto = true;
                    autoFitAndCenterCropper(cleanedImg);
                };
                cleanedImg.src = trimmedDataUrl;
            } else {
                editCropper.img = img;
                editCropper.hasPhoto = true;
                autoFitAndCenterCropper(img);
            }
        };

        img.onerror = () => {
            // If crossOrigin load failed (e.g. CORS not permitted on origin), retry without crossOrigin so user can view photo
            if (isRemote && img.crossOrigin) {
                const fallbackImg = new Image();
                fallbackImg.onload = () => {
                    editCropper.img = fallbackImg;
                    editCropper.hasPhoto = true;
                    autoFitAndCenterCropper(fallbackImg);
                };
                fallbackImg.onerror = () => {
                    editCropper.img = null;
                    editCropper.originalImgSrc = '';
                    editCropper.hasPhoto = false;
                    renderEditCropper();
                };
                fallbackImg.src = src;
                return;
            }
            editCropper.img = null;
            editCropper.originalImgSrc = '';
            editCropper.hasPhoto = false;
            renderEditCropper();
        };

        img.src = src;
    }

    // Drag / Pan interaction on editCropCanvasWrapper
    if (editCropCanvasWrapper) {
        const handleStart = (clientX, clientY) => {
            if (!editCropper.hasPhoto) return;
            editCropper.isDragging = true;
            editCropper.dragStartX = clientX;
            editCropper.dragStartY = clientY;
            editCropper.imgBaseX = editCropper.offsetX;
            editCropper.imgBaseY = editCropper.offsetY;
        };

        const handleMove = (clientX, clientY) => {
            if (!editCropper.isDragging) return;
            const dx = clientX - editCropper.dragStartX;
            const dy = clientY - editCropper.dragStartY;
            if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
                editCropper.photoChanged = true;
            }
            editCropper.offsetX = editCropper.imgBaseX + dx;
            editCropper.offsetY = editCropper.imgBaseY + dy;
            renderEditCropper();
        };

        const handleEnd = () => {
            editCropper.isDragging = false;
        };

        editCropCanvasWrapper.addEventListener('mousedown', (e) => handleStart(e.clientX, e.clientY));
        window.addEventListener('mousemove', (e) => {
            if (editCropper.isDragging) handleMove(e.clientX, e.clientY);
        });
        window.addEventListener('mouseup', handleEnd);

        editCropCanvasWrapper.addEventListener('touchstart', (e) => {
            if (e.touches.length === 1) handleStart(e.touches[0].clientX, e.touches[0].clientY);
        }, { passive: true });

        window.addEventListener('touchmove', (e) => {
            if (e.touches.length === 1 && editCropper.isDragging) handleMove(e.touches[0].clientX, e.touches[0].clientY);
        }, { passive: true });

        window.addEventListener('touchend', handleEnd);

        editCropCanvasWrapper.addEventListener('wheel', (e) => {
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.08 : -0.08;
            setEditCropperZoom(editCropper.scale + delta, true);
        }, { passive: false });
    }

    if (editZoomRangeInput) {
        editZoomRangeInput.addEventListener('input', (e) => setEditCropperZoom(parseFloat(e.target.value), true));
    }
    if (btnEditZoomIn) btnEditZoomIn.addEventListener('click', () => setEditCropperZoom(editCropper.scale + 0.1, true));
    if (btnEditZoomOut) btnEditZoomOut.addEventListener('click', () => setEditCropperZoom(editCropper.scale - 0.1, true));
    if (btnEditResetCrop) {
        btnEditResetCrop.addEventListener('click', () => {
            editCropper.photoChanged = true;
            resetEditCropper();
        });
    }
    if (btnEditRotateCrop) {
        btnEditRotateCrop.addEventListener('click', () => {
            editCropper.photoChanged = true;
            editCropper.rotation = (editCropper.rotation + 90) % 360;
            renderEditCropper();
        });
    }

    if (btnEditBrowsePhoto && editPhotoFileInput) {
        btnEditBrowsePhoto.addEventListener('click', () => editPhotoFileInput.click());
    }

    if (editPhotoFileInput) {
        editPhotoFileInput.addEventListener('change', (e) => {
            if (e.target.files && e.target.files[0]) {
                editCropper.photoChanged = true;
                const reader = new FileReader();
                reader.onload = (re) => loadEditCropperImage(re.target.result);
                reader.readAsDataURL(e.target.files[0]);
            }
        });
    }

    if (btnEditRemovePhoto) {
        btnEditRemovePhoto.addEventListener('click', () => {
            editCropper.photoChanged = true;
            editCropper.img = null;
            editCropper.hasPhoto = false;
            editCropper.originalImgSrc = '';
            if (editPhotoFileInput) editPhotoFileInput.value = '';
            renderEditCropper();
            showToast('นำรูปภาพออกเรียบร้อย (คลิกบันทึกเพื่อยืนยัน)');
        });
    }

    window.openEditMemberModal = function (empId) {
        const members = state.getMembers();
        const member = members.find(m => (m.EmployeeID || m.id) === empId);
        if (!member) return;

        editCropper.photoChanged = false; // Reset modification flag when opening modal

        editOriginalEmpId.value = empId;
        editEmpIdInput.value = member.EmployeeID || member.id;
        editEmpNameInput.value = member.EmpName || member.name;
        const editEmpBranchInput = document.getElementById('editEmpBranchInput');
        const editEmpZoneInput = document.getElementById('editEmpZoneInput');
        if (editEmpBranchInput) editEmpBranchInput.value = String(member.emp_branch || member.EmpBranch || member.branch || '').trim();
        if (editEmpZoneInput) editEmpZoneInput.value = String(member.emp_zone || member.EmpZone || member.zone || '').trim();
        editGroupInput.value = member.Group || member.department || 'Team A';
        if (editPreviewNameDisplay) editPreviewNameDisplay.textContent = member.EmpName || member.name;

        // Set emp_reward dropdown
        const editEmpRewardSelect = document.getElementById('editEmpRewardSelect');
        if (editEmpRewardSelect) {
            const rawReward = String(member.emp_reward || member.EmpReward || '').trim();
            const normReward = rawReward.toLowerCase().replace(/\s+/g, ' ');
            if (normReward === 'grand ambassador') editEmpRewardSelect.value = 'Grand Ambassador';
            else if (normReward === 'ambassador') editEmpRewardSelect.value = 'Ambassador';
            else if (normReward === 'diamond') editEmpRewardSelect.value = 'Diamond';
            else editEmpRewardSelect.value = '';
        }

        // Set Registration Status Select
        if (editRegisteredStatusSelect) {
            editRegisteredStatusSelect.value = (member.registered === true || member.isRegistered === true) ? 'yes' : 'no';
        }

        // Set Table (ที่นั่ง / โต๊ะ) input & populate filterable datalist from oneretail_member
        const editEmpTableInput = document.getElementById('editEmpTableInput');
        const editEmpTableDatalist = document.getElementById('editEmpTableDatalist');
        if (editEmpTableDatalist) {
            const tableCounts = new Map();
            members.forEach(m => {
                const t = String(m.Table || m.table || '').trim();
                if (t && t !== '-') {
                    tableCounts.set(t, (tableCounts.get(t) || 0) + 1);
                }
            });
            const sortedTables = Array.from(tableCounts.keys()).sort((a, b) =>
                a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
            );
            editEmpTableDatalist.innerHTML = '';
            sortedTables.forEach(t => {
                const opt = document.createElement('option');
                opt.value = t;
                opt.textContent = `โต๊ะ ${t} (${tableCounts.get(t)} คน)`;
                editEmpTableDatalist.appendChild(opt);
            });
        }
        if (editEmpTableInput) {
            editEmpTableInput.value = String(member.Table || member.table || '').trim();
        }

        // Set Member Status Select
        if (editMemberStatusSelect) {
            const rawMemLower = String(member.Member || member.member || '').trim().toLowerCase();
            if (rawMemLower === 'guest') editMemberStatusSelect.value = 'Guest';
            else if (rawMemLower === 'member' || rawMemLower === 'mamber') editMemberStatusSelect.value = 'Member';
            else editMemberStatusSelect.value = '';
        }

        // Load member photo into the integrated cropper (prefer uncropped originalPhoto if available)
        const photoSrc = member.originalPhoto || member.photo || '';
        loadEditCropperImage(photoSrc);

        if (editMemberModal) editMemberModal.style.display = 'flex';
        if (sound) sound.playClick();
    };

    if (closeEditModalBtn) closeEditModalBtn.addEventListener('click', () => editMemberModal.style.display = 'none');
    if (cancelEditModalBtn) cancelEditModalBtn.addEventListener('click', () => editMemberModal.style.display = 'none');

    if (editMemberForm) {
        editMemberForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const origId = editOriginalEmpId.value;
                const newId = editEmpIdInput.value.trim();
                const newName = editEmpNameInput.value.trim();
                const newGroup = editGroupInput.value.trim() || 'Team A';

                if (!newId) {
                    alert('กรุณากรอกรหัสพนักงาน');
                    editEmpIdInput.focus();
                    return;
                }
                if (!newName) {
                    alert('กรุณากรอกชื่อ-นามสกุลพนักงาน');
                    editEmpNameInput.focus();
                    return;
                }

                const existingMember = state.getMembers().find(m => (m.EmployeeID || m.id) === origId);

                // Determine photo data:
                // Case 1: Photo was explicitly removed or no photo exists
                // Case 2: Photo was NOT changed by user -> preserve existing member photo exactly as is
                // Case 3: Photo was changed (uploaded new file or re-adjusted) -> export from canvas
                let photoData = '';
                let origPhotoData = '';

                if (!editCropper.hasPhoto) {
                    photoData = '';
                    origPhotoData = '';
                } else if (!editCropper.photoChanged) {
                    // User didn't change photo -> preserve existing photo directly!
                    // This avoids canvas tainting SecurityError and avoids re-compressing
                    photoData = existingMember ? (existingMember.photo || '') : (editCropper.originalImgSrc || '');
                    origPhotoData = existingMember ? (existingMember.originalPhoto || '') : (editCropper.originalImgSrc || '');
                } else {
                    // Photo was changed by user
                    try {
                        const outCanvas = document.createElement('canvas');
                        const outSize = 350; // Strictly 350px x 350px
                        outCanvas.width = outSize;
                        outCanvas.height = outSize;
                        const oCtx = outCanvas.getContext('2d');
                        const sourceSize = editCropper.cropSize;
                        const sourceX = (editCropper.canvasSize - sourceSize) / 2;
                        const sourceY = (editCropper.canvasSize - sourceSize) / 2;
                        oCtx.drawImage(editCropCanvas, sourceX, sourceY, sourceSize, sourceSize, 0, 0, outSize, outSize);
                        const rawCropped = outCanvas.toDataURL('image/jpeg', 0.88);
                        photoData = rawCropped;

                        if (window.FirebaseStorageManager) {
                            try {
                                showToast('กำลังปรับขนาดและอัปโหลดรูปภาพสู่ Firebase Storage...');
                                const uploadRes = await window.FirebaseStorageManager.uploadMemberPhoto(newId, outCanvas);
                                photoData = uploadRes.downloadUrl || uploadRes.dataUrl;
                            } catch (fbErr) {
                                console.warn('[Admin] Firebase upload warning:', fbErr);
                            }
                        }

                        origPhotoData = editCropper.originalImgSrc || '';
                        if (!origPhotoData || origPhotoData.length < 50) {
                            origPhotoData = (editCropper.img && editCropper.img.src && editCropper.img.src.length < 2000) ? editCropper.img.src : '';
                        }
                    } catch (canvasErr) {
                        console.warn('[Admin] Canvas export failed (e.g. cross-origin tainted canvas), falling back to existing photo:', canvasErr);
                        photoData = existingMember ? (existingMember.photo || '') : (editCropper.originalImgSrc || '');
                        origPhotoData = existingMember ? (existingMember.originalPhoto || '') : (editCropper.originalImgSrc || '');
                    }
                }

                const editEmpBranchInput = document.getElementById('editEmpBranchInput');
                const editEmpZoneInput = document.getElementById('editEmpZoneInput');
                const newEmpBranch = editEmpBranchInput ? editEmpBranchInput.value.trim() : (existingMember ? String(existingMember.emp_branch || existingMember.EmpBranch || existingMember.branch || '').trim() : '');
                const newEmpZone = editEmpZoneInput ? editEmpZoneInput.value.trim() : (existingMember ? String(existingMember.emp_zone || existingMember.EmpZone || existingMember.zone || '').trim() : '');
                const editEmpRewardSelect = document.getElementById('editEmpRewardSelect');
                const newEmpReward = editEmpRewardSelect ? editEmpRewardSelect.value : (existingMember ? (existingMember.emp_reward || '') : '');
                const editEmpTableInput = document.getElementById('editEmpTableInput');
                const newTable = editEmpTableInput ? editEmpTableInput.value.trim() : (existingMember ? String(existingMember.Table || existingMember.table || '').trim() : '');
                const isReg = editRegisteredStatusSelect ? (editRegisteredStatusSelect.value === 'yes') : false;
                const newMemberStatus = editMemberStatusSelect ? editMemberStatusSelect.value : '';
                let regTime = existingMember ? existingMember.registeredAt : null;
                if (isReg && !regTime) {
                    regTime = new Date().toISOString();
                } else if (!isReg) {
                    regTime = null;
                }

                // Do not store multi-megabyte base64 strings in localStorage to avoid QuotaExceededError
                const safeOrigPhoto = (origPhotoData && origPhotoData.length < 2000) ? origPhotoData : '';

                const res = state.updateMember(origId, {
                    employee_id: newId,
                    EmployeeID: newId,
                    emp_name: newName,
                    EmpName: newName,
                    emp_branch: newEmpBranch,
                    EmpBranch: newEmpBranch,
                    branch: newEmpBranch,
                    emp_zone: newEmpZone,
                    EmpZone: newEmpZone,
                    zone: newEmpZone,
                    emp_rh: newGroup,
                    Group: newGroup,
                    emp_reward: newEmpReward,
                    Table: newTable,
                    table: newTable,
                    Member: newMemberStatus,
                    photo: photoData,
                    originalPhoto: safeOrigPhoto,
                    registered: isReg ? true : null,
                    registeredAt: regTime
                });

                if (!res.success) {
                    alert(res.message);
                    return;
                }

                if (window.FirebaseSync && typeof window.FirebaseSync.saveMember === 'function') {
                    window.FirebaseSync.saveMember({
                        ...(existingMember || {}),
                        employee_id: newId,
                        EmployeeID: newId,
                        emp_name: newName,
                        EmpName: newName,
                        emp_branch: newEmpBranch,
                        EmpBranch: newEmpBranch,
                        branch: newEmpBranch,
                        emp_zone: newEmpZone,
                        EmpZone: newEmpZone,
                        zone: newEmpZone,
                        emp_rh: newGroup,
                        Group: newGroup,
                        emp_reward: newEmpReward,
                        Table: newTable,
                        table: newTable,
                        Member: newMemberStatus,
                        photo: photoData,
                        registered: isReg ? true : null,
                        isRegistered: isReg ? true : null,
                        registeredAt: regTime
                    }).catch(err => console.error('[Admin] Save to Firebase error:', err));
                }

                showToast(res.message);
                if (sound) sound.playClick();
                if (editMemberModal) editMemberModal.style.display = 'none';
                renderAll();
            } catch (submitErr) {
                console.error('[Admin] Submit editMemberForm error:', submitErr);
                alert('เกิดข้อผิดพลาดในการบันทึกข้อมูล: ' + (submitErr.message || submitErr));
            }
        });
    }

    // Delete Member
    window.deleteMemberItem = async function (empId) {
        const ok = await showAdminConfirm(`ยืนยันการลบพนักงานรหัส ${empId} ออกจากตาราง oneretail_member หรือไม่?`, {
            title: 'ยืนยันการลบพนักงาน',
            icon: '🗑️',
            confirmText: 'ลบพนักงาน',
            danger: true
        });
        if (!ok) return;
        const res = state.deleteMember(empId);
        if (res.success) {
            if (window.FirebaseSync && typeof window.FirebaseSync.deleteMember === 'function') {
                window.FirebaseSync.deleteMember(empId).catch(err => console.error('[Admin] Firebase deleteMember error:', err));
            }
            showToast(res.message);
            renderAll();
        }
    };

    // ========================================================
    // INTERACTIVE PHOTO ZOOM, SCALE & CROP MODAL
    // ========================================================
    let cropCallback = null;

    function initCropperCanvas() {
        if (!cropCanvas) return;
        cropperState.ctx = cropCanvas.getContext('2d');
        cropperState.previewCtx = cropPreviewCanvas ? cropPreviewCanvas.getContext('2d') : null;
    }

    function renderCropper() {
        if (!cropperState.ctx || !cropperState.img) return;
        const ctx = cropperState.ctx;
        const w = cropCanvas.width;
        const h = cropCanvas.height;

        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#020617';
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        // Translate to center + pan offset
        ctx.translate(w / 2 + cropperState.offsetX, h / 2 + cropperState.offsetY);
        ctx.rotate((cropperState.rotation * Math.PI) / 180);
        ctx.scale(cropperState.scale, cropperState.scale);

        // Draw image centered
        const imgW = cropperState.img.width;
        const imgH = cropperState.img.height;
        ctx.drawImage(cropperState.img, -imgW / 2, -imgH / 2);
        ctx.restore();

        // Render Circular Live Preview
        renderCropperPreview();
    }

    function renderCropperPreview() {
        if (!cropperState.previewCtx || !cropperState.img) return;
        const pCtx = cropperState.previewCtx;
        const pw = cropPreviewCanvas.width;
        const ph = cropPreviewCanvas.height;

        pCtx.clearRect(0, 0, pw, ph);

        // Clip circle
        pCtx.save();
        pCtx.beginPath();
        pCtx.arc(pw / 2, ph / 2, pw / 2, 0, Math.PI * 2);
        pCtx.clip();

        // Source crop rect from main canvas center (220px diameter)
        const sourceSize = cropperState.cropSize;
        const sourceX = (cropperState.canvasSize - sourceSize) / 2;
        const sourceY = (cropperState.canvasSize - sourceSize) / 2;

        pCtx.drawImage(cropCanvas, sourceX, sourceY, sourceSize, sourceSize, 0, 0, pw, ph);
        pCtx.restore();
    }

    function resetCropperZoomAndPan() {
        if (!cropperState.img) return;
        cropperState.offsetX = 0;
        cropperState.offsetY = 0;
        cropperState.rotation = 0;

        // Auto-scale so image comfortably covers crop circle (220px)
        const minDim = Math.min(cropperState.img.width, cropperState.img.height);
        cropperState.scale = Math.max(0.6, (cropperState.cropSize / minDim) * 1.05);

        if (zoomRangeInput) {
            zoomRangeInput.value = cropperState.scale.toFixed(2);
        }
        if (zoomLevelText) {
            zoomLevelText.textContent = `${Math.round(cropperState.scale * 100)}%`;
        }
        renderCropper();
    }

    // Open cropper for an existing member
    window.openCropperForMember = function (empId) {
        const members = state.getMembers();
        const member = members.find(m => (m.EmployeeID || m.id) === empId);
        if (!member) return;

        cropperState.targetEmpId = empId;
        cropperState.targetMember = member;
        cropCallback = null;

        if (cropEmpName) cropEmpName.textContent = member.EmpName || member.name;
        if (cropEmpId) cropEmpId.textContent = member.EmployeeID || member.id;

        if (member.photo && member.photo.length > 30) {
            loadCropperImage(member.photo);
        } else {
            // Trigger file picker
            modalCropFileInput.value = '';
            modalCropFileInput.click();
        }
    };

    // Open cropper for a new file
    function openCropperForFile(file, empId = null, onSaved = null) {
        if (!file || !file.type.startsWith('image/')) {
            alert('กรุณาเลือกไฟล์รูปภาพที่ถูกต้อง');
            return;
        }

        cropperState.targetEmpId = empId;
        cropCallback = onSaved;

        const reader = new FileReader();
        reader.onload = (e) => {
            loadCropperImage(e.target.result);
        };
        reader.readAsDataURL(file);
    }

    function loadCropperImage(dataUrl) {
        initCropperCanvas();
        const isRemote = typeof dataUrl === 'string' && (dataUrl.startsWith('http://') || dataUrl.startsWith('https://') || dataUrl.startsWith('//'));
        const img = new Image();
        if (isRemote) {
            img.crossOrigin = 'anonymous';
        }
        img.onload = () => {
            cropperState.img = img;
            resetCropperZoomAndPan();
            if (photoCropModal) photoCropModal.style.display = 'flex';
        };
        img.onerror = () => {
            if (isRemote && img.crossOrigin) {
                const fallbackImg = new Image();
                fallbackImg.onload = () => {
                    cropperState.img = fallbackImg;
                    resetCropperZoomAndPan();
                    if (photoCropModal) photoCropModal.style.display = 'flex';
                };
                fallbackImg.onerror = () => {
                    alert('ไม่สามารถเปิดรูปภาพได้');
                };
                fallbackImg.src = dataUrl;
                return;
            }
            alert('ไม่สามารถเปิดรูปภาพได้');
        };
        img.src = dataUrl;
    }

    // Drag / Pan interaction on Crop Viewport
    if (cropCanvasWrapper) {
        const handleStart = (clientX, clientY) => {
            cropperState.isDragging = true;
            cropperState.dragStartX = clientX;
            cropperState.dragStartY = clientY;
            cropperState.imgBaseX = cropperState.offsetX;
            cropperState.imgBaseY = cropperState.offsetY;
        };

        const handleMove = (clientX, clientY) => {
            if (!cropperState.isDragging) return;
            const dx = clientX - cropperState.dragStartX;
            const dy = clientY - cropperState.dragStartY;
            cropperState.offsetX = cropperState.imgBaseX + dx;
            cropperState.offsetY = cropperState.imgBaseY + dy;
            renderCropper();
        };

        const handleEnd = () => {
            cropperState.isDragging = false;
        };

        cropCanvasWrapper.addEventListener('mousedown', (e) => handleStart(e.clientX, e.clientY));
        window.addEventListener('mousemove', (e) => handleMove(e.clientX, e.clientY));
        window.addEventListener('mouseup', handleEnd);

        // Touch support
        cropCanvasWrapper.addEventListener('touchstart', (e) => {
            if (e.touches.length === 1) {
                handleStart(e.touches[0].clientX, e.touches[0].clientY);
            }
        });
        window.addEventListener('touchmove', (e) => {
            if (e.touches.length === 1 && cropperState.isDragging) {
                handleMove(e.touches[0].clientX, e.touches[0].clientY);
            }
        });
        window.addEventListener('touchend', handleEnd);

        // Mouse wheel zoom
        cropCanvasWrapper.addEventListener('wheel', (e) => {
            e.preventDefault();
            const delta = e.deltaY > 0 ? -0.05 : 0.05;
            setCropperZoom(cropperState.scale + delta);
        });
    }

    function setCropperZoom(newScale) {
        cropperState.scale = Math.min(3.5, Math.max(0.30, newScale));
        if (zoomLevelText) {
            const pct = Math.round(cropperState.scale * 100);
            if (pct < 100) {
                zoomLevelText.textContent = `${pct}% (ย่อ -${100 - pct}%)`;
            } else if (pct > 100) {
                zoomLevelText.textContent = `${pct}% (+${pct - 100}%)`;
            } else {
                zoomLevelText.textContent = '100%';
            }
        }
        if (zoomRangeInput) zoomRangeInput.value = cropperState.scale.toFixed(2);
        if (zoomLevelText) zoomLevelText.textContent = `${Math.round(cropperState.scale * 100)}%`;
        renderCropper();
    }

    if (zoomRangeInput) {
        zoomRangeInput.addEventListener('input', (e) => {
            setCropperZoom(parseFloat(e.target.value));
        });
    }
    if (btnZoomIn) btnZoomIn.addEventListener('click', () => setCropperZoom(cropperState.scale + 0.1));
    if (btnZoomOut) btnZoomOut.addEventListener('click', () => setCropperZoom(cropperState.scale - 0.1));
    if (btnResetCrop) btnResetCrop.addEventListener('click', resetCropperZoomAndPan);
    if (btnRotateCrop) {
        btnRotateCrop.addEventListener('click', () => {
            cropperState.rotation = (cropperState.rotation + 90) % 360;
            renderCropper();
        });
    }

    if (btnChooseAnotherPhoto && modalCropFileInput) {
        btnChooseAnotherPhoto.addEventListener('click', () => {
            modalCropFileInput.value = '';
            modalCropFileInput.click();
        });
        modalCropFileInput.addEventListener('change', (e) => {
            if (e.target.files && e.target.files.length > 0) {
                openCropperForFile(e.target.files[0], cropperState.targetEmpId, cropCallback);
            }
        });
    }

    if (closeCropModalBtn) closeCropModalBtn.addEventListener('click', () => photoCropModal.style.display = 'none');
    if (cancelCropBtn) cancelCropBtn.addEventListener('click', () => photoCropModal.style.display = 'none');

    // Save Cropped Photo into oneretail_member & Firebase Storage
    if (saveCropBtn) {
        saveCropBtn.addEventListener('click', async () => {
            if (!cropperState.img) return;

            try {
                // Render high-res cropped output (strictly 350px x 350px JPEG)
                const outCanvas = document.createElement('canvas');
                const outSize = 350; // Strictly 350px x 350px
                outCanvas.width = outSize;
                outCanvas.height = outSize;
                const oCtx = outCanvas.getContext('2d');

                const sourceSize = cropperState.cropSize;
                const sourceX = (cropperState.canvasSize - sourceSize) / 2;
                const sourceY = (cropperState.canvasSize - sourceSize) / 2;

                oCtx.drawImage(cropCanvas, sourceX, sourceY, sourceSize, sourceSize, 0, 0, outSize, outSize);
                const base64Jpeg = outCanvas.toDataURL('image/jpeg', 0.88);

                let finalPhotoUrl = base64Jpeg;

                const validTargetEmpId = cropperState.targetEmpId ? String(cropperState.targetEmpId).trim() : '';
                if (validTargetEmpId && validTargetEmpId.toLowerCase() !== 'null' && validTargetEmpId.toLowerCase() !== 'undefined') {
                    if (window.FirebaseStorageManager) {
                        try {
                            showToast('กำลังปรับขนาดและอัปโหลดรูปภาพสู่ Firebase Storage...');
                            const uploadRes = await window.FirebaseStorageManager.uploadMemberPhoto(validTargetEmpId, outCanvas);
                            finalPhotoUrl = uploadRes.downloadUrl || uploadRes.dataUrl;
                        } catch (fbErr) {
                            console.warn('[Admin] Firebase upload warning:', fbErr);
                        }
                    }

                    // Update member record in oneretail_member
                    state.updateParticipantPhoto(validTargetEmpId, finalPhotoUrl);
                    showToast(`บันทึกรูปภาพของ ${validTargetEmpId} สู่ Firebase Storage และตาราง oneretail_member สำเร็จ`);
                    if (sound) sound.playClick();
                    if (photoCropModal) photoCropModal.style.display = 'none';
                    renderAll();
                } else if (cropCallback) {
                    cropCallback(finalPhotoUrl);
                    if (photoCropModal) photoCropModal.style.display = 'none';
                }
            } catch (cropErr) {
                console.error('[Admin] Crop export error:', cropErr);
                alert('ไม่สามารถประมวลผลรูปภาพนี้ได้: ' + (cropErr.message || cropErr));
            }
        });
    }

    // ========================================================
    // TAB 3: PRIZES MANAGEMENT
    // ========================================================
    // ========================================================
    // TAB 3: จัดการรายการของรางวัล (oneretail_reward)
    // ========================================================
    const prizeGroupFilterEl = document.getElementById('prizeGroupFilter');
    const btnRefreshPrizesEl = document.getElementById('btnRefreshPrizes');
    const btnOpenAddPrizeModalEl = document.getElementById('btnOpenAddPrizeModal');
    const prizeEditModalEl = document.getElementById('prizeEditModal');
    const closePrizeModalBtnEl = document.getElementById('closePrizeModalBtn');
    const cancelPrizeModalBtnEl = document.getElementById('cancelPrizeModalBtn');
    const prizeModalFormEl = document.getElementById('prizeModalForm');
    const badgePrizesCountEl = document.getElementById('badgePrizesCount');

    // Modal Form Input Elements
    const editPrizeIdEl = document.getElementById('editPrizeId');
    const editPrizeTargetTypeEl = document.getElementById('editPrizeTargetType');
    const editPrizeOrderEl = document.getElementById('editPrizeOrder');
    const editPrizeQuantityEl = document.getElementById('editPrizeQuantity');
    const editPrizeGroupSelectEl = document.getElementById('editPrizeGroupSelect');
    const customGroupInputRowEl = document.getElementById('customGroupInputRow');
    const editPrizeGroupCustomEl = document.getElementById('editPrizeGroupCustom');
    const editPrizeGroupNameEl = document.getElementById('editPrizeGroupName');
    const editPrizeTitleEl = document.getElementById('editPrizeTitle');
    const editPrizeDrawModeNormalEl = document.getElementById('editPrizeDrawModeNormal');
    const editPrizeDrawModeManualEl = document.getElementById('editPrizeDrawModeManual');
    const giftTierQuotaSectionEl = document.getElementById('giftTierQuotaSection');
    const editGiftQtyGrandAmbassadorEl = document.getElementById('editGiftQtyGrandAmbassador');
    const editGiftQtyAmbassadorEl = document.getElementById('editGiftQtyAmbassador');
    const editGiftQtyDiamondEl = document.getElementById('editGiftQtyDiamond');
    const editSponsorNameEl = document.getElementById('editSponsorName');

    function syncGiftTierTotalToQuantity() {
        if (!editPrizeTargetTypeEl || editPrizeTargetTypeEl.value !== 'gift') return;
        const g1 = editGiftQtyGrandAmbassadorEl ? (parseInt(editGiftQtyGrandAmbassadorEl.value, 10) || 0) : 0;
        const g2 = editGiftQtyAmbassadorEl ? (parseInt(editGiftQtyAmbassadorEl.value, 10) || 0) : 0;
        const g3 = editGiftQtyDiamondEl ? (parseInt(editGiftQtyDiamondEl.value, 10) || 0) : 0;
        const sum = g1 + g2 + g3;
        if (sum > 0 && editPrizeQuantityEl) {
            editPrizeQuantityEl.value = sum;
        }
    }
    [editGiftQtyGrandAmbassadorEl, editGiftQtyAmbassadorEl, editGiftQtyDiamondEl].forEach(el => {
        if (el) el.addEventListener('input', syncGiftTierTotalToQuantity);
    });
    const editSponsorPositionEl = document.getElementById('editSponsorPosition');
    const editSponsorPhotoEl = document.getElementById('editSponsorPhoto');
    const sponsorPreviewImgEl = document.getElementById('sponsorPreviewImg');
    const sponsorPreviewFallbackEl = document.getElementById('sponsorPreviewFallback');
    const editPrizePhotoEl = document.getElementById('editPrizePhoto');
    const prizePreviewImgEl = document.getElementById('prizePreviewImg');
    const prizePreviewFallbackEl = document.getElementById('prizePreviewFallback');

    function updateSponsorLivePreview(photoUrl, name) {
        if (!sponsorPreviewImgEl || !sponsorPreviewFallbackEl) return;
        const cleanUrl = String(photoUrl || '').trim();
        const cleanName = String(name || '').trim();
        const initials = cleanName.replace(/^(พี่|คุณ)/, '').slice(0, 2) || 'ผบ';
        sponsorPreviewFallbackEl.textContent = initials;

        if (cleanUrl) {
            sponsorPreviewImgEl.src = cleanUrl;
            sponsorPreviewImgEl.style.display = 'block';
            sponsorPreviewFallbackEl.style.display = 'none';
            sponsorPreviewImgEl.onerror = () => {
                sponsorPreviewImgEl.onerror = null;
                sponsorPreviewImgEl.style.display = 'none';
                sponsorPreviewFallbackEl.style.display = 'flex';
            };
        } else {
            sponsorPreviewImgEl.style.display = 'none';
            sponsorPreviewFallbackEl.style.display = 'flex';
        }
    }

    function updatePrizePhotoLivePreview(photoOrIcon) {
        if (!prizePreviewImgEl || !prizePreviewFallbackEl) return;
        const val = String(photoOrIcon || '').trim();
        const isImgUrl = val.includes('/') || val.startsWith('http') || val.includes('.png') || val.includes('.jpg') || val.includes('.svg');

        if (isImgUrl) {
            prizePreviewImgEl.src = val;
            prizePreviewImgEl.style.display = 'block';
            prizePreviewFallbackEl.style.display = 'none';
            prizePreviewImgEl.onerror = () => {
                prizePreviewImgEl.onerror = null;
                prizePreviewImgEl.style.display = 'none';
                prizePreviewFallbackEl.style.display = 'flex';
                prizePreviewFallbackEl.textContent = '🎁';
            };
        } else {
            prizePreviewImgEl.style.display = 'none';
            prizePreviewFallbackEl.style.display = 'flex';
            prizePreviewFallbackEl.textContent = val || '🎁';
        }
    }

    if (editSponsorPhotoEl) {
        editSponsorPhotoEl.addEventListener('input', () => {
            updateSponsorLivePreview(editSponsorPhotoEl.value, editSponsorNameEl ? editSponsorNameEl.value : '');
        });
    }
    if (editSponsorNameEl) {
        editSponsorNameEl.addEventListener('input', () => {
            updateSponsorLivePreview(editSponsorPhotoEl ? editSponsorPhotoEl.value : '', editSponsorNameEl.value);
        });
    }
    if (editPrizePhotoEl) {
        editPrizePhotoEl.addEventListener('input', () => {
            updatePrizePhotoLivePreview(editPrizePhotoEl.value);
        });
    }
    if (editPrizeGroupSelectEl) {
        editPrizeGroupSelectEl.addEventListener('change', () => {
            if (customGroupInputRowEl) {
                customGroupInputRowEl.style.display = editPrizeGroupSelectEl.value === 'custom' ? 'block' : 'none';
            }
        });
    }

    function renderPrizes() {
        if (!prizesTableBody) return;
        const allPrizes = state.getPrizes();
        if (badgePrizesCountEl) badgePrizesCountEl.textContent = allPrizes.length;

        // Update Prizes KPI summary cards
        const kpiPrizeItemsCountEl = document.getElementById('kpiPrizeItemsCount');
        const kpiPrizeTotalQtyEl = document.getElementById('kpiPrizeTotalQty');
        const kpiPrizeDrawnQtyEl = document.getElementById('kpiPrizeDrawnQty');
        const kpiPrizeRemainingQtyEl = document.getElementById('kpiPrizeRemainingQty');
        const kpiPrizeDrawnPercentEl = document.getElementById('kpiPrizeDrawnPercent');

        let totalQtySum = 0;
        let drawnQtySum = 0;
        let remainingQtySum = 0;
        allPrizes.forEach(p => {
            const tot = parseInt(p.quantity, 10) || 1;
            const drw = parseInt(p.drawn, 10) || 0;
            totalQtySum += tot;
            drawnQtySum += drw;
            remainingQtySum += Math.max(0, tot - drw);
        });
        const prizeDrawnPct = totalQtySum > 0 ? Math.round((drawnQtySum / totalQtySum) * 100) : 0;

        if (kpiPrizeItemsCountEl) kpiPrizeItemsCountEl.textContent = allPrizes.length;
        if (kpiPrizeTotalQtyEl) kpiPrizeTotalQtyEl.textContent = totalQtySum;
        if (kpiPrizeDrawnQtyEl) kpiPrizeDrawnQtyEl.textContent = drawnQtySum;
        if (kpiPrizeRemainingQtyEl) kpiPrizeRemainingQtyEl.textContent = remainingQtySum;
        if (kpiPrizeDrawnPercentEl) kpiPrizeDrawnPercentEl.textContent = `${prizeDrawnPct}% สุ่มรางวัลแล้ว`;

        const filterGroup = prizeGroupFilterEl ? prizeGroupFilterEl.value : 'all';
        const filteredPrizes = allPrizes.filter(p => {
            if (filterGroup === 'all') return true;
            return (p.group === filterGroup || p.groupBadge === filterGroup);
        });

        if (filteredPrizes.length === 0) {
            prizesTableBody.innerHTML = '<tr><td colspan="14" class="table-empty">ไม่พบรายการของรางวัลในกลุ่มนี้</td></tr>';
            return;
        }

        prizesTableBody.innerHTML = filteredPrizes.map((p, idx) => {
            const total = parseInt(p.quantity, 10) || 1;
            const drawn = parseInt(p.drawn, 10) || 0;
            const remaining = Math.max(0, total - drawn);
            const isVisible = p.visible !== false;

            const sponsorInitial = p.sponsorName ? p.sponsorName.replace(/^(พี่|คุณ)/, '').slice(0, 2) : 'ผบ';
            const sponsorAvatarHtml = p.sponsorPhoto
                ? `<img src="${p.sponsorPhoto}" class="sponsor-avatar-img" alt="${p.sponsorName}" onerror="this.outerHTML='<span class=\'sponsor-avatar-placeholder\'>${sponsorInitial}</span>'">`
                : `<span class="sponsor-avatar-placeholder">${sponsorInitial}</span>`;

            const prizeVisualHtml = p.prizePhoto
                ? `<span class="prize-photo-box"><img src="${p.prizePhoto}" alt="${p.title}"></span>`
                : `<span class="prize-photo-box">${p.icon || '🎁'}</span>`;

            const isManualDigit = p.drawMode === 'manual_digit';
            const drawModeBadgeHtml = isManualDigit
                ? `<span class="pill-draw-mode mode-manual" title="สุ่มแบบเลือกเปิดตามหลัก (กดหยุดทีละหลัก)">🎰 เปิดตามหลัก</span>`
                : `<span class="pill-draw-mode mode-normal" title="สุ่มปรกติ (สุ่มอัตโนมัติ)">🎲 สุ่มปรกติ</span>`;

            const visibilityBtnHtml = isVisible
                ? `<button type="button" class="btn-visibility-pill is-visible" onclick="togglePrizeVisibility('${p.id}')" title="กำลังแสดงบนหน้าสุ่ม (คลิกเพื่อซ่อน)">👁️ แสดง</button>`
                : `<button type="button" class="btn-visibility-pill is-hidden" onclick="togglePrizeVisibility('${p.id}')" title="ซ่อนจากหน้าสุ่ม (คลิกเพื่อแสดง)">🙈 ซ่อน</button>`;

            return `
                <tr class="${isVisible ? '' : 'row-item-hidden'}">
                    <td style="text-align: center;"><span class="badge-order-num">#${p.orderNo || (idx + 1)}</span></td>
                    <td style="text-align: center;">${prizeVisualHtml}</td>
                    <td>
                        <div class="group-badge-duo">
                            <span class="badge-group-extra">${p.groupBadge || 'Group Extra'}</span>
                            <span class="badge-group-management">🏷️ ${p.group || 'Management'}</span>
                        </div>
                    </td>
                    <td><strong style="color: #f8fafc; font-size: 0.88rem;">${p.title}</strong></td>
                    <td style="text-align: center;">${drawModeBadgeHtml}</td>
                    <td style="text-align: center;">${sponsorAvatarHtml}</td>
                    <td><span style="font-weight: 500; color: #e2e8f0;">${p.sponsorName || 'ผู้บริหาร'}</span></td>
                    <td style="text-align: center; color: #94a3b8; font-size: 0.8rem;">${p.sponsorPosition || '-'}</td>
                    <td style="text-align: center;"><span class="pill-badge-total">${total} ชิ้น</span></td>
                    <td style="text-align: center;"><span class="pill-badge-drawn">${drawn} ชิ้น</span></td>
                    <td style="text-align: center;"><span class="pill-badge-remaining ${remaining === 0 ? 'zero' : 'positive'}">${remaining} ชิ้น</span></td>
                    <td style="text-align: center;">${visibilityBtnHtml}</td>
                    <td style="text-align: center;">
                        <div class="order-btn-group">
                            <button type="button" class="btn-order-arrow" onclick="movePrizeOrderUp('${p.id}')" title="เลื่อนขึ้น">▲</button>
                            <button type="button" class="btn-order-arrow" onclick="movePrizeOrderDown('${p.id}')" title="เลื่อนลง">▼</button>
                        </div>
                    </td>
                    <td style="text-align: center; white-space: nowrap;">
                        <button type="button" class="btn-action-icon btn-action-edit" onclick="openEditPrizeModal('${p.id}')" title="แก้ไขข้อมูล">✏️</button>
                        <button type="button" class="btn-action-icon btn-action-del" onclick="deletePrizeRecord('${p.id}')" title="ลบรางวัล">🗑️</button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    window.togglePrizeVisibility = function (id) {
        const nextState = state.togglePrizeVisible(id);
        renderPrizes();
        showToast(nextState ? 'เปิดแสดงรายการของรางวัลบนหน้าสุ่มแล้ว' : 'ซ่อนรายการของรางวัลจากหน้าสุ่มแล้ว');
        if (sound) sound.playClick();
    };

    if (prizeGroupFilterEl) {
        prizeGroupFilterEl.addEventListener('change', () => renderPrizes());
    }

    if (btnRefreshPrizesEl) {
        btnRefreshPrizesEl.addEventListener('click', async () => {
            if (typeof FirebaseSync !== 'undefined' && typeof FirebaseSync.fetchPrizesFromCloud === 'function') {
                await FirebaseSync.fetchPrizesFromCloud();
            }
            renderPrizes();
            showToast('รีเฟรชข้อมูลของรางวัลจาก oneretail_reward แล้ว');
            if (sound) sound.playClick();
        });
    }

    if (btnOpenAddPrizeModalEl) {
        btnOpenAddPrizeModalEl.addEventListener('click', () => {
            const prizes = state.getPrizes();
            const nextOrder = prizes.reduce((max, p) => Math.max(max, p.orderNo || 0), 0) + 1;

            document.getElementById('prizeModalTitle').textContent = 'เพิ่มของรางวัลใหม่';
            if (editPrizeIdEl) editPrizeIdEl.value = '';
            if (editPrizeTargetTypeEl) editPrizeTargetTypeEl.value = 'prize';
            if (giftTierQuotaSectionEl) giftTierQuotaSectionEl.style.display = 'none';
            if (editPrizeOrderEl) editPrizeOrderEl.value = nextOrder;
            if (editPrizeQuantityEl) editPrizeQuantityEl.value = 1;
            if (editPrizeGroupSelectEl) editPrizeGroupSelectEl.value = 'Group Extra';
            if (customGroupInputRowEl) customGroupInputRowEl.style.display = 'none';
            if (editPrizeGroupCustomEl) editPrizeGroupCustomEl.value = '';
            if (editPrizeGroupNameEl) editPrizeGroupNameEl.value = 'Management';
            if (editPrizeTitleEl) editPrizeTitleEl.value = 'Lucky Draw';
            if (editPrizeDrawModeNormalEl) editPrizeDrawModeNormalEl.checked = true;
            if (editPrizeDrawModeManualEl) editPrizeDrawModeManualEl.checked = false;
            if (editSponsorNameEl) editSponsorNameEl.value = '';
            if (editSponsorPositionEl) editSponsorPositionEl.value = '';
            if (editSponsorPhotoEl) editSponsorPhotoEl.value = '';
            if (editPrizePhotoEl) editPrizePhotoEl.value = '';

            updateSponsorLivePreview('', '');
            updatePrizePhotoLivePreview('');

            if (prizeEditModalEl) prizeEditModalEl.style.display = 'flex';
        });
    }

    function closePrizeModal() {
        if (prizeEditModalEl) prizeEditModalEl.style.display = 'none';
    }
    if (closePrizeModalBtnEl) closePrizeModalBtnEl.addEventListener('click', closePrizeModal);
    if (cancelPrizeModalBtnEl) cancelPrizeModalBtnEl.addEventListener('click', closePrizeModal);

    if (prizeModalFormEl) {
        prizeModalFormEl.addEventListener('submit', (e) => {
            e.preventDefault();
            const id = editPrizeIdEl ? editPrizeIdEl.value.trim() : '';
            const targetType = (editPrizeTargetTypeEl && editPrizeTargetTypeEl.value === 'gift') ? 'gift' : 'prize';
            const orderNo = editPrizeOrderEl ? (parseInt(editPrizeOrderEl.value, 10) || 1) : 1;
            const quantity = editPrizeQuantityEl ? (parseInt(editPrizeQuantityEl.value, 10) || 1) : 1;

            let groupBadge = editPrizeGroupSelectEl ? editPrizeGroupSelectEl.value : 'Group Extra';
            if (groupBadge === 'custom' && editPrizeGroupCustomEl && editPrizeGroupCustomEl.value.trim()) {
                groupBadge = editPrizeGroupCustomEl.value.trim();
            }

            const group = editPrizeGroupNameEl ? (editPrizeGroupNameEl.value.trim() || 'Management') : 'Management';
            const title = editPrizeTitleEl ? (editPrizeTitleEl.value.trim() || 'Lucky Draw') : 'Lucky Draw';
            const drawMode = (editPrizeDrawModeManualEl && editPrizeDrawModeManualEl.checked) ? 'manual_digit' : 'normal';
            const sponsorName = editSponsorNameEl ? editSponsorNameEl.value.trim() : '';
            const sponsorPosition = editSponsorPositionEl ? editSponsorPositionEl.value.trim() : '';
            const sponsorPhoto = editSponsorPhotoEl ? editSponsorPhotoEl.value.trim() : '';
            const prizePhotoInput = editPrizePhotoEl ? editPrizePhotoEl.value.trim() : '';

            let prizePhoto = '';
            let icon = '🎁';
            if (prizePhotoInput.includes('/') || prizePhotoInput.startsWith('http')) {
                prizePhoto = prizePhotoInput;
            } else if (prizePhotoInput) {
                icon = prizePhotoInput;
            }

            if (!title) return;

            const payload = {
                orderNo,
                quantity,
                groupBadge,
                group,
                title,
                drawMode,
                sponsorName,
                sponsorPosition,
                sponsorPhoto,
                prizePhoto,
                icon: targetType === 'gift' && icon === '🎁' ? '🎀' : icon
            };

            if (targetType === 'gift') {
                payload.qtyGrandAmbassador = editGiftQtyGrandAmbassadorEl ? Math.max(0, parseInt(editGiftQtyGrandAmbassadorEl.value, 10) || 0) : 0;
                payload.qtyAmbassador = editGiftQtyAmbassadorEl ? Math.max(0, parseInt(editGiftQtyAmbassadorEl.value, 10) || 0) : 0;
                payload.qtyDiamond = editGiftQtyDiamondEl ? Math.max(0, parseInt(editGiftQtyDiamondEl.value, 10) || 0) : 0;
                if (id) {
                    state.updateGift(id, payload);
                    showToast(`แก้ไขของขวัญสุ่ม ${title} เรียบร้อยแล้ว`);
                } else {
                    state.addGift(payload);
                    showToast(`เพิ่มของขวัญสุ่ม ${title} เรียบร้อยแล้ว`);
                }
                closePrizeModal();
                renderGifts();
            } else {
                if (id) {
                    state.updatePrize(id, payload);
                    showToast(`แก้ไขรางวัล ${title} เรียบร้อยแล้ว`);
                } else {
                    state.addPrize(payload);
                    showToast(`เพิ่มรางวัล ${title} เรียบร้อยแล้ว`);
                }
                closePrizeModal();
                renderPrizes();
            }
            if (sound) sound.playClick();
        });
    }

    window.openEditPrizeModal = function (id) {
        const prizes = state.getPrizes();
        const p = prizes.find(x => x.id === id);
        if (!p) return;

        document.getElementById('prizeModalTitle').textContent = 'แก้ไขข้อมูลของรางวัล';
        if (editPrizeIdEl) editPrizeIdEl.value = p.id;
        if (editPrizeTargetTypeEl) editPrizeTargetTypeEl.value = 'prize';
        if (giftTierQuotaSectionEl) giftTierQuotaSectionEl.style.display = 'none';
        if (editPrizeOrderEl) editPrizeOrderEl.value = p.orderNo || 1;
        if (editPrizeQuantityEl) editPrizeQuantityEl.value = p.quantity || 1;

        const knownGroups = ['Group Extra', 'Group-1', 'Group-2', 'Group-3', 'Group-4', 'Group-5', 'Group-6', 'Group-7', 'Group-8', 'Group-9'];
        const badgeVal = p.groupBadge || 'Group Extra';
        if (editPrizeGroupSelectEl) {
            if (knownGroups.includes(badgeVal)) {
                editPrizeGroupSelectEl.value = badgeVal;
                if (customGroupInputRowEl) customGroupInputRowEl.style.display = 'none';
            } else {
                editPrizeGroupSelectEl.value = 'custom';
                if (customGroupInputRowEl) {
                    customGroupInputRowEl.style.display = 'block';
                    if (editPrizeGroupCustomEl) editPrizeGroupCustomEl.value = badgeVal;
                }
            }
        }

        if (editPrizeGroupNameEl) editPrizeGroupNameEl.value = p.group || 'Management';
        if (editPrizeTitleEl) editPrizeTitleEl.value = p.title || 'Lucky Draw';
        const isManual = p.drawMode === 'manual_digit';
        if (editPrizeDrawModeNormalEl) editPrizeDrawModeNormalEl.checked = !isManual;
        if (editPrizeDrawModeManualEl) editPrizeDrawModeManualEl.checked = isManual;
        if (editSponsorNameEl) editSponsorNameEl.value = p.sponsorName || '';
        if (editSponsorPositionEl) editSponsorPositionEl.value = p.sponsorPosition || '';
        if (editSponsorPhotoEl) editSponsorPhotoEl.value = p.sponsorPhoto || '';
        if (editPrizePhotoEl) editPrizePhotoEl.value = p.prizePhoto || p.icon || '';

        updateSponsorLivePreview(p.sponsorPhoto, p.sponsorName);
        updatePrizePhotoLivePreview(p.prizePhoto || p.icon);

        if (prizeEditModalEl) prizeEditModalEl.style.display = 'flex';
    };

    window.movePrizeOrderUp = function (id) {
        state.movePrizeOrder(id, -1);
        renderPrizes();
    };

    window.movePrizeOrderDown = function (id) {
        state.movePrizeOrder(id, 1);
        renderPrizes();
    };

    window.deletePrizeRecord = async function (id) {
        const ok = await showAdminConfirm('ยืนยันการลบรายการของรางวัลนี้หรือไม่?', {
            title: 'ยืนยันการลบของรางวัล',
            icon: '🗑️',
            confirmText: 'ลบของรางวัล',
            danger: true
        });
        if (!ok) return;
        state.deletePrize(id);
        renderPrizes();
        showToast('ลบของรางวัลเรียบร้อยแล้ว');
    };

    // ========================================================
    // TAB: จัดการรายการของขวัญสุ่ม (oneretail_gift)
    // ========================================================
    const giftsTableBodyEl = document.getElementById('giftsTableBody');
    const giftGroupFilterEl = document.getElementById('giftGroupFilter');
    const btnRefreshGiftsEl = document.getElementById('btnRefreshGifts');
    const btnOpenAddGiftModalEl = document.getElementById('btnOpenAddGiftModal');
    const badgeGiftsCountEl = document.getElementById('badgeGiftsCount');

    function renderGifts() {
        if (!giftsTableBodyEl) return;
        const allGifts = state.getGifts();
        if (badgeGiftsCountEl) badgeGiftsCountEl.textContent = allGifts.length;

        const kpiGiftItemsCountEl = document.getElementById('kpiGiftItemsCount');
        const kpiGiftTotalQtyEl = document.getElementById('kpiGiftTotalQty');
        const kpiGiftDrawnQtyEl = document.getElementById('kpiGiftDrawnQty');
        const kpiGiftRemainingQtyEl = document.getElementById('kpiGiftRemainingQty');
        const kpiGiftDrawnPercentEl = document.getElementById('kpiGiftDrawnPercent');

        let totalQtySum = 0;
        let drawnQtySum = 0;
        let remainingQtySum = 0;
        allGifts.forEach(g => {
            const tot = parseInt(g.quantity, 10) || 1;
            const drw = parseInt(g.drawn, 10) || 0;
            totalQtySum += tot;
            drawnQtySum += drw;
            remainingQtySum += Math.max(0, tot - drw);
        });
        const giftDrawnPct = totalQtySum > 0 ? Math.round((drawnQtySum / totalQtySum) * 100) : 0;

        if (kpiGiftItemsCountEl) kpiGiftItemsCountEl.textContent = allGifts.length;
        if (kpiGiftTotalQtyEl) kpiGiftTotalQtyEl.textContent = totalQtySum;
        if (kpiGiftDrawnQtyEl) kpiGiftDrawnQtyEl.textContent = drawnQtySum;
        if (kpiGiftRemainingQtyEl) kpiGiftRemainingQtyEl.textContent = remainingQtySum;
        if (kpiGiftDrawnPercentEl) kpiGiftDrawnPercentEl.textContent = `${giftDrawnPct}% สุ่มของขวัญแล้ว`;

        const filterGroup = giftGroupFilterEl ? giftGroupFilterEl.value : 'all';
        const filteredGifts = allGifts.filter(g => {
            if (filterGroup === 'all') return true;
            return (g.group === filterGroup || g.groupBadge === filterGroup);
        });

        if (filteredGifts.length === 0) {
            giftsTableBodyEl.innerHTML = '<tr><td colspan="13" class="table-empty">ไม่พบรายการของขวัญสุ่มในกลุ่มนี้</td></tr>';
            return;
        }

        giftsTableBodyEl.innerHTML = filteredGifts.map((g, idx) => {
            const total = parseInt(g.quantity, 10) || 1;
            const drawn = parseInt(g.drawn, 10) || 0;
            const remaining = Math.max(0, total - drawn);
            const qtyGA = parseInt(g.qtyGrandAmbassador, 10) || 0;
            const qtyAmb = parseInt(g.qtyAmbassador, 10) || 0;
            const qtyDia = parseInt(g.qtyDiamond, 10) || 0;
            const isVisible = g.visible !== false;

            const giftVisualHtml = g.prizePhoto
                ? `<span class="prize-photo-box"><img src="${g.prizePhoto}" alt="${g.title}"></span>`
                : `<span class="prize-photo-box">${g.icon || '🎀'}</span>`;

            const visibilityBtnHtml = isVisible
                ? `<button type="button" class="btn-visibility-pill is-visible" onclick="toggleGiftVisibility('${g.id}')" title="กำลังแสดงบนหน้าสุ่ม (คลิกเพื่อซ่อน)">👁️ แสดง</button>`
                : `<button type="button" class="btn-visibility-pill is-hidden" onclick="toggleGiftVisibility('${g.id}')" title="ซ่อนจากหน้าสุ่ม (คลิกเพื่อแสดง)">🙈 ซ่อน</button>`;

            return `
                <tr class="${isVisible ? '' : 'row-item-hidden'}">
                    <td style="text-align: center;"><span class="badge-order-num">#${g.orderNo || (idx + 1)}</span></td>
                    <td style="text-align: center;">${giftVisualHtml}</td>
                    <td>
                        <div class="group-badge-duo">
                            <span class="badge-group-extra">${g.groupBadge || 'Group Extra'}</span>
                            <span class="badge-group-management">🏷️ ${g.group || 'Management'}</span>
                        </div>
                    </td>
                    <td><strong style="color: #f8fafc; font-size: 0.88rem;">${g.title}</strong></td>
                    <td style="text-align: center;">${qtyGA > 0 ? `<span class="pill-tier-quota tier-ga">${qtyGA} ชิ้น</span>` : `<span class="empty-cell-dash">-</span>`}</td>
                    <td style="text-align: center;">${qtyAmb > 0 ? `<span class="pill-tier-quota tier-amb">${qtyAmb} ชิ้น</span>` : `<span class="empty-cell-dash">-</span>`}</td>
                    <td style="text-align: center;">${qtyDia > 0 ? `<span class="pill-tier-quota tier-dia">${qtyDia} ชิ้น</span>` : `<span class="empty-cell-dash">-</span>`}</td>
                    <td style="text-align: center;"><span class="pill-badge-total">${total} ชิ้น</span></td>
                    <td style="text-align: center;"><span class="pill-badge-drawn">${drawn} ชิ้น</span></td>
                    <td style="text-align: center;"><span class="pill-badge-remaining ${remaining === 0 ? 'zero' : 'positive'}">${remaining} ชิ้น</span></td>
                    <td style="text-align: center;">${visibilityBtnHtml}</td>
                    <td style="text-align: center;">
                        <div class="order-btn-group">
                            <button type="button" class="btn-order-arrow" onclick="moveGiftOrderUp('${g.id}')" title="เลื่อนขึ้น">▲</button>
                            <button type="button" class="btn-order-arrow" onclick="moveGiftOrderDown('${g.id}')" title="เลื่อนลง">▼</button>
                        </div>
                    </td>
                    <td style="text-align: center; white-space: nowrap;">
                        <button type="button" class="btn-action-icon btn-action-edit" onclick="openEditGiftModal('${g.id}')" title="แก้ไขข้อมูล">✏️</button>
                        <button type="button" class="btn-action-icon btn-action-del" onclick="deleteGiftRecord('${g.id}')" title="ลบของขวัญสุ่ม">🗑️</button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    window.toggleGiftVisibility = function (id) {
        const nextState = state.toggleGiftVisible(id);
        renderGifts();
        showToast(nextState ? 'เปิดแสดงรายการของขวัญสุ่มบนหน้าสุ่มแล้ว' : 'ซ่อนรายการของขวัญสุ่มจากหน้าสุ่มแล้ว');
        if (sound) sound.playClick();
    };

    if (giftGroupFilterEl) {
        giftGroupFilterEl.addEventListener('change', () => renderGifts());
    }

    if (btnRefreshGiftsEl) {
        btnRefreshGiftsEl.addEventListener('click', async () => {
            if (typeof FirebaseSync !== 'undefined' && typeof FirebaseSync.fetchGiftsFromCloud === 'function') {
                await FirebaseSync.fetchGiftsFromCloud();
            }
            renderGifts();
            showToast('รีเฟรชข้อมูลของขวัญสุ่มจาก oneretail_gift แล้ว');
            if (sound) sound.playClick();
        });
    }

    if (btnOpenAddGiftModalEl) {
        btnOpenAddGiftModalEl.addEventListener('click', () => {
            const gifts = state.getGifts();
            const nextOrder = gifts.reduce((max, g) => Math.max(max, g.orderNo || 0), 0) + 1;

            document.getElementById('prizeModalTitle').textContent = 'เพิ่มของขวัญสุ่มใหม่ (oneretail_gift)';
            if (editPrizeIdEl) editPrizeIdEl.value = '';
            if (editPrizeTargetTypeEl) editPrizeTargetTypeEl.value = 'gift';
            if (giftTierQuotaSectionEl) giftTierQuotaSectionEl.style.display = 'block';
            if (editGiftQtyGrandAmbassadorEl) editGiftQtyGrandAmbassadorEl.value = 0;
            if (editGiftQtyAmbassadorEl) editGiftQtyAmbassadorEl.value = 0;
            if (editGiftQtyDiamondEl) editGiftQtyDiamondEl.value = 0;
            if (editPrizeOrderEl) editPrizeOrderEl.value = nextOrder;
            if (editPrizeQuantityEl) editPrizeQuantityEl.value = 1;
            if (editPrizeGroupSelectEl) editPrizeGroupSelectEl.value = 'Group Extra';
            if (customGroupInputRowEl) customGroupInputRowEl.style.display = 'none';
            if (editPrizeGroupCustomEl) editPrizeGroupCustomEl.value = '';
            if (editPrizeGroupNameEl) editPrizeGroupNameEl.value = 'Management';
            if (editPrizeTitleEl) editPrizeTitleEl.value = 'Lucky Gift';
            if (editPrizeDrawModeNormalEl) editPrizeDrawModeNormalEl.checked = true;
            if (editPrizeDrawModeManualEl) editPrizeDrawModeManualEl.checked = false;
            if (editSponsorNameEl) editSponsorNameEl.value = '';
            if (editSponsorPositionEl) editSponsorPositionEl.value = '';
            if (editSponsorPhotoEl) editSponsorPhotoEl.value = '';
            if (editPrizePhotoEl) editPrizePhotoEl.value = '';

            updateSponsorLivePreview('', '');
            updatePrizePhotoLivePreview('🎀');

            if (prizeEditModalEl) prizeEditModalEl.style.display = 'flex';
        });
    }

    window.openEditGiftModal = function (id) {
        const gifts = state.getGifts();
        const g = gifts.find(x => x.id === id);
        if (!g) return;

        document.getElementById('prizeModalTitle').textContent = 'แก้ไขข้อมูลของขวัญสุ่ม (oneretail_gift)';
        if (editPrizeIdEl) editPrizeIdEl.value = g.id;
        if (editPrizeTargetTypeEl) editPrizeTargetTypeEl.value = 'gift';
        if (giftTierQuotaSectionEl) giftTierQuotaSectionEl.style.display = 'block';
        if (editGiftQtyGrandAmbassadorEl) editGiftQtyGrandAmbassadorEl.value = parseInt(g.qtyGrandAmbassador, 10) || 0;
        if (editGiftQtyAmbassadorEl) editGiftQtyAmbassadorEl.value = parseInt(g.qtyAmbassador, 10) || 0;
        if (editGiftQtyDiamondEl) editGiftQtyDiamondEl.value = parseInt(g.qtyDiamond, 10) || 0;
        if (editPrizeOrderEl) editPrizeOrderEl.value = g.orderNo || 1;
        if (editPrizeQuantityEl) editPrizeQuantityEl.value = g.quantity || 1;

        const knownGroups = ['Group Extra', 'Group-1', 'Group-2', 'Group-3', 'Group-4', 'Group-5', 'Group-6', 'Group-7', 'Group-8', 'Group-9'];
        const badgeVal = g.groupBadge || 'Group Extra';
        if (editPrizeGroupSelectEl) {
            if (knownGroups.includes(badgeVal)) {
                editPrizeGroupSelectEl.value = badgeVal;
                if (customGroupInputRowEl) customGroupInputRowEl.style.display = 'none';
            } else {
                editPrizeGroupSelectEl.value = 'custom';
                if (customGroupInputRowEl) {
                    customGroupInputRowEl.style.display = 'block';
                    if (editPrizeGroupCustomEl) editPrizeGroupCustomEl.value = badgeVal;
                }
            }
        }

        if (editPrizeGroupNameEl) editPrizeGroupNameEl.value = g.group || 'Management';
        if (editPrizeTitleEl) editPrizeTitleEl.value = g.title || 'Lucky Gift';
        const isManual = g.drawMode === 'manual_digit';
        if (editPrizeDrawModeNormalEl) editPrizeDrawModeNormalEl.checked = !isManual;
        if (editPrizeDrawModeManualEl) editPrizeDrawModeManualEl.checked = isManual;
        if (editSponsorNameEl) editSponsorNameEl.value = g.sponsorName || '';
        if (editSponsorPositionEl) editSponsorPositionEl.value = g.sponsorPosition || '';
        if (editSponsorPhotoEl) editSponsorPhotoEl.value = g.sponsorPhoto || '';
        if (editPrizePhotoEl) editPrizePhotoEl.value = g.prizePhoto || g.icon || '';

        updateSponsorLivePreview(g.sponsorPhoto, g.sponsorName);
        updatePrizePhotoLivePreview(g.prizePhoto || g.icon || '🎀');

        if (prizeEditModalEl) prizeEditModalEl.style.display = 'flex';
    };

    window.moveGiftOrderUp = function (id) {
        state.moveGiftOrder(id, -1);
        renderGifts();
    };

    window.moveGiftOrderDown = function (id) {
        state.moveGiftOrder(id, 1);
        renderGifts();
    };

    window.deleteGiftRecord = async function (id) {
        const ok = await showAdminConfirm('ยืนยันการลบรายการของขวัญสุ่มนี้หรือไม่?', {
            title: 'ยืนยันการลบของขวัญสุ่ม',
            icon: '🗑️',
            confirmText: 'ลบของขวัญสุ่ม',
            danger: true
        });
        if (!ok) return;
        state.deleteGift(id);
        renderGifts();
        showToast('ลบของขวัญสุ่มเรียบร้อยแล้ว');
    };

    // ========================================================
    // TAB 4: รายชื่อผู้ได้รับรางวัลทั้งหมด (Prize Winners Roster) - Image 2
    // ========================================================
    const kpiTotalWinnersEl = document.getElementById('kpiTotalWinners');
    const kpiEligibleCountEl = document.getElementById('kpiEligibleCount');
    const kpiDeliveredCountEl = document.getElementById('kpiDeliveredCount');
    const kpiDeliveredPercentEl = document.getElementById('kpiDeliveredPercent');
    const badgeWinnersCountEl = document.getElementById('badgeWinnersCount');
    const btnExportWinnersExcelEl = document.getElementById('btnExportWinnersExcel');
    const btnResetWinnersEl = document.getElementById('btnResetWinners');

    function formatThaiDateTime(isoStr) {
        if (!isoStr) return '-';
        try {
            const d = new Date(isoStr);
            if (isNaN(d.getTime())) return isoStr;
            const monthsThai = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
            const day = d.getDate();
            const month = monthsThai[d.getMonth()];
            const year = d.getFullYear() + 543;
            const time = d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            return `${day} ${month} ${year} เวลา ${time} น.`;
        } catch {
            return isoStr;
        }
    }

    function renderWinners() {
        const prizesWinnersTableBody = document.getElementById('prizesWinnersTableBody');
        const winnerBodies = [winnersTableBody, prizesWinnersTableBody].filter(Boolean);
        if (winnerBodies.length === 0) return;

        const winners = state.getWinners();
        const eligible = state.getEligibleParticipants();
        const deliveredCount = winners.filter(w => w.delivered === true).length;
        const deliveredPercent = winners.length > 0 ? Math.round((deliveredCount / winners.length) * 100) : 0;

        // Update KPIs matching Image 2
        if (kpiTotalWinnersEl) kpiTotalWinnersEl.textContent = winners.length;
        if (kpiEligibleCountEl) kpiEligibleCountEl.textContent = eligible.length;
        if (kpiDeliveredCountEl) kpiDeliveredCountEl.textContent = deliveredCount;
        if (kpiDeliveredPercentEl) kpiDeliveredPercentEl.textContent = `${deliveredPercent}% รับของรางวัลแล้ว`;
        if (badgeWinnersCountEl) badgeWinnersCountEl.textContent = winners.length;

        if (winners.length === 0) {
            winnerBodies.forEach(tbody => {
                tbody.innerHTML = '<tr><td colspan="10" class="table-empty">ยังไม่มีบันทึกผู้ได้รับรางวัล</td></tr>';
            });
            return;
        }

        const rowsHtml = winners.map((w, idx) => {
            const formattedTime = formatThaiDateTime(w.wonAt);
            const isDelivered = w.delivered === true;
            const statusHtml = isDelivered
                ? `<span class="delivery-status-pill status-delivered" onclick="toggleWinnerDelivery('${w.id}')" title="คลิกเพื่อเปลี่ยนเป็นยังไม่ได้รับ">✓ รับรางวัลแล้ว</span>`
                : `<span class="delivery-status-pill status-pending" onclick="toggleWinnerDelivery('${w.id}')" title="คลิกเพื่อเปลี่ยนเป็นรับรางวัลแล้ว">🕒 ยังไม่ได้รับ</span>`;

            return `
                <tr>
                    <td style="text-align: center; color: #94a3b8; font-size: 0.82rem;">${idx + 1}</td>
                    <td style="color: #cbd5e1; font-size: 0.8rem; white-space: nowrap;">${formattedTime}</td>
                    <td style="text-align: center;"><span class="empid-badge">${w.empId || '-'}</span></td>
                    <td><strong style="color: #f8fafc; font-size: 0.88rem;">${w.empName || '-'}</strong></td>
                    <td style="text-align: center; color: #94a3b8; font-size: 0.8rem;">${w.position || '-'}</td>
                    <td style="text-align: center;"><span class="badge-group-pill">${w.department || '-'}</span></td>
                    <td style="color: #cbd5e1; font-size: 0.82rem;">${w.branch && w.branch !== '-' ? w.branch : (w.zone || '-')}</td>
                    <td><span class="badge-prize-orange" style="white-space: nowrap;">🎁 ${w.prizeTitle || 'Lucky Draw'}</span></td>
                    <td style="text-align: center;">${statusHtml}</td>
                    <td style="text-align: center;">
                        <button type="button" class="btn-action-sm btn-action-del" onclick="deleteWinnerItem('${w.id}')" title="ลบรายการและคืนสิทธิ์">
                            ✕
                        </button>
                    </td>
                </tr>
            `;
        }).join('');

        winnerBodies.forEach(tbody => {
            tbody.innerHTML = rowsHtml;
        });
    }

    window.toggleWinnerDelivery = function (id) {
        const newStatus = state.toggleWinnerDelivered(id);
        renderWinners();
        showToast(newStatus ? 'เปลี่ยนสถานะเป็น: รับแล้ว' : 'เปลี่ยนสถานะเป็น: ยังไม่ได้รับ');
        if (sound) sound.playClick();
    };

    window.deleteWinnerItem = async function (id) {
        const ok = await showAdminConfirm('ยืนยันการลบผู้ได้รับรางวัลท่านนี้หรือไม่?\n(ของรางวัลจะถูกคืนสิทธิ์ และพนักงานจะสามารถร่วมสุ่มรางวัลได้อีกครั้ง)', {
            title: 'ยืนยันการลบผู้ได้รับรางวัล',
            icon: '🗑️',
            confirmText: 'ลบรายการ',
            danger: true
        });
        if (!ok) return;
        state.deleteWinner(id);
        renderWinners();
        renderPrizes();
        showToast('ลบรายการผู้ได้รับรางวัลเรียบร้อยแล้ว');
    };

    const btnExportWinnersExcelFromPrizes = document.getElementById('btnExportWinnersExcelFromPrizes');
    const btnResetWinnersFromPrizes = document.getElementById('btnResetWinnersFromPrizes');

    function exportWinnersExcelAction() {
        const winners = state.getWinners();
        if (winners.length === 0) {
            alert('ยังไม่มีข้อมูลผู้ได้รับรางวัลให้ส่งออก');
            return;
        }
        const exportData = winners.map((w, idx) => ({
            'ลำดับ': idx + 1,
            'เวลาที่สุ่ม': formatThaiDateTime(w.wonAt),
            'รหัสพนักงาน': w.empId || '-',
            'ชื่อ - นามสกุล': w.empName || '-',
            'ตำแหน่ง': w.position || '-',
            'กลุ่ม': w.department || '-',
            'สาขา/โซน': w.branch && w.branch !== '-' ? w.branch : (w.zone || '-'),
            'ชื่อของรางวัล': w.prizeTitle || 'Lucky Draw',
            'สถานะรับรางวัล': w.delivered ? 'รับแล้ว' : 'ยังไม่ได้รับ'
        }));
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(exportData);
        XLSX.utils.book_append_sheet(wb, ws, 'oneretail_winners');
        XLSX.writeFile(wb, `crsdg_winners_${new Date().toISOString().slice(0, 10)}.xlsx`);
        showToast('ส่งออกไฟล์ Excel รายชื่อผู้รับรางวัลเรียบร้อยแล้ว');
    }

    async function resetWinnersAction() {
        const confirmed = await showAdminConfirm('คำเตือน: คุณต้องการรีเซ็ตผลรางวัลทั้งหมดใช่หรือไม่?\n(ประวัติผู้โชคดีจะถูกลบทั้งหมด และของรางวัลทั้งหมดจะกลับมามีสิทธิ์สุ่มใหม่)', {
            title: 'ยืนยันการรีเซ็ตผลรางวัลทั้งหมด',
            icon: '🔄',
            confirmText: 'ยืนยันรีเซ็ตทั้งหมด',
            danger: true
        });
        if (!confirmed) return;

        const buttons = [btnResetWinnersEl, btnResetWinnersFromPrizes].filter(Boolean);
        buttons.forEach(b => { b.disabled = true; });

        try {
            await state.resetWinners();
            renderWinners();
            renderPrizes();
            renderParticipants();
            renderStats();
            showToast('รีเซ็ตผลรางวัลทั้งหมดเรียบร้อยแล้ว');
        } catch (err) {
            console.error('[Admin] resetWinners error:', err);
            showToast('เกิดข้อผิดพลาดในการรีเซ็ตผลรางวัล');
        } finally {
            buttons.forEach(b => { b.disabled = false; });
        }
    }

    if (btnResetWinnersEl) {
        btnResetWinnersEl.addEventListener('click', resetWinnersAction);
    }

    if (btnExportWinnersExcelEl) {
        btnExportWinnersExcelEl.addEventListener('click', exportWinnersExcelAction);
    }
    if (btnExportWinnersExcelFromPrizes) {
        btnExportWinnersExcelFromPrizes.addEventListener('click', exportWinnersExcelAction);
    }
    if (btnResetWinnersFromPrizes) {
        btnResetWinnersFromPrizes.addEventListener('click', resetWinnersAction);
    }

    // ========================================================
    // TAB 2.6: รางวัลสุ่ม (GIFT WINNERS - oneretail_gift)
    // ========================================================
    const giftWinnersTableBody = document.getElementById('giftWinnersTableBody');
    const kpiTotalGiftWinnersEl = document.getElementById('kpiTotalGiftWinners');
    const kpiGiftEligibleCountEl = document.getElementById('kpiGiftEligibleCount');
    const kpiGiftDeliveredCountEl = document.getElementById('kpiGiftDeliveredCount');
    const kpiGiftDeliveredPercentEl = document.getElementById('kpiGiftDeliveredPercent');
    const badgeGiftWinnersCountEl = document.getElementById('badgeGiftWinnersCount');
    const btnExportGiftWinnersExcelEl = document.getElementById('btnExportGiftWinnersExcel');
    const btnResetGiftWinnersEl = document.getElementById('btnResetGiftWinners');

    function renderGiftWinners() {
        if (!giftWinnersTableBody) return;

        const giftWinners = state.getGiftWinners();
        const eligible = state.getGiftEligibleParticipants();
        const deliveredCount = giftWinners.filter(w => w.delivered === true).length;
        const deliveredPercent = giftWinners.length > 0 ? Math.round((deliveredCount / giftWinners.length) * 100) : 0;

        if (kpiTotalGiftWinnersEl) kpiTotalGiftWinnersEl.textContent = giftWinners.length;
        if (kpiGiftEligibleCountEl) kpiGiftEligibleCountEl.textContent = eligible.length;
        if (kpiGiftDeliveredCountEl) kpiGiftDeliveredCountEl.textContent = deliveredCount;
        if (kpiGiftDeliveredPercentEl) kpiGiftDeliveredPercentEl.textContent = `${deliveredPercent}% รับของรางวัลแล้ว`;
        if (badgeGiftWinnersCountEl) badgeGiftWinnersCountEl.textContent = giftWinners.length;

        if (giftWinners.length === 0) {
            giftWinnersTableBody.innerHTML = '<tr><td colspan="10" class="table-empty">ยังไม่มีบันทึกผู้ได้รับรางวัลสุ่มในตาราง oneretail_gift</td></tr>';
            return;
        }

        const members = state.getMembers();
        const memberRewardMap = new Map();
        members.forEach(m => {
            const mId = String(m.employee_id || m.EmployeeID || m.id || '').trim();
            if (mId && m.emp_reward) memberRewardMap.set(mId, String(m.emp_reward).trim());
        });

        giftWinnersTableBody.innerHTML = giftWinners.map((w, idx) => {
            const formattedTime = formatThaiDateTime(w.wonAt);
            const isDelivered = w.delivered === true;
            const statusHtml = isDelivered
                ? `<span class="delivery-status-pill status-delivered" onclick="toggleGiftWinnerDelivery('${w.id}')" title="คลิกเพื่อเปลี่ยนเป็นยังไม่ได้รับ">✓ รับแล้ว</span>`
                : `<span class="delivery-status-pill status-pending" onclick="toggleGiftWinnerDelivery('${w.id}')" title="คลิกเพื่อเปลี่ยนเป็นรับรางวัลแล้ว">🕒 ยังไม่ได้รับ</span>`;

            const empRewardVal = String(w.tier || w.emp_reward || memberRewardMap.get(String(w.empId || '').trim()) || '').trim();
            const tierNorm = empRewardVal.toLowerCase().replace(/\s+/g, ' ');
            let tierNum = '';
            let tierClass = '';
            if (tierNorm === 'grand ambassador') {
                tierNum = '1';
                tierClass = 'tier-ga';
            } else if (tierNorm === 'ambassador') {
                tierNum = '2';
                tierClass = 'tier-amb';
            } else if (tierNorm === 'diamond') {
                tierNum = '3';
                tierClass = 'tier-dia';
            }

            const empRewardBadgeHtml = empRewardVal
                ? `<span class="pill-tier-quota ${tierClass}">${empRewardVal}</span>`
                : `<span class="empty-cell-dash">-</span>`;

            const tierCircleHtml = tierNum
                ? `<span class="gift-tier-circle tier-circle-${tierNum}" title="${empRewardVal}">${tierNum}</span>`
                : '';

            return `
                <tr>
                    <td style="text-align: center; color: #94a3b8; font-size: 0.82rem;">${idx + 1}</td>
                    <td style="color: #cbd5e1; font-size: 0.8rem; white-space: nowrap;">${formattedTime}</td>
                    <td style="text-align: center;"><span class="empid-badge">${w.empId || '-'}</span></td>
                    <td><strong style="color: #f8fafc; font-size: 0.88rem;">${w.empName || '-'}</strong></td>
                    <td style="color: #cbd5e1; font-size: 0.82rem;">${w.branch && w.branch !== '-' ? w.branch : (w.zone || '-')}</td>
                    <td style="text-align: center;"><span class="badge-group-pill">${w.department || '-'}</span></td>
                    <td style="text-align: center;">${empRewardBadgeHtml}</td>
                    <td>
                        <div class="gift-prize-cell-wrap">
                            ${tierCircleHtml}
                            <span class="badge-prize-orange" style="white-space: nowrap;">${w.giftIcon || '🎀'} ${w.prizeTitle || 'Lucky Gift'}</span>
                        </div>
                    </td>
                    <td style="text-align: center;">${statusHtml}</td>
                    <td style="text-align: center;">
                        <button type="button" class="btn-action-sm btn-action-del" onclick="deleteGiftWinnerItem('${w.id}')" title="ลบรายการและคืนสิทธิ์">
                            ✕
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    window.toggleGiftWinnerDelivery = function (id) {
        const newStatus = state.toggleGiftWinnerDelivered(id);
        renderGiftWinners();
        showToast(newStatus ? 'เปลี่ยนสถานะเป็น: รับรางวัลแล้ว' : 'เปลี่ยนสถานะเป็น: ยังไม่ได้รับ');
        if (sound) sound.playClick();
    };

    window.deleteGiftWinnerItem = async function (id) {
        const ok = await showAdminConfirm('ยืนยันการลบผู้ได้รับรางวัลสุ่มท่านนี้หรือไม่?\n(ของขวัญสุ่มจะถูกคืนสิทธิ์ และพนักงานจะสามารถร่วมสุ่มได้อีกครั้ง)', {
            title: 'ยืนยันการลบผู้ได้รับรางวัลสุ่ม',
            icon: '🗑️',
            confirmText: 'ลบรายการ',
            danger: true
        });
        if (!ok) return;
        state.deleteGiftWinner(id);
        renderGiftWinners();
        renderGifts();
        showToast('ลบรายการผู้ได้รับรางวัลสุ่มเรียบร้อยแล้ว');
    };

    function exportGiftWinnersExcelAction() {
        const giftWinners = state.getGiftWinners();
        if (giftWinners.length === 0) {
            showAdminAlert('ยังไม่มีข้อมูลผู้ได้รับรางวัลสุ่มในตาราง oneretail_gift ให้ส่งออก', {
                title: 'ไม่มีข้อมูลส่งออก',
                icon: 'ℹ️'
            });
            return;
        }
        const exportData = giftWinners.map((w, idx) => ({
            'ลำดับ': idx + 1,
            'เวลาที่สุ่ม': formatThaiDateTime(w.wonAt),
            'รหัสพนักงาน': w.empId || '-',
            'ชื่อ - นามสกุล': w.empName || '-',
            'สาขา/โซน': w.branch && w.branch !== '-' ? w.branch : (w.zone || '-'),
            'กลุ่ม': w.department || '-',
            'emp_reward': w.tier || w.emp_reward || '-',
            'ชื่อของขวัญสุ่ม': w.prizeTitle || 'Lucky Gift',
            'สถานะรับรางวัล': w.delivered ? 'รับรางวัลแล้ว' : 'ยังไม่ได้รับ'
        }));
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(exportData);
        XLSX.utils.book_append_sheet(wb, ws, 'oneretail_gift');
        XLSX.writeFile(wb, `oneretail_gift_winners_${new Date().toISOString().slice(0, 10)}.xlsx`);
        showToast('ส่งออกไฟล์ Excel รายชื่อผู้รับรางวัลสุ่มเรียบร้อยแล้ว');
    }

    async function resetGiftWinnersAction() {
        const confirmed = await showAdminConfirm('คำเตือน: คุณต้องการรีเซ็ตผลรางวัลสุ่มทั้งหมดในตาราง oneretail_gift ใช่หรือไม่?\n(ประวัติผู้โชคดีของขวัญสุ่มจะถูกลบทั้งหมด และจำนวนสุ่มแล้วจะถูกรีเซ็ตเป็น 0)', {
            title: 'ยืนยันการรีเซ็ตผลรางวัลสุ่มทั้งหมด',
            icon: '🔄',
            confirmText: 'ยืนยันรีเซ็ตทั้งหมด',
            danger: true
        });
        if (!confirmed) return;

        if (btnResetGiftWinnersEl) btnResetGiftWinnersEl.disabled = true;
        try {
            await state.resetGiftWinners();
            renderGiftWinners();
            renderGifts();
            renderStats();
            showToast('รีเซ็ตผลรางวัลสุ่มทั้งหมดเรียบร้อยแล้ว');
        } catch (err) {
            console.error('[Admin] resetGiftWinners error:', err);
            showToast('เกิดข้อผิดพลาดในการรีเซ็ตผลรางวัลสุ่ม');
        } finally {
            if (btnResetGiftWinnersEl) btnResetGiftWinnersEl.disabled = false;
        }
    }

    if (btnExportGiftWinnersExcelEl) {
        btnExportGiftWinnersExcelEl.addEventListener('click', exportGiftWinnersExcelAction);
    }
    if (btnResetGiftWinnersEl) {
        btnResetGiftWinnersEl.addEventListener('click', resetGiftWinnersAction);
    }

    // Real-time listener for reward draw stage (reward.html & remote-reward.html)
    if (typeof BroadcastChannel !== 'undefined') {
        try {
            const rewardSyncChannel = new BroadcastChannel('oneretail_reward_channel');
            rewardSyncChannel.onmessage = (event) => {
                if (event.data && (
                    event.data.type === 'WINNER_REVEALED' ||
                    event.data.type === 'STAGE_SYNC' ||
                    event.data.type === 'REROLL_TRIGGERED' ||
                    event.data.type === 'WINNER_RECORDED' ||
                    event.data.type === 'WINNERS_UPDATED'
                )) {
                    renderWinners();
                    renderPrizes();
                    renderParticipants();
                    renderStats();
                }
            };
        } catch (e) {
            console.warn('[Admin] BroadcastChannel error:', e);
        }
    }

    // Cross-tab storage update listener for winners, members, prizes, gifts
    window.addEventListener('storage', (e) => {
        if (e.key === 'oneretail_winners' || e.key === 'oneretail_member' || e.key === 'oneretail_reward' || e.key === 'oneretail_gift' || e.key === 'oneretail_reward_sync_state' || e.key === 'oneretail_draw_eligibility_mode') {
            syncEligibilityToggleUI();
            renderWinners();
            renderPrizes();
            renderGifts();
            renderGiftWinners();
            renderParticipants();
            renderStats();
        }
    });

    // Draw Eligibility Slider Toggle (All Members vs Registered Only - Default: Registered Only)
    const eligibilityToggleInputs = Array.from(document.querySelectorAll('.js-draw-eligibility-toggle'));
    function syncEligibilityToggleUI() {
        const isRegOnly = state.getDrawEligibilityMode() === 'registered_only';
        eligibilityToggleInputs.forEach(input => {
            input.checked = isRegOnly;
            const box = input.closest('.eligibility-switch-box');
            if (box) {
                const lblAll = box.querySelector('.elig-label-all');
                const lblReg = box.querySelector('.elig-label-reg');
                if (lblAll) lblAll.classList.toggle('active', !isRegOnly);
                if (lblReg) lblReg.classList.toggle('active', isRegOnly);
            }
        });
    }

    eligibilityToggleInputs.forEach(input => {
        input.addEventListener('change', () => {
            const nextMode = input.checked ? 'registered_only' : 'all_members';
            state.setDrawEligibilityMode(nextMode);
            syncEligibilityToggleUI();
            renderStats();
            renderWinners();
            renderGiftWinners();
            showToast(nextMode === 'registered_only'
                ? 'เงื่อนไขการสุ่ม: เฉพาะผู้ลงทะเบียน'
                : 'เงื่อนไขการสุ่ม: สุ่มทั้งหมด');
            if (sound) sound.playClick();
        });
        const box = input.closest('.eligibility-switch-box');
        if (box) {
            const lblAll = box.querySelector('.elig-label-all');
            const lblReg = box.querySelector('.elig-label-reg');
            if (lblAll) {
                lblAll.addEventListener('click', () => {
                    if (input.checked) {
                        input.checked = false;
                        input.dispatchEvent(new Event('change'));
                    }
                });
            }
            if (lblReg) {
                lblReg.addEventListener('click', () => {
                    if (!input.checked) {
                        input.checked = true;
                        input.dispatchEvent(new Event('change'));
                    }
                });
            }
        }
    });
    syncEligibilityToggleUI();
    if (window.FirebaseSync && typeof window.FirebaseSync.fetchVoteSettingsFromCloud === 'function') {
        window.FirebaseSync.fetchVoteSettingsFromCloud().then(() => {
            syncEligibilityToggleUI();
            renderStats();
            renderWinners();
            renderGiftWinners();
        }).catch(() => {});
    }

    // Auto-refresh when admin window receives focus or tab becomes visible
    window.addEventListener('focus', () => {
        renderWinners();
        renderPrizes();
        renderGifts();
        renderGiftWinners();
        renderStats();
    });
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
            renderWinners();
            renderPrizes();
            renderGifts();
            renderGiftWinners();
            renderStats();
        }
    });



    // ========================================================
    // TAB SWITCHING
    // ========================================================
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabId = btn.getAttribute('data-tab');
            tabBtns.forEach(b => b.classList.remove('active'));
            tabPanes.forEach(p => p.classList.remove('active'));

            // Always clear participant search input when navigating between tabs
            if (typeof window.clearParticipantSearchInput === 'function') {
                window.clearParticipantSearchInput();
            }

            btn.classList.add('active');
            const targetPane = document.getElementById(tabId);
            if (targetPane) targetPane.classList.add('active');
            if (tabId === 'tab-participants') {
                renderParticipants();
            }
            if (tabId === 'tab-registration') {
                renderRegistrationDashboard();
            }
            if (tabId === 'tab-box') {
                loadAndRenderBoxTab();
            }
            if (tabId === 'tab-gifts') {
                renderGifts();
            }
            if (tabId === 'tab-gift-winners') {
                renderGiftWinners();
                if (window.FirebaseSync && typeof window.FirebaseSync.fetchGiftsFromCloud === 'function') {
                    window.FirebaseSync.fetchGiftsFromCloud().then(() => {
                        renderGifts();
                        renderGiftWinners();
                    }).catch(() => { });
                }
            }
            if (tabId === 'tab-prizes') {
                renderPrizes();
                renderWinners();
            }
            if (tabId === 'tab-winners') {
                renderWinners();
                if (window.FirebaseSync && typeof window.FirebaseSync.fetchWinnersFromCloud === 'function') {
                    window.FirebaseSync.fetchWinnersFromCloud().then(() => renderWinners()).catch(() => { });
                }
            }
            renderStats();
            if (sound) sound.playClick();
        });
    });

    // Subscribe to state broadcasts
    state.subscribe((event) => {
        if (event.type === 'MEMBERS_UPDATED' || event.type === 'PARTICIPANTS_UPDATED' || event.type === 'PRIZES_UPDATED' || event.type === 'GIFTS_UPDATED' || event.type === 'WINNERS_UPDATED' || event.type === 'WINNER_RECORDED' || event.type === 'WINNERS_RESET' || event.type === 'WINNER_DELETED' || event.type === 'STORAGE_UPDATED' || event.type === 'DRAW_ELIGIBILITY_UPDATED') {
            syncEligibilityToggleUI();
            renderAll();
        }
    });

    // Initial render & Dashboard controls setup
    initThemeToggle();
    initFullscreenToggle();
    initRegistrationQrModal();

    // ========================================================
    // TAB 2.2: กล่องของขวัญ (oneretail_box) MANAGEMENT
    // ========================================================
    let cachedBoxData = {
        config: {
            isOpen: true,
            prizeTitle: 'บัตรกำนัล Starbucks 300 บาท',
            prizePhoto: 'images/Starbucks-300.png',
            quotaGrandAmbassador: 10,
            quotaAmbassador: 20,
            quotaDiamond: 30,
            usedGrandAmbassador: 0,
            usedAmbassador: 0,
            usedDiamond: 0,
            drawStrategy: 'dynamic'
        },
        records: []
    };

    const boxTableBodyEl = document.getElementById('boxRecordsTableBody');
    const badgeBoxCountEl = document.getElementById('badgeBoxCount');
    const kpiBoxGAEl = document.getElementById('kpiBoxGA');
    const kpiBoxGARemainEl = document.getElementById('kpiBoxGARemain');
    const kpiBoxAmbEl = document.getElementById('kpiBoxAmb');
    const kpiBoxAmbRemainEl = document.getElementById('kpiBoxAmbRemain');
    const kpiBoxDiaEl = document.getElementById('kpiBoxDia');
    const kpiBoxDiaRemainEl = document.getElementById('kpiBoxDiaRemain');
    const kpiBoxClaimedEl = document.getElementById('kpiBoxClaimed');
    const kpiBoxOpenedTotalEl = document.getElementById('kpiBoxOpenedTotal');
    const inputBoxQuotaGAEl = document.getElementById('inputBoxQuotaGA');
    const inputBoxQuotaAmbEl = document.getElementById('inputBoxQuotaAmb');
    const inputBoxQuotaDiaEl = document.getElementById('inputBoxQuotaDia');
    const selectBoxStrategyEl = document.getElementById('selectBoxStrategy');
    const toggleBoxActivityOpenEl = document.getElementById('toggleBoxActivityOpen');
    const filterBoxTierSelectEl = document.getElementById('filterBoxTierSelect');
    const filterBoxResultSelectEl = document.getElementById('filterBoxResultSelect');
    const btnSaveBoxConfigEl = document.getElementById('btnSaveBoxConfig');
    const btnRefreshBoxEl = document.getElementById('btnRefreshBox');
    const btnExportBoxExcelEl = document.getElementById('btnExportBoxExcel');
    const btnResetBoxAllEl = document.getElementById('btnResetBoxAll');

    function computeEligibleBoxPoolCounts() {
        const members = state.getMembers() || [];
        let totalEligibleGrandAmbassador = 0;
        let totalEligibleAmbassador = 0;
        let totalEligibleDiamond = 0;
        members.forEach(m => {
            const rawMem = String(m.Member || m.member || '').trim().toLowerCase();
            if (rawMem !== 'member' && rawMem !== 'mamber') return;
            const tier = String(m.emp_reward || m.EmpReward || '').trim().toLowerCase().replace(/\s+/g, ' ');
            if (tier === 'grand ambassador') totalEligibleGrandAmbassador++;
            else if (tier === 'ambassador') totalEligibleAmbassador++;
            else if (tier === 'diamond') totalEligibleDiamond++;
        });
        return { totalEligibleGrandAmbassador, totalEligibleAmbassador, totalEligibleDiamond };
    }

    function renderBoxTab() {
        const cfg = cachedBoxData.config || {};
        const records = Array.isArray(cachedBoxData.records) ? cachedBoxData.records : [];
        const pool = computeEligibleBoxPoolCounts();

        const qGA = parseInt(cfg.quotaGrandAmbassador, 10) || 0;
        const qAmb = parseInt(cfg.quotaAmbassador, 10) || 0;
        const qDia = parseInt(cfg.quotaDiamond, 10) || 0;
        const wonRecords = records.filter(r => r.result === 'won');
        const usedGA = wonRecords.filter(r => String(r.emp_reward || '').trim().toLowerCase() === 'grand ambassador').length;
        const usedAmb = wonRecords.filter(r => String(r.emp_reward || '').trim().toLowerCase() === 'ambassador').length;
        const usedDia = wonRecords.filter(r => String(r.emp_reward || '').trim().toLowerCase() === 'diamond').length;
        const claimedCount = wonRecords.filter(r => r.claimed === true).length;

        const totGA = pool.totalEligibleGrandAmbassador || parseInt(cfg.totalEligibleGrandAmbassador, 10) || 0;
        const totAmb = pool.totalEligibleAmbassador || parseInt(cfg.totalEligibleAmbassador, 10) || 0;
        const totDia = pool.totalEligibleDiamond || parseInt(cfg.totalEligibleDiamond, 10) || 0;

        if (badgeBoxCountEl) badgeBoxCountEl.textContent = wonRecords.length;
        if (kpiBoxGAEl) kpiBoxGAEl.textContent = `${usedGA} / ${qGA}`;
        if (kpiBoxGARemainEl) kpiBoxGARemainEl.textContent = `คงเหลือ ${Math.max(0, qGA - usedGA)} รางวัล • ผู้มีสิทธิ์ ${totGA} คน`;
        if (kpiBoxAmbEl) kpiBoxAmbEl.textContent = `${usedAmb} / ${qAmb}`;
        if (kpiBoxAmbRemainEl) kpiBoxAmbRemainEl.textContent = `คงเหลือ ${Math.max(0, qAmb - usedAmb)} รางวัล • ผู้มีสิทธิ์ ${totAmb} คน`;
        if (kpiBoxDiaEl) kpiBoxDiaEl.textContent = `${usedDia} / ${qDia}`;
        if (kpiBoxDiaRemainEl) kpiBoxDiaRemainEl.textContent = `คงเหลือ ${Math.max(0, qDia - usedDia)} รางวัล • ผู้มีสิทธิ์ ${totDia} คน`;
        if (kpiBoxClaimedEl) kpiBoxClaimedEl.textContent = `${claimedCount} / ${wonRecords.length}`;
        if (kpiBoxOpenedTotalEl) kpiBoxOpenedTotalEl.textContent = `เปิดกล่องแล้วทั้งหมด ${records.length} ท่าน`;

        // Auto-sync total eligible Member counts (registered + unregistered) into oneretail_box/config for 100% fair urn draw
        if (window.FirebaseSync && typeof window.FirebaseSync.saveBoxConfig === 'function' && (totGA + totAmb + totDia) > 0) {
            if (
                parseInt(cfg.totalEligibleGrandAmbassador, 10) !== pool.totalEligibleGrandAmbassador ||
                parseInt(cfg.totalEligibleAmbassador, 10) !== pool.totalEligibleAmbassador ||
                parseInt(cfg.totalEligibleDiamond, 10) !== pool.totalEligibleDiamond
            ) {
                window.FirebaseSync.saveBoxConfig(pool).catch(() => {});
            }
        }

        if (inputBoxQuotaGAEl && document.activeElement !== inputBoxQuotaGAEl) inputBoxQuotaGAEl.value = qGA;
        if (inputBoxQuotaAmbEl && document.activeElement !== inputBoxQuotaAmbEl) inputBoxQuotaAmbEl.value = qAmb;
        if (inputBoxQuotaDiaEl && document.activeElement !== inputBoxQuotaDiaEl) inputBoxQuotaDiaEl.value = qDia;
        if (selectBoxStrategyEl) selectBoxStrategyEl.value = cfg.drawStrategy === 'first_come' ? 'first_come' : 'dynamic';
        if (toggleBoxActivityOpenEl) {
            toggleBoxActivityOpenEl.checked = cfg.isOpen !== false;
            const box = toggleBoxActivityOpenEl.closest('.eligibility-switch-box');
            if (box) {
                const lOff = box.querySelector('.box-open-lbl-off');
                const lOn = box.querySelector('.box-open-lbl-on');
                if (lOff) lOff.classList.toggle('active', cfg.isOpen === false);
                if (lOn) lOn.classList.toggle('active', cfg.isOpen !== false);
            }
        }

        if (!boxTableBodyEl) return;
        const fTier = filterBoxTierSelectEl ? filterBoxTierSelectEl.value : 'all';
        const fResult = filterBoxResultSelectEl ? filterBoxResultSelectEl.value : 'all';

        const filtered = records.filter(r => {
            if (fTier !== 'all' && String(r.emp_reward || '').trim().toLowerCase() !== fTier.toLowerCase()) return false;
            if (fResult !== 'all' && r.result !== fResult) return false;
            return true;
        });

        if (filtered.length === 0) {
            boxTableBodyEl.innerHTML = '<tr><td colspan="10" class="table-empty">ยังไม่มีข้อมูลผู้เปิดกล่องของขวัญในตาราง oneretail_box</td></tr>';
            return;
        }

        boxTableBodyEl.innerHTML = filtered.map((r, idx) => {
            const tierNorm = String(r.emp_reward || '').trim().toLowerCase();
            const tierCls = tierNorm === 'grand ambassador' ? 'tier-ga' : (tierNorm === 'ambassador' ? 'tier-amb' : (tierNorm === 'diamond' ? 'tier-dia' : ''));
            const isWon = r.result === 'won';
            const resultHtml = isWon
                ? `<span class="box-result-pill-won">🎁 ${r.prizeTitle || 'บัตรกำนัล Starbucks 300 บาท'}</span>`
                : `<span class="box-result-pill-missed">ไม่ได้รับรางวัล</span>`;

            const claimHtml = !isWon
                ? `<span class="empty-cell-dash">-</span>`
                : (r.claimed === true
                    ? `<span class="delivery-status-pill status-delivered" onclick="toggleBoxRecordClaim('${r.empId}', false)" title="คลิกเพื่อเปลี่ยนเป็นยังไม่รับ">✓ รับรางวัลแล้ว</span>`
                    : `<span class="delivery-status-pill status-pending" onclick="toggleBoxRecordClaim('${r.empId}', true)" title="คลิกเพื่อยืนยันรับรางวัล">🕒 ยังไม่ได้รับ</span>`);

            return `
                <tr>
                    <td style="text-align: center; color: #94a3b8;">${idx + 1}</td>
                    <td style="color: #cbd5e1; font-size: 0.8rem; white-space: nowrap;">${formatThaiDateTime(r.openedAt)}</td>
                    <td style="text-align: center;"><span class="empid-badge">${r.empId || r.id || '-'}</span></td>
                    <td><strong style="color: #f8fafc;">${r.empName || '-'}</strong></td>
                    <td style="text-align: center;">${r.emp_reward ? `<span class="pill-tier-quota ${tierCls}">${r.emp_reward}</span>` : '-'}</td>
                    <td style="color: #cbd5e1; font-size: 0.82rem;">${r.emp_branch || '-'} ${r.emp_rh && r.emp_rh !== '-' ? `(${r.emp_rh})` : ''}</td>
                    <td style="text-align: center; color: #fde047;">#${r.boxIndex || '-'}</td>
                    <td style="text-align: center;">${resultHtml}</td>
                    <td style="text-align: center;">${claimHtml}</td>
                    <td style="text-align: center;">
                        <button type="button" class="btn-action-sm btn-action-del" onclick="deleteBoxRecordItem('${r.empId || r.id}')" title="ลบรายการและคืนสิทธิ์เปิดกล่อง">✕</button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    async function loadAndRenderBoxTab() {
        if (window.FirebaseSync && typeof window.FirebaseSync.fetchAllBoxRecordsFromCloud === 'function') {
            cachedBoxData = await window.FirebaseSync.fetchAllBoxRecordsFromCloud();
        }
        renderBoxTab();
    }

    if (window.FirebaseSync && typeof window.FirebaseSync.subscribe === 'function') {
        window.FirebaseSync.subscribe(ev => {
            if (ev && ev.type === 'BOX_UPDATED' && ev.data) {
                cachedBoxData = ev.data;
                renderBoxTab();
            } else if (ev && ev.type === 'VOTE_SETTINGS_UPDATED') {
                syncEligibilityToggleUI();
                renderStats();
                renderWinners();
                renderGiftWinners();
            }
        });
    }

    window.toggleBoxRecordClaim = async function (empId, nextClaimed) {
        if (window.FirebaseSync && typeof window.FirebaseSync.toggleBoxClaimStatus === 'function') {
            await window.FirebaseSync.toggleBoxClaimStatus(empId, nextClaimed);
            showToast(nextClaimed ? 'เปลี่ยนสถานะเป็น: รับรางวัลแล้ว' : 'เปลี่ยนสถานะเป็น: ยังไม่ได้รับ');
            await loadAndRenderBoxTab();
        }
    };

    window.deleteBoxRecordItem = async function (empId) {
        const ok = await showAdminConfirm(`ยืนยันการลบข้อมูลเปิดกล่องของรหัส ${empId} หรือไม่?\n(พนักงานจะสามารถเปิดกล่องใหม่ได้ และคืนโควต้าหากเคยได้รับรางวัล)`, {
            title: 'ยืนยันการลบรายการเปิดกล่อง',
            icon: '🗑️',
            confirmText: 'ลบและคืนสิทธิ์',
            danger: true
        });
        if (!ok) return;
        if (window.FirebaseSync && typeof window.FirebaseSync.deleteBoxRecord === 'function') {
            await window.FirebaseSync.deleteBoxRecord(empId);
            showToast('ลบรายการและคืนสิทธิ์เรียบร้อยแล้ว');
            await loadAndRenderBoxTab();
        }
    };

    if (btnSaveBoxConfigEl) {
        btnSaveBoxConfigEl.addEventListener('click', async () => {
            const pool = computeEligibleBoxPoolCounts();
            const updates = {
                quotaGrandAmbassador: Math.max(0, parseInt(inputBoxQuotaGAEl ? inputBoxQuotaGAEl.value : 10, 10) || 0),
                quotaAmbassador: Math.max(0, parseInt(inputBoxQuotaAmbEl ? inputBoxQuotaAmbEl.value : 20, 10) || 0),
                quotaDiamond: Math.max(0, parseInt(inputBoxQuotaDiaEl ? inputBoxQuotaDiaEl.value : 30, 10) || 0),
                ...pool,
                drawStrategy: selectBoxStrategyEl ? selectBoxStrategyEl.value : 'dynamic'
            };
            if (window.FirebaseSync && typeof window.FirebaseSync.saveBoxConfig === 'function') {
                cachedBoxData.config = await window.FirebaseSync.saveBoxConfig(updates);
                renderBoxTab();
                showToast('บันทึกโควต้ากล่องของขวัญ (oneretail_box) เรียบร้อยแล้ว');
                if (sound) sound.playClick();
            }
        });
    }

    if (toggleBoxActivityOpenEl) {
        toggleBoxActivityOpenEl.addEventListener('change', async () => {
            const isOpen = !!toggleBoxActivityOpenEl.checked;
            if (window.FirebaseSync && typeof window.FirebaseSync.saveBoxConfig === 'function') {
                cachedBoxData.config = await window.FirebaseSync.saveBoxConfig({ isOpen });
                renderBoxTab();
                showToast(isOpen ? 'เปิดกิจกรรมกล่องของขวัญหน้า index แล้ว' : 'ปิดกิจกรรมกล่องของขวัญหน้า index แล้ว');
                if (sound) sound.playClick();
            }
        });
    }

    if (filterBoxTierSelectEl) filterBoxTierSelectEl.addEventListener('change', renderBoxTab);
    if (filterBoxResultSelectEl) filterBoxResultSelectEl.addEventListener('change', renderBoxTab);
    if (btnRefreshBoxEl) btnRefreshBoxEl.addEventListener('click', async () => {
        await loadAndRenderBoxTab();
        showToast('รีเฟรชข้อมูลตาราง oneretail_box แล้ว');
    });

    if (btnExportBoxExcelEl) {
        btnExportBoxExcelEl.addEventListener('click', () => {
            const records = cachedBoxData.records || [];
            if (records.length === 0) {
                showAdminAlert('ยังไม่มีข้อมูลผู้เปิดกล่องของขวัญให้ส่งออก', { title: 'ไม่มีข้อมูล', icon: 'ℹ️' });
                return;
            }
            const exportRows = records.map((r, idx) => ({
                'ลำดับ': idx + 1,
                'เวลาเปิดกล่อง': formatThaiDateTime(r.openedAt),
                'รหัสพนักงาน': r.empId || r.id || '-',
                'ชื่อ - นามสกุล': r.empName || '-',
                'emp_reward': r.emp_reward || '-',
                'สาขา': r.emp_branch || '-',
                'RH': r.emp_rh || '-',
                'กล่องใบที่': r.boxIndex || '-',
                'ผลการสุ่ม': r.result === 'won' ? (r.prizeTitle || 'บัตรกำนัล Starbucks 300 บาท') : 'ไม่ได้รับรางวัล',
                'สถานะรับรางวัล': r.result === 'won' ? (r.claimed ? 'รับรางวัลแล้ว' : 'ยังไม่ได้รับ') : '-'
            }));
            const wb = XLSX.utils.book_new();
            const ws = XLSX.utils.json_to_sheet(exportRows);
            XLSX.utils.book_append_sheet(wb, ws, 'oneretail_box');
            XLSX.writeFile(wb, `oneretail_box_${new Date().toISOString().slice(0, 10)}.xlsx`);
            showToast('ส่งออกไฟล์ Excel ตาราง oneretail_box เรียบร้อยแล้ว');
        });
    }

    if (btnResetBoxAllEl) {
        btnResetBoxAllEl.addEventListener('click', async () => {
            const ok = await showAdminConfirm('คำเตือน: ต้องการรีเซ็ตข้อมูลการเปิดกล่องทั้งหมดในตาราง oneretail_box ใช่หรือไม่?\n(ผู้ร่วมงานทุกคนจะสามารถเปิดกล่องใหม่ได้ และยอดโควต้าที่ใช้ไปจะกลับเป็น 0)', {
                title: 'ยืนยันการรีเซ็ต oneretail_box',
                icon: '🔄',
                confirmText: 'ยืนยันรีเซ็ตทั้งหมด',
                danger: true
            });
            if (!ok) return;
            if (window.FirebaseSync && typeof window.FirebaseSync.resetAllBoxRecordsFromCloud === 'function') {
                await window.FirebaseSync.resetAllBoxRecordsFromCloud();
                showToast('รีเซ็ตข้อมูลตาราง oneretail_box เรียบร้อยแล้ว');
                await loadAndRenderBoxTab();
            }
        });
    }

    loadAndRenderBoxTab();

    // Setup sortable header click listeners
    const sortHeaders = document.querySelectorAll('.crsdg-member-table th.sortable-th');
    sortHeaders.forEach(th => {
        th.style.cursor = 'pointer';
        th.addEventListener('click', (e) => {
            const sortKey = th.getAttribute('data-sort');
            if (sortKey) window.handleTableSort(sortKey);
        });
    });

    // Setup Firebase Sync Button (All Database Tables)
    const btnSyncFirebaseMembers = document.getElementById('btnSyncFirebaseMembers');
    if (btnSyncFirebaseMembers) {
        btnSyncFirebaseMembers.addEventListener('click', async () => {
            if (sound) sound.playClick();
            showToast('☁️ กำลังดึงข้อมูลทุกตารางจาก Firebase Firestore (oneretail_member, crsdg_nameteam, crsdg_team, crsdg_player, crsdg_quiz, crsdg_evaluations, oneretail_vote)...');
            btnSyncFirebaseMembers.disabled = true;
            try {
                if (window.FirebaseSync && typeof window.FirebaseSync.fetchAllDataFromCloud === 'function') {
                    const allData = await window.FirebaseSync.fetchAllDataFromCloud();
                    if (allData) {
                        state.applyCloudData(allData);
                        renderAll();
                        showToast(`✅ ซิงค์ข้อมูลทุกตารางจาก Firebase สำเร็จเรียบร้อยแล้ว (${allData.members?.length || 0} พนักงาน, ${allData.players?.length || 0} ทีม)`);
                    } else {
                        showToast('ℹ️ ดึงข้อมูลจาก Firebase สำเร็จ');
                    }
                } else if (window.FirebaseSync && typeof window.FirebaseSync.fetchMembersFromCloud === 'function') {
                    const cloudList = await window.FirebaseSync.fetchMembersFromCloud();
                    if (cloudList && cloudList.length > 0) {
                        state.applyCloudMembers(cloudList);
                        renderAll();
                        showToast(`✅ ดึงข้อมูลสำเร็จ ${cloudList.length} ท่านจาก Firebase (oneretail_member) เรียบร้อยแล้ว`);
                    }
                } else {
                    showToast('⚠️ ไม่พบโมดูล FirebaseSync ในระบบ');
                }
            } catch (err) {
                console.error('[Admin] Manual Firebase sync error:', err);
                showToast(`⚠️ เกิดข้อผิดพลาดในการดึงข้อมูลจาก Firebase: ${err.message}`);
            } finally {
                btnSyncFirebaseMembers.disabled = false;
            }
        });
    }

    // Prevent Chrome autofill (e.g. "08400") from populating the employee search box on load
    if (searchParticipantInput) {
        const clearAutoFilledSearch = () => {
            if (document.activeElement !== searchParticipantInput && searchParticipantInput.value) {
                searchParticipantInput.value = '';
                const clearBtn = document.getElementById('btnClearSearchParticipant');
                if (clearBtn) clearBtn.style.display = 'none';
                renderParticipants();
            }
        };
        searchParticipantInput.value = '';
        setTimeout(clearAutoFilledSearch, 150);
        setTimeout(clearAutoFilledSearch, 500);
    }

    // Note: FirebaseSync.initWebSDK() already attaches realtime onSnapshot listeners for oneretail_member,
    // oneretail_reward, and oneretail_winners — no redundant fetchAllDataFromCloud() on load!
    renderAll();
});
