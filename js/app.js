/**
 * CRSDG New Year 2027 - Mobile Portal & Registration Controller (js/app.js)
 * Features:
 *  1. Employee ID validation against oneretail_member
 *  2. Photo presence check & interactive cropper (zoom in/out, pan, scale)
 *  3. Storage in physical folder: storage/Member/<empId>.jpg
 *  4. Fixed Top Bar: Logo + "CRSDG New Year 2027", User Avatar + Logout Icon
 *  5. Fixed Bottom Navigation Bar (5 Tabs):
 *     - 🏠 หน้าหลัก (Home & Lucky Draw Real-time)
 *     - 👥 คุณและทีม (Your Team & Members)
 *     - ✨ โหวต AI (AI Voting for Teams)
 *     - 🎮 เกม 4 ต่อ 4 (4 vs 4 Match & Live Scores)
 *     - 👤 ข้อมูลคุณ (Your Profile, Edit Photo, Full Name, Logout Button)
 */

(function () {
  'use strict';

  // Active state
  let currentEmployee = null;
  let activeTab = 'home'; // 'home' | 'team' | 'vote' | 'game' | 'profile'
  let cropperImage = null;
  let cropperState = {
    zoom: 1.0,
    baseScale: 1.0,
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    initialPinchDistance: null,
    initialPinchZoom: 1.0
  };

  // ========================================================
  // SYSTEM ALERT & CONFIRM LIGHTBOX MODAL (REPLACES BROWSER ALERT & CONFIRM)
  // ========================================================
  let userAlertCallback = null;
  let userConfirmCallback = null;
  let userCancelCallback = null;

  function showUserAlert(message, title = 'แจ้งเตือนระบบ', icon = '⚠️', onClose = null) {
    userAlertCallback = typeof onClose === 'function' ? onClose : null;
    userConfirmCallback = null;
    userCancelCallback = null;

    const modal = document.getElementById('userAlertModal');
    const titleEl = document.getElementById('userAlertTitle');
    const msgEl = document.getElementById('userAlertMessage');
    const badgeEl = document.getElementById('userAlertBadge');
    const btnCancel = document.getElementById('btnCancelUserAlert');
    const btnConfirm = document.getElementById('btnConfirmUserAlert');

    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = message || '';
    if (badgeEl) badgeEl.textContent = icon;

    if (btnCancel) btnCancel.style.display = 'none';
    if (btnConfirm) {
      btnConfirm.textContent = 'ตกลง';
      btnConfirm.className = 'alert-modal-btn alert-modal-btn-confirm';
    }

    if (modal) {
      modal.classList.add('is-active');
      modal.style.display = 'flex';
    }
  }

  function showUserConfirm(message, title = 'ยืนยันการทำรายการ', icon = '❓', onConfirm = null, onCancel = null, confirmText = 'ยืนยัน', cancelText = 'ยกเลิก', isDanger = false) {
    userConfirmCallback = typeof onConfirm === 'function' ? onConfirm : null;
    userCancelCallback = typeof onCancel === 'function' ? onCancel : null;
    userAlertCallback = null;

    const modal = document.getElementById('userAlertModal');
    const titleEl = document.getElementById('userAlertTitle');
    const msgEl = document.getElementById('userAlertMessage');
    const badgeEl = document.getElementById('userAlertBadge');
    const btnCancel = document.getElementById('btnCancelUserAlert');
    const btnConfirm = document.getElementById('btnConfirmUserAlert');

    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = message || '';
    if (badgeEl) badgeEl.textContent = icon;

    if (btnCancel) {
      btnCancel.style.display = 'block';
      btnCancel.textContent = cancelText;
    }
    if (btnConfirm) {
      btnConfirm.textContent = confirmText;
      btnConfirm.className = isDanger
        ? 'alert-modal-btn alert-modal-btn-confirm alert-modal-btn-danger'
        : 'alert-modal-btn alert-modal-btn-confirm';
    }

    if (modal) {
      modal.classList.add('is-active');
      modal.style.display = 'flex';
    }
  }

  function closeUserAlertModal(isConfirmed = false) {
    const modal = document.getElementById('userAlertModal');
    if (modal) {
      modal.classList.remove('is-active');
      modal.style.display = 'none';
    }

    if (isConfirmed && userConfirmCallback) {
      const cb = userConfirmCallback;
      userConfirmCallback = null;
      userCancelCallback = null;
      userAlertCallback = null;
      try { cb(); } catch (e) { console.warn(e); }
      return;
    }

    if (!isConfirmed && userCancelCallback) {
      const cb = userCancelCallback;
      userConfirmCallback = null;
      userCancelCallback = null;
      userAlertCallback = null;
      try { cb(); } catch (e) { console.warn(e); }
      return;
    }

    if (userAlertCallback) {
      const cb = userAlertCallback;
      userConfirmCallback = null;
      userCancelCallback = null;
      userAlertCallback = null;
      try { cb(); } catch (e) { console.warn(e); }
    }
  }

  window.showUserAlert = showUserAlert;
  window.showUserConfirm = showUserConfirm;
  window.closeUserAlert = () => closeUserAlertModal(false);
  window.alert = function (msg) {
    showUserAlert(String(msg || ''));
  };
  window.confirm = function (msg) {
    showUserAlert(String(msg || ''), 'แจ้งเตือน', 'ℹ️');
    return false;
  };

  const btnConfirmUserAlert = document.getElementById('btnConfirmUserAlert');
  if (btnConfirmUserAlert) {
    btnConfirmUserAlert.addEventListener('click', () => closeUserAlertModal(true));
  }
  const btnCancelUserAlert = document.getElementById('btnCancelUserAlert');
  if (btnCancelUserAlert) {
    btnCancelUserAlert.addEventListener('click', () => closeUserAlertModal(false));
  }
  const userAlertModalEl = document.getElementById('userAlertModal');
  if (userAlertModalEl) {
    userAlertModalEl.addEventListener('click', function (e) {
      if (e.target === this) closeUserAlertModal(false);
    });
  }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const m = document.getElementById('userAlertModal');
      if (m && m.classList.contains('is-active')) closeUserAlertModal(false);
    }
  });

  // DOM Elements - Fixed Bars & Containers
  const appFixedTopBar = document.getElementById('appFixedTopBar');
  const appFixedBottomBar = document.getElementById('appFixedBottomBar');
  const appScrollContainer = document.querySelector('.app-scroll-container');

  // DOM Elements - Views
  const registrationView = document.getElementById('registrationView');
  const photoUploadView = document.getElementById('photoUploadView');
  const homePortalView = document.getElementById('homePortalView');

  // Top Bar Items
  const topbarUserAvatar = document.getElementById('topbarUserAvatar');
  const topbarAvatarImg = document.getElementById('topbarAvatarImg');
  const topbarAvatarLetter = document.getElementById('topbarAvatarLetter');
  const topbarBtnLogout = document.getElementById('topbarBtnLogout');

  // Bottom Navigation Buttons (5 Tabs: home, seating, agenda, lucky, profile)
  const btnNavHome = document.getElementById('btnNavHome');
  const btnNavSeating = document.getElementById('btnNavSeating');
  const btnNavAgenda = document.getElementById('btnNavAgenda');
  const btnNavLucky = document.getElementById('btnNavLucky');
  const btnNavProfile = document.getElementById('btnNavProfile');

  // Tab Panes
  const tabPaneHome = document.getElementById('tabPaneHome');
  const tabPaneSeating = document.getElementById('tabPaneSeating');
  const tabPaneAgenda = document.getElementById('tabPaneAgenda');
  const tabPaneLucky = document.getElementById('tabPaneLucky');
  const tabPaneProfile = document.getElementById('tabPaneProfile');
  const btnProfileLogout = document.getElementById('btnProfileLogout');

  // Tab 1 Elements (หน้าหลัก)
  const homeWelcomeName = document.getElementById('homeWelcomeName');
  const luckyDrawResultContainer = document.getElementById('luckyDrawResultContainer');
  const quickPillTeam = document.getElementById('quickPillTeam');
  const quickPillVote = document.getElementById('quickPillVote');
  const quickPillGame = document.getElementById('quickPillGame');
  const quickPillProfile = document.getElementById('quickPillProfile');

  // Tab 2 Elements (คุณและทีม)
  const myTeamContainer = document.getElementById('myTeamContainer');

  // Tab 3 Elements (โหวต AI)
  const votingTeamsList = document.getElementById('votingTeamsList');

  // Tab 4 Elements (เกม 4 ต่อ 4)
  const liveGameWidget = document.getElementById('liveGameWidget');
  const rosterTeamsGrid = document.getElementById('rosterTeamsGrid');

  // Tab 5 Elements (ข้อมูลคุณ)
  const profileAvatarCircle = document.getElementById('profileAvatarCircle');
  const profileAvatarImg = document.getElementById('profileAvatarImg');
  const profileAvatarLetter = document.getElementById('profileAvatarLetter');
  const btnEditProfilePhoto = document.getElementById('btnEditProfilePhoto');
  const btnChangePhotoAction = document.getElementById('btnChangePhotoAction');
  const profileEmpName = document.getElementById('profileEmpName');
  const profileEmpId = document.getElementById('profileEmpId');
  const profileEmpDept = document.getElementById('profileEmpDept');
  const btnLogoutProfile = document.getElementById('btnLogoutProfile');

  // Registration Form
  const regForm = document.getElementById('regForm');
  const empIdInput = document.getElementById('empId');
  const btnClear = document.getElementById('btnClear');
  const btnSubmit = document.getElementById('btnSubmit');
  const feedbackMsg = document.getElementById('feedbackMsg');
  const formGroupEmpId = document.getElementById('formGroupEmpId');
  const liveRegisteredCount = document.getElementById('liveRegisteredCount');

  // Photo Cropper & Scaler
  const photoDropzoneBox = document.getElementById('photoDropzoneBox');
  const photoCropperWorkspace = document.getElementById('photoCropperWorkspace');
  const memberPhotoFileInput = document.getElementById('memberPhotoFileInput');
  const photoCanvas = document.getElementById('photoCanvas');
  const zoomRangeSlider = document.getElementById('zoomRangeSlider');
  const zoomValueBadge = document.getElementById('zoomValueBadge');
  const btnZoomIn = document.getElementById('btnZoomIn');
  const btnZoomOut = document.getElementById('btnZoomOut');
  const btnResetScale = document.getElementById('btnResetScale');
  const btnRotate90 = document.getElementById('btnRotate90');
  const btnChangePhoto = document.getElementById('btnChangePhoto');
  const btnSavePhoto = document.getElementById('btnSavePhoto');
  const btnSkipPhoto = document.getElementById('btnSkipPhoto');
  const btnBackToHomeFromPhoto = document.getElementById('btnBackToHomeFromPhoto');
  const btnCancelUploadHome = document.getElementById('btnCancelUploadHome');

  // Photo View Header
  const uploadAvatarInitial = document.getElementById('uploadAvatarInitial');
  const uploadEmpName = document.getElementById('uploadEmpName');
  const uploadEmpId = document.getElementById('uploadEmpId');
  const uploadEmpDept = document.getElementById('uploadEmpDept');

  // Claim Prize Modal
  const claimConfirmModal = document.getElementById('claimConfirmModal');
  const claimModalEmpId = document.getElementById('claimModalEmpId');
  const claimModalEmpName = document.getElementById('claimModalEmpName');
  const claimModalPrizeName = document.getElementById('claimModalPrizeName');
  const claimModalPrizeImg = document.getElementById('claimModalPrizeImg');
  const claimModalPrizeFallback = document.getElementById('claimModalPrizeFallback');
  const btnClaimModalConfirm = document.getElementById('btnClaimModalConfirm');
  const btnClaimModalCancel = document.getElementById('btnClaimModalCancel');
  let currentWinningPrize = null;

  // Canvas context
  const ctx = (photoCanvas && typeof photoCanvas.getContext === 'function') ? photoCanvas.getContext('2d') : null;
  const CANVAS_SIZE = 360;
  const CROP_RADIUS = 135; // 270px diameter circle

  // ========================================================
  // 1. INITIALIZATION & STATE SUBSCRIBERS (WITH RATE LIMITING)
  // ========================================================
  let pendingTabRefreshTimer = null;
  let lastTabRefreshTime = 0;
  const TAB_REFRESH_THROTTLE_MS = 600;
  let lastBadgeUpdateTime = 0;
  const BADGE_UPDATE_THROTTLE_MS = 1000;
  let hasPendingBackgroundUpdate = false;

  function throttledUpdateRegisteredCountBadge() {
    const now = Date.now();
    if (now - lastBadgeUpdateTime < BADGE_UPDATE_THROTTLE_MS) return;
    lastBadgeUpdateTime = now;
    updateRegisteredCountBadge();
  }

  function scheduleThrottledTabRefresh() {
    if (document.hidden) {
      hasPendingBackgroundUpdate = true;
      return;
    }
    const now = Date.now();
    const elapsed = now - lastTabRefreshTime;
    if (elapsed >= TAB_REFRESH_THROTTLE_MS) {
      if (pendingTabRefreshTimer) {
        clearTimeout(pendingTabRefreshTimer);
        pendingTabRefreshTimer = null;
      }
      lastTabRefreshTime = now;
      executeTabRefresh();
    } else {
      if (!pendingTabRefreshTimer) {
        pendingTabRefreshTimer = setTimeout(() => {
          pendingTabRefreshTimer = null;
          lastTabRefreshTime = Date.now();
          if (!document.hidden) {
            executeTabRefresh();
          }
        }, TAB_REFRESH_THROTTLE_MS - elapsed);
      }
    }
  }

  function executeTabRefresh() {
    if (!currentEmployee || !homePortalView || homePortalView.style.display === 'none') return;
    if (window.stateManager) {
      const members = window.stateManager.getMembers();
      const targetId = String(currentEmployee.EmployeeID || currentEmployee.id || '').trim().toLowerCase();
      if (targetId) {
        const fresh = members.find(m => String(m.EmployeeID || m.id || '').trim().toLowerCase() === targetId);
        if (fresh) currentEmployee = fresh;
      }
    }
    refreshActiveTabContent();
  }

  function initApp() {
    updateRegisteredCountBadge();

    // Subscribe to Firebase Cloud Sync Realtime Notifications
    if (window.FirebaseSync && typeof window.FirebaseSync.subscribe === 'function') {
      window.FirebaseSync.subscribe((event, data) => {
        if (event === 'VOTE_SETTINGS_UPDATED') {
          if (typeof applyFeatureVisibility === 'function') applyFeatureVisibility();
          if (data && data.last_opened_team) {
            const op = data.last_opened_team;
            if (op && op.timestamp && (Date.now() - op.timestamp < 60000)) {
              if (typeof window.showTeamInvestOpenedModal === 'function') {
                window.showTeamInvestOpenedModal(op);
              }
            }
          }
        }
      });
    }

    if (typeof applyFeatureVisibility === 'function') {
      applyFeatureVisibility();
    }

    // Listen for tab visibility to avoid rendering when tab is hidden in background
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && hasPendingBackgroundUpdate) {
        hasPendingBackgroundUpdate = false;
        throttledUpdateRegisteredCountBadge();
        executeTabRefresh();
      }
    });

    window.addEventListener('focus', () => {
      if (hasPendingBackgroundUpdate) {
        hasPendingBackgroundUpdate = false;
        throttledUpdateRegisteredCountBadge();
        executeTabRefresh();
      }
    });

    // Subscribe to stateManager updates for real-time changes with rate-limiting & filtering
    if (window.stateManager && typeof window.stateManager.subscribe === 'function') {
      window.stateManager.subscribe((msg) => {
        if (!msg) return;

        // Throttled badge update
        throttledUpdateRegisteredCountBadge();

        if (!currentEmployee) return;

        // If tab is hidden, mark pending and do not execute expensive DOM work
        if (document.hidden) {
          hasPendingBackgroundUpdate = true;
          return;
        }

        // Event filtering: only re-render if relevant to current activeTab
        const msgType = String(msg.type || '');
        let isRelevant = false;

        if (msgType.includes('RESET') || msgType.includes('SYSTEM')) {
          isRelevant = true;
        } else if (activeTab === 'home' && (msgType.includes('WINNER') || msgType.includes('PRIZE') || msgType.includes('DRAW'))) {
          isRelevant = true;
        } else if (activeTab === 'team' && (msgType.includes('MEMBER') || msgType.includes('PLAYER') || msgType.includes('TEAM'))) {
          isRelevant = true;
        } else if (activeTab === 'game' && (msgType.includes('GAME') || msgType.includes('SCORE') || msgType.includes('ROUND'))) {
          isRelevant = true;
        } else if (activeTab === 'profile' && msgType.includes('MEMBER')) {
          isRelevant = true;
        }

        if (!isRelevant) return;

        // If user is currently typing in an input or dragging a slider, avoid interrupting
        if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) {
          hasPendingBackgroundUpdate = true;
          return;
        }

        scheduleThrottledTabRefresh();
      });
    }

    // ยกเลิกการจำค่า login ของผู้ใช้งาน (ล้างค่าเดิมและบังคับให้เข้าสู่ระบบใหม่ทุกครั้งที่เปิดหน้า)
    try {
      localStorage.removeItem('crsdg_active_user_emp_id');
    } catch (e) {}

    bindRegistrationEvents();
    bindCropperEvents();
    bindPortalNavigationEvents();
    initPwaInstallHandlers();
  }

  function updateRegisteredCountBadge() {
    if (!liveRegisteredCount || !window.stateManager) return;
    try {
      const members = window.stateManager.getMembers();
      const count = members.filter(m => Boolean(m.registered)).length;
      liveRegisteredCount.textContent = count;
    } catch (e) {
      console.warn(e);
    }
  }

  // ========================================================
  // 2. VIEW NAVIGATION (Registration -> Photo -> Home Portal)
  // ========================================================
  function showView(viewName) {
    if (registrationView) registrationView.style.display = (viewName === 'registration') ? 'block' : 'none';
    if (photoUploadView) photoUploadView.style.display = (viewName === 'photo') ? 'block' : 'none';
    if (homePortalView) homePortalView.style.display = (viewName === 'home') ? 'block' : 'none';

    // Show/Hide Fixed Top Bar and Fixed Bottom Bar
    const mobileDeviceFrame = document.querySelector('.mobile-device-frame');
    if (viewName === 'home') {
      if (appFixedTopBar) appFixedTopBar.style.display = 'flex';
      if (appFixedBottomBar) appFixedBottomBar.style.setProperty('display', 'flex', 'important');
      if (appScrollContainer) appScrollContainer.classList.add('has-fixed-bars');
      document.body.classList.add('portal-mode-white');
      if (mobileDeviceFrame) mobileDeviceFrame.classList.add('portal-mode-white');
      renderTopBar(currentEmployee);
      switchHomeTab(activeTab || 'home');
    } else {
      if (appFixedTopBar) appFixedTopBar.style.display = 'none';
      if (appFixedBottomBar) appFixedBottomBar.style.setProperty('display', 'none', 'important');
      if (appScrollContainer) appScrollContainer.classList.remove('has-fixed-bars');
      document.body.classList.remove('portal-mode-white');
      if (mobileDeviceFrame) {
        mobileDeviceFrame.classList.remove('portal-mode-white');
        mobileDeviceFrame.classList.remove('tab-home-active');
      }
    }

    // Scroll to top
    if (appScrollContainer) appScrollContainer.scrollTop = 0;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ========================================================
  // FEATURE VISIBILITY TOGGLE (EVALUATION & GAME 4v4 BUTTONS)
  // ========================================================
  function applyFeatureVisibility() {
    // 1. กล่องประเมินผล (index.html)
    const isEvalOpen = (window.stateManager && typeof window.stateManager.isEvalOpen === 'function')
      ? window.stateManager.isEvalOpen()
      : (localStorage.getItem('crsdg_eval_open') !== 'false');
    const quickPillEval = document.getElementById('quickPillEval');
    if (quickPillEval) {
      quickPillEval.style.display = isEvalOpen ? 'flex' : 'none';
    }

    // 2. ปุ่ม เกม 4 ต่อ 4 (index.html)
    const isGameBtnOpen = (window.stateManager && typeof window.stateManager.isGameButtonOpen === 'function')
      ? window.stateManager.isGameButtonOpen()
      : (localStorage.getItem('crsdg_game_btn_open') !== 'false');
    const quickPillGame = document.getElementById('quickPillGame');
    const btnNavGame = document.getElementById('btnNavGame');
    if (quickPillGame) {
      quickPillGame.style.display = isGameBtnOpen ? 'flex' : 'none';
    }
    if (btnNavGame) {
      btnNavGame.style.display = isGameBtnOpen ? 'flex' : 'none';
    }
    if (!isGameBtnOpen && activeTab === 'game') {
      switchHomeTab('home');
    }
  }
  window.applyFeatureVisibility = applyFeatureVisibility;

  // ========================================================
  // 3. HOME PORTAL TAB SWITCHING (5 Tabs: home, seating, agenda, lucky, profile)
  // ========================================================
  function switchHomeTab(tabName) {
    const validTabs = ['home', 'seating', 'agenda', 'lucky', 'profile'];
    if (!validTabs.includes(tabName)) {
      tabName = 'home';
    }
    activeTab = tabName;

    // Expose switchHomeTab globally
    window.switchHomeTab = switchHomeTab;

    // Keep velvet background active across all 5 Home Portal tabs
    const mobileDeviceFrame = document.querySelector('.mobile-device-frame');
    if (mobileDeviceFrame) {
      mobileDeviceFrame.classList.add('tab-home-active');
    }

    // Update bottom nav button active states
    document.querySelectorAll('.bottom-nav-item').forEach(btn => {
      if (btn.getAttribute('data-tab') === tabName) {
        btn.classList.add('is-active');
      } else {
        btn.classList.remove('is-active');
      }
    });

    // Update pane visibility
    const panes = {
      home: tabPaneHome,
      seating: tabPaneSeating,
      agenda: tabPaneAgenda,
      lucky: tabPaneLucky,
      profile: tabPaneProfile
    };

    Object.keys(panes).forEach(key => {
      if (panes[key]) {
        panes[key].style.display = (key === tabName) ? 'flex' : 'none';
      }
    });

    refreshActiveTabContent();

    // Scroll to top of tab
    if (appScrollContainer) appScrollContainer.scrollTop = 0;
  }

  function renderSeatingTab(emp) {
    if (!emp) return;
    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val || '-'; };
    setText('seatingTableNumber', emp.Table || emp.table || '-');
    setText('seatingEmpName', emp.emp_name || emp.EmpName || emp.name || '-');
    setText('seatingEmpBranch', emp.emp_branch || emp.EmpBranch || emp.branch || '-');
    setText('seatingEmpRh', emp.emp_rh || emp.Group || emp.department || '-');
  }

  const LUCKY_GIFT_PALETTES = [
    { light: '#f87171', body: '#dc2626', dark: '#7f1d1d', ribLight: '#fef9c3', rib: '#f59e0b', ribDark: '#b45309' },
    { light: '#60a5fa', body: '#1d4ed8', dark: '#1e3a8a', ribLight: '#fef08a', rib: '#eab308', ribDark: '#a16207' },
    { light: '#34d399', body: '#059669', dark: '#064e3b', ribLight: '#fef9c3', rib: '#f59e0b', ribDark: '#b45309' },
    { light: '#c084fc', body: '#7e22ce', dark: '#4c1d95', ribLight: '#fef08a', rib: '#fbbf24', ribDark: '#b45309' },
    { light: '#fb7185', body: '#be123c', dark: '#6b0f26', ribLight: '#ffffff', rib: '#fde68a', ribDark: '#d97706' },
    { light: '#fbbf24', body: '#b45309', dark: '#78350f', ribLight: '#fecaca', rib: '#ef4444', ribDark: '#991b1b' },
    { light: '#38bdf8', body: '#0369a1', dark: '#0c4a6e', ribLight: '#fef08a', rib: '#f59e0b', ribDark: '#b45309' }
  ];

  let giftSvgSeq = 0;
  function createGiftBoxSvg(palette, sizePx = 64) {
    const p = palette || LUCKY_GIFT_PALETTES[0];
    const uid = ++giftSvgSeq;
    return `
      <svg viewBox="0 0 100 100" width="${sizePx}" height="${sizePx}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="boxBody_${uid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${p.light}"/>
            <stop offset="45%" stop-color="${p.body}"/>
            <stop offset="100%" stop-color="${p.dark}"/>
          </linearGradient>
          <linearGradient id="boxLid_${uid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${p.light}"/>
            <stop offset="55%" stop-color="${p.body}"/>
            <stop offset="100%" stop-color="${p.dark}"/>
          </linearGradient>
          <linearGradient id="ribGrad_${uid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${p.ribLight}"/>
            <stop offset="50%" stop-color="${p.rib}"/>
            <stop offset="100%" stop-color="${p.ribDark}"/>
          </linearGradient>
          <linearGradient id="gloss_${uid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="rgba(255,255,255,0.42)"/>
            <stop offset="55%" stop-color="rgba(255,255,255,0.06)"/>
            <stop offset="100%" stop-color="rgba(255,255,255,0)"/>
          </linearGradient>
        </defs>
        <!-- Soft Ground Shadow -->
        <ellipse cx="50" cy="91" rx="34" ry="5.5" fill="rgba(0,0,0,0.34)"/>
        <!-- Ribbon Tails behind Bow -->
        <path d="M44 30 L32 42 L39 42 L47 32 Z" fill="url(#ribGrad_${uid})"/>
        <path d="M56 30 L68 42 L61 42 L53 32 Z" fill="url(#ribGrad_${uid})"/>
        <!-- Luxury Bow Loops -->
        <path d="M50 30 C35 7, 15 16, 25 28 C31 35, 43 33, 50 30 Z" fill="url(#ribGrad_${uid})" stroke="rgba(255,255,255,0.45)" stroke-width="1"/>
        <path d="M50 30 C65 7, 85 16, 75 28 C69 35, 57 33, 50 30 Z" fill="url(#ribGrad_${uid})" stroke="rgba(255,255,255,0.45)" stroke-width="1"/>
        <path d="M48 28 C39 17, 29 21, 33 27 C36 30, 44 29, 48 28 Z" fill="rgba(0,0,0,0.16)"/>
        <path d="M52 28 C61 17, 71 21, 67 27 C64 30, 56 29, 52 28 Z" fill="rgba(0,0,0,0.16)"/>
        <!-- Box Base -->
        <rect x="17" y="44" width="66" height="44" rx="7" fill="url(#boxBody_${uid})" stroke="rgba(255,255,255,0.22)" stroke-width="1.2"/>
        <!-- Under-Lid Cast Shadow -->
        <rect x="17" y="44" width="66" height="6" fill="rgba(0,0,0,0.24)"/>
        <!-- Box Lid -->
        <rect x="12" y="30" width="76" height="16" rx="5.5" fill="url(#boxLid_${uid})" stroke="rgba(255,255,255,0.38)" stroke-width="1.2"/>
        <!-- Satin Vertical & Horizontal Ribbons -->
        <rect x="43" y="30" width="14" height="58" fill="url(#ribGrad_${uid})"/>
        <rect x="43" y="30" width="3" height="58" fill="rgba(255,255,255,0.32)"/>
        <rect x="17" y="61" width="66" height="10" fill="url(#ribGrad_${uid})" opacity="0.94"/>
        <rect x="17" y="61" width="66" height="2.2" fill="rgba(255,255,255,0.36)"/>
        <!-- Center Bow Knot -->
        <rect x="43.5" y="23" width="13" height="11" rx="4.5" fill="url(#ribGrad_${uid})" stroke="rgba(255,255,255,0.5)" stroke-width="1"/>
        <!-- Glossy Highlight Overlay -->
        <path d="M19 46 L48 46 L28 86 L19 86 Z" fill="url(#gloss_${uid})"/>
        <!-- Sparkle Star on Top Right -->
        <path d="M77 20 L78.8 24.2 L83 26 L78.8 27.8 L77 32 L75.2 27.8 L71 26 L75.2 24.2 Z" fill="#fef9c3" opacity="0.92"/>
      </svg>
    `;
  }

  let selectedLuckyPalette = LUCKY_GIFT_PALETTES[0];
  let selectedLuckyBoxIndex = 0; // 0-based (0..8)
  let isOpeningLuckyBox = false;
  let cachedLuckyBoxRecord = null;
  let cachedLuckyBoxConfig = null;

  function formatThaiDateTime(isoStr) {
    if (!isoStr) return '-';
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return String(isoStr);
      const dateStr = d.toLocaleDateString('th-TH', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
      const timeStr = d.toLocaleTimeString('th-TH', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
      return `${dateStr} เวลา ${timeStr} น.`;
    } catch (_) {
      return String(isoStr);
    }
  }

  function normalizeLuckyTier(rawTier) {
    const t = String(rawTier || '').trim().toLowerCase();
    if (t === 'grand ambassador' || t.includes('grand')) return 'Grand Ambassador';
    if (t === 'ambassador' || t.includes('ambassador')) return 'Ambassador';
    if (t === 'diamond' || t.includes('diamond')) return 'Diamond';
    return '';
  }

  function checkLuckyBoxEligibility(emp) {
    const rawMember = String((emp && (emp.Member || emp.member)) || '').trim();
    const isMember = rawMember.toLowerCase() === 'member' || rawMember.toLowerCase() === 'mamber';
    const rawReward = String((emp && (emp.emp_reward || emp.EmpReward)) || '').trim();
    const tier = normalizeLuckyTier(rawReward);
    const hasValidTier = !!tier;
    return {
      eligible: isMember && hasValidTier,
      isMember,
      rawMember: rawMember || 'ไม่ใช่ Member',
      tier,
      rawReward: rawReward || 'ไม่ได้ระบุระดับ'
    };
  }

  function createSadFaceSvg(size = 130) {
    const uid = 'sf_' + Math.random().toString(36).slice(2, 7);
    return `
      <svg width="${size}" height="${size}" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block; margin:0 auto; filter:drop-shadow(0 10px 18px rgba(0,0,0,0.45));">
        <defs>
          <radialGradient id="${uid}_face" cx="38%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#fef08a"/>
            <stop offset="55%" stop-color="#facc15"/>
            <stop offset="100%" stop-color="#d97706"/>
          </radialGradient>
          <radialGradient id="${uid}_tear" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#e0f2fe"/>
            <stop offset="55%" stop-color="#38bdf8"/>
            <stop offset="100%" stop-color="#0284c7"/>
          </radialGradient>
        </defs>
        <!-- Soft Ground Shadow -->
        <ellipse cx="60" cy="110" rx="34" ry="6" fill="rgba(0,0,0,0.35)"/>
        <!-- Face Circle -->
        <circle cx="60" cy="58" r="46" fill="url(#${uid}_face)" stroke="#fde68a" stroke-width="2"/>
        <!-- Glossy Highlight -->
        <ellipse cx="44" cy="30" rx="18" ry="9" transform="rotate(-18 44 30)" fill="rgba(255,255,255,0.42)"/>
        <!-- Soft Blush -->
        <ellipse cx="34" cy="67" rx="9" ry="5.5" fill="rgba(244,63,94,0.28)"/>
        <ellipse cx="86" cy="67" rx="9" ry="5.5" fill="rgba(244,63,94,0.28)"/>
        <!-- Sad Eyebrows -->
        <path d="M33 44 Q41 42 48 37" stroke="#78350f" stroke-width="4" stroke-linecap="round" fill="none"/>
        <path d="M87 44 Q79 42 72 37" stroke="#78350f" stroke-width="4" stroke-linecap="round" fill="none"/>
        <!-- Eyes -->
        <ellipse cx="42" cy="55" rx="6" ry="7.2" fill="#451a03"/>
        <ellipse cx="78" cy="55" rx="6" ry="7.2" fill="#451a03"/>
        <circle cx="40" cy="52" r="2.2" fill="#ffffff"/>
        <circle cx="76" cy="52" r="2.2" fill="#ffffff"/>
        <!-- Glistening Tear Drop -->
        <path d="M85 62 C85 62 93 72 93 77 C93 81.4 89.4 85 85 85 C80.6 85 77 81.4 77 77 C77 72 85 62 85 62 Z" fill="url(#${uid}_tear)"/>
        <ellipse cx="83" cy="75" rx="2" ry="3.2" fill="rgba(255,255,255,0.75)"/>
        <!-- Sad Frown -->
        <path d="M44 82 Q60 68 76 82" stroke="#78350f" stroke-width="4.8" stroke-linecap="round" fill="none"/>
      </svg>
    `;
  }

  function renderLuckyAlreadyPlayedView(record) {
    const checkingView = document.getElementById('luckyCheckingView');
    const ineligibleView = document.getElementById('luckyIneligibleView');
    const playedView = document.getElementById('luckyAlreadyPlayedView');
    const introView = document.getElementById('luckyIntroView');
    const shelfView = document.getElementById('luckyShelfView');

    if (checkingView) checkingView.style.display = 'none';
    if (ineligibleView) ineligibleView.style.display = 'none';
    if (introView) introView.style.display = 'none';
    if (shelfView) shelfView.style.display = 'none';
    if (!playedView || !record) return;

    const boxBadge = document.getElementById('luckyPlayedBoxBadge');
    const tierBadge = document.getElementById('luckyPlayedTierBadge');
    const titleEl = document.getElementById('luckyPlayedTitle');
    const imgEl = document.getElementById('luckyPlayedImg');
    const emojiEl = document.getElementById('luckyPlayedEmoji');
    const prizeTitleEl = document.getElementById('luckyPlayedPrizeTitle');
    const subEl = document.getElementById('luckyPlayedSub');
    const timeLabelEl = document.getElementById('luckyPlayedTimeLabel');
    const timeValEl = document.getElementById('luckyPlayedTimeVal');
    const claimRow = document.getElementById('luckyPlayedClaimRow');
    const claimStatusEl = document.getElementById('luckyPlayedClaimStatus');
    const claimedAtRow = document.getElementById('luckyPlayedClaimedAtRow');
    const claimedAtValEl = document.getElementById('luckyPlayedClaimedAtVal');
    const btnClaim = document.getElementById('btnLuckyPlayedClaim');
    const claimHintEl = document.getElementById('luckyPlayedClaimHint');

    const boxNum = record.boxIndex || 1;
    const tierText = record.emp_reward || record.empReward || (currentEmployee && (currentEmployee.emp_reward || currentEmployee.EmpReward)) || 'Member';
    const isWon = record.result === 'won';
    const isClaimed = !!record.claimed;

    if (boxBadge) boxBadge.textContent = `🎁 กล่องของขวัญใบที่ ${boxNum}`;
    if (tierBadge) tierBadge.textContent = `ระดับ ${tierText}`;
    if (timeValEl) timeValEl.textContent = formatThaiDateTime(record.openedAt);

    if (isWon) {
      if (titleEl) titleEl.textContent = '🎉 ยินดีด้วย! คุณได้รับรางวัล';
      if (imgEl) {
        imgEl.src = record.prizePhoto || record.prizeImage || 'images/Starbucks-300.png';
        imgEl.style.display = 'block';
      }
      if (emojiEl) emojiEl.style.display = 'none';
      if (prizeTitleEl) prizeTitleEl.textContent = record.prizeTitle || record.prizeName || 'บัตรกำนัล Starbucks 300 บาท';
      if (subEl) subEl.textContent = `ระดับ ${tierText} • ONE Retail Club 2026`;
      if (timeLabelEl) timeLabelEl.textContent = 'วันและเวลาที่ได้รางวัล';

      if (claimRow) claimRow.style.display = 'flex';
      if (claimStatusEl) {
        claimStatusEl.textContent = isClaimed ? '✅ รับรางวัลแล้ว' : '⏳ ยังไม่ได้รับรางวัล';
        claimStatusEl.className = 'lucky-claim-status-pill ' + (isClaimed ? 'is-claimed' : 'is-pending');
      }
      if (claimedAtRow) claimedAtRow.style.display = (isClaimed && record.claimedAt) ? 'flex' : 'none';
      if (claimedAtValEl && record.claimedAt) claimedAtValEl.textContent = formatThaiDateTime(record.claimedAt);

      if (claimHintEl) {
        claimHintEl.style.display = isClaimed ? 'none' : 'block';
      }
      if (btnClaim) {
        btnClaim.style.display = '';
        btnClaim.disabled = isClaimed;
        btnClaim.classList.toggle('is-claimed', isClaimed);
        btnClaim.textContent = isClaimed ? '✓ ยืนยันการรับรางวัลแล้ว' : '✅ ยืนยันการรับรางวัล';
      }
    } else {
      if (titleEl) titleEl.textContent = '✨ คุณได้เปิดกล่องของขวัญไปแล้ว';
      if (imgEl) imgEl.style.display = 'none';
      if (emojiEl) {
        emojiEl.innerHTML = createSadFaceSvg(130);
        emojiEl.style.display = 'block';
      }
      if (prizeTitleEl) prizeTitleEl.textContent = 'เสียใจด้วย คุณยังไม่ได้รางวัล';
      if (subEl) subEl.textContent = 'ยังมีสิทธิ์ลุ้นรางวัลใหญ่บนเวที ONE Retail Club 2026';
      if (timeLabelEl) timeLabelEl.textContent = 'วันและเวลาที่เปิดกล่อง';
      if (claimRow) claimRow.style.display = 'none';
      if (claimedAtRow) claimedAtRow.style.display = 'none';
      if (claimHintEl) claimHintEl.style.display = 'none';
      if (btnClaim) btnClaim.style.display = 'none';
    }

    playedView.style.display = 'flex';
  }

  function renderLuckyResultInModal(record, isNewReveal) {
    const previewEl = document.getElementById('luckyGiftBoxPreview');
    const resultBoxEl = document.getElementById('luckyGiftResultBox');
    const resultImgEl = document.getElementById('luckyResultImg');
    const resultEmojiEl = document.getElementById('luckyResultEmoji');
    const resultTitleEl = document.getElementById('luckyResultTitle');
    const resultSubEl = document.getElementById('luckyResultSub');
    const resultTimeEl = document.getElementById('luckyResultTime');
    const actionsBeforeEl = document.getElementById('luckyGiftActionsBefore');
    const actionsAfterEl = document.getElementById('luckyGiftActionsAfter');
    const titleEl = document.getElementById('luckyGiftModalTitle');
    const topHeadingEl = document.getElementById('luckyGiftResultHeading');
    const badgeEl = document.getElementById('luckyGiftModalBadge');
    const btnClaim = document.getElementById('btnLuckyClaimPrize');
    const claimHintEl = document.getElementById('luckyClaimHint');

    if (previewEl) {
      previewEl.classList.remove('is-shaking');
      previewEl.style.display = 'none';
    }
    if (actionsBeforeEl) actionsBeforeEl.style.display = 'none';
    if (actionsAfterEl) actionsAfterEl.style.display = 'flex';
    if (resultBoxEl) resultBoxEl.style.display = 'flex';
    if (titleEl) titleEl.style.display = 'none';

    const boxNum = (record && record.boxIndex) ? record.boxIndex : (selectedLuckyBoxIndex + 1);
    if (badgeEl) badgeEl.textContent = `🎁 กล่องของขวัญใบที่ ${boxNum}`;

    const isWon = !!(record && record.result === 'won');
    const tierText = (record && (record.emp_reward || record.empReward)) || (currentEmployee && (currentEmployee.emp_reward || currentEmployee.EmpReward)) || 'Member';
    const timeFormatted = formatThaiDateTime(record && record.openedAt);

    if (isWon) {
      if (topHeadingEl) {
        topHeadingEl.textContent = '🎉 ยินดีด้วย! คุณได้รับรางวัล';
        topHeadingEl.style.display = 'block';
      }
      if (resultImgEl) {
        resultImgEl.src = (record && (record.prizePhoto || record.prizeImage)) || 'images/Starbucks-300.png';
        resultImgEl.style.display = 'block';
      }
      if (resultEmojiEl) resultEmojiEl.style.display = 'none';
      if (resultTitleEl) resultTitleEl.textContent = (record && (record.prizeTitle || record.prizeName)) || 'บัตรกำนัล Starbucks 300 บาท';
      if (resultSubEl) resultSubEl.textContent = `ระดับ ${tierText} • ONE Retail Club 2026`;
      if (resultTimeEl) {
        resultTimeEl.textContent = `🕒 ได้รับรางวัลเมื่อ: ${timeFormatted}`;
        resultTimeEl.style.display = 'block';
      }

      const isClaimed = !!(record && record.claimed);
      if (claimHintEl) {
        claimHintEl.style.display = isClaimed ? 'none' : 'block';
      }
      if (btnClaim) {
        btnClaim.style.display = '';
        btnClaim.disabled = isClaimed;
        btnClaim.classList.toggle('is-claimed', isClaimed);
        btnClaim.textContent = isClaimed ? '✓ ยืนยันการรับรางวัลแล้ว' : '✅ ยืนยันการรับรางวัล';
      }

      if (isNewReveal && typeof confetti === 'function') {
        const fwColors = ['#fde047', '#fb7185', '#38bdf8', '#c084fc', '#34d399', '#f97316', '#ffffff'];
        const bursts = [
          { x: 0.50, y: 0.42, count: 80, spread: 100, delay: 0 },
          { x: 0.25, y: 0.35, count: 60, spread: 85, delay: 280 },
          { x: 0.75, y: 0.35, count: 60, spread: 85, delay: 560 },
          { x: 0.50, y: 0.28, count: 75, spread: 110, delay: 900 }
        ];
        bursts.forEach(b => {
          setTimeout(() => {
            confetti({
              particleCount: b.count,
              spread: b.spread,
              startVelocity: 40,
              origin: { x: b.x, y: b.y },
              colors: fwColors,
              zIndex: 100001
            });
            if (window.sound && !window.sound.isMuted && typeof window.sound.playFireworkBoom === 'function') {
              try { window.sound.playFireworkBoom(0.9); } catch (_) {}
            }
          }, b.delay);
        });
      }
    } else {
      if (topHeadingEl) {
        topHeadingEl.textContent = '✨ ขอบคุณที่ร่วมสนุก!';
        topHeadingEl.style.display = 'block';
      }
      if (resultImgEl) resultImgEl.style.display = 'none';
      if (resultEmojiEl) {
        resultEmojiEl.innerHTML = createSadFaceSvg(130);
        resultEmojiEl.style.display = 'block';
      }
      if (resultTitleEl) resultTitleEl.textContent = 'เสียใจด้วย คุณยังไม่ได้รางวัล';
      if (resultSubEl) resultSubEl.textContent = 'ยังมีสิทธิ์ลุ้นรางวัลใหญ่บนเวที ONE Retail Club 2026';
      if (resultTimeEl) {
        resultTimeEl.textContent = `🕒 เปิดกล่องเมื่อ: ${timeFormatted}`;
        resultTimeEl.style.display = 'block';
      }
      if (claimHintEl) claimHintEl.style.display = 'none';
      if (btnClaim) btnClaim.style.display = 'none';
    }
  }

  function openLuckyGiftModal(palette, boxIndex) {
    const modal = document.getElementById('luckyGiftModal');
    const previewEl = document.getElementById('luckyGiftBoxPreview');
    const resultBoxEl = document.getElementById('luckyGiftResultBox');
    const actionsBeforeEl = document.getElementById('luckyGiftActionsBefore');
    const actionsAfterEl = document.getElementById('luckyGiftActionsAfter');
    const titleEl = document.getElementById('luckyGiftModalTitle');
    const topHeadingEl = document.getElementById('luckyGiftResultHeading');
    const badgeEl = document.getElementById('luckyGiftModalBadge');
    const btnOpen = document.getElementById('btnLuckyOpenBox');
    const btnRepick = document.getElementById('btnLuckyPickAnother');
    if (!modal) return;

    selectedLuckyPalette = palette || LUCKY_GIFT_PALETTES[0];
    selectedLuckyBoxIndex = (typeof boxIndex === 'number' ? boxIndex : 0);
    isOpeningLuckyBox = false;

    // If user already opened a box in oneretail_box, show their saved result directly (1 person = 1 draw)
    if (cachedLuckyBoxRecord) {
      renderLuckyResultInModal(cachedLuckyBoxRecord, false);
      modal.style.display = 'flex';
      modal.classList.add('is-open');
      return;
    }

    if (badgeEl) badgeEl.textContent = `🎁 กล่องของขวัญใบที่ ${selectedLuckyBoxIndex + 1}`;
    if (topHeadingEl) topHeadingEl.style.display = 'none';
    if (titleEl) {
      titleEl.textContent = 'พร้อมเปิดกล่องของขวัญแล้วหรือยัง?';
      titleEl.style.display = 'block';
    }
    if (previewEl) {
      previewEl.innerHTML = `${createGiftBoxSvg(selectedLuckyPalette, 148)}<span class="tree-gift-num-badge lucky-modal-box-num-badge">${selectedLuckyBoxIndex + 1}</span>`;
      previewEl.classList.remove('is-shaking');
      previewEl.style.display = 'flex';
    }
    if (resultBoxEl) resultBoxEl.style.display = 'none';
    if (actionsBeforeEl) actionsBeforeEl.style.display = 'flex';
    if (actionsAfterEl) actionsAfterEl.style.display = 'none';
    if (btnOpen) { btnOpen.disabled = false; btnOpen.textContent = '🎁 คลิกเปิดกล่อง'; }
    if (btnRepick) { btnRepick.disabled = false; btnRepick.style.display = ''; }

    modal.style.display = 'flex';
    modal.classList.add('is-open');
  }

  function closeLuckyGiftModal() {
    const modal = document.getElementById('luckyGiftModal');
    if (modal) {
      modal.classList.remove('is-open');
      modal.style.display = 'none';
    }
    isOpeningLuckyBox = false;
    // Once opened, immediately display the saved result card on the Lucky tab
    if (cachedLuckyBoxRecord) {
      renderLuckyAlreadyPlayedView(cachedLuckyBoxRecord);
    }
  }

  async function handleOpenLuckyBox() {
    if (isOpeningLuckyBox) return;
    isOpeningLuckyBox = true;

    const previewEl = document.getElementById('luckyGiftBoxPreview');
    const resultBoxEl = document.getElementById('luckyGiftResultBox');
    const resultImgEl = document.getElementById('luckyResultImg');
    const resultEmojiEl = document.getElementById('luckyResultEmoji');
    const resultTitleEl = document.getElementById('luckyResultTitle');
    const resultSubEl = document.getElementById('luckyResultSub');
    const actionsBeforeEl = document.getElementById('luckyGiftActionsBefore');
    const actionsAfterEl = document.getElementById('luckyGiftActionsAfter');
    const titleEl = document.getElementById('luckyGiftModalTitle');
    const btnOpen = document.getElementById('btnLuckyOpenBox');
    const btnRepick = document.getElementById('btnLuckyPickAnother');

    if (btnOpen) { btnOpen.disabled = true; btnOpen.textContent = '⏳ กำลังเขย่ากล่อง...'; }
    if (btnRepick) { btnRepick.disabled = true; btnRepick.style.display = 'none'; }
    if (titleEl) titleEl.textContent = 'กำลังเขย่ากล่องลุ้นของขวัญ...';
    if (previewEl) previewEl.classList.add('is-shaking');

    // Play rhythmic box-shaking rattle sound during the 1.6s shake
    if (window.sound && typeof window.sound.init === 'function') {
      try { window.sound.init(); } catch (_) {}
    }
    let shakeStep = 0;
    const shakeSoundTimer = setInterval(() => {
      shakeStep++;
      if (window.sound && !window.sound.isMuted) {
        try {
          if (typeof window.sound.playWheelClick === 'function') {
            window.sound.playWheelClick(shakeStep % 2 === 0 ? 1.15 : 0.85);
          } else if (typeof window.sound.playTick === 'function') {
            window.sound.playTick(shakeStep % 2 === 0 ? 1.2 : 0.85);
          }
        } catch (_) {}
      }
    }, 135);

    // Run Firestore Atomic Transaction on oneretail_box in parallel with 1.6s box shake
    const emp = currentEmployee || {};
    const empTier = String(emp.emp_reward || emp.EmpReward || '').trim();
    let estimatedRemainingInTier = 0;
    try {
      const allParts = (window.stateManager && typeof window.stateManager.getParticipants === 'function')
        ? window.stateManager.getParticipants() : [];
      if (allParts.length > 0 && empTier) {
        const tierCount = allParts.filter(p => String(p.emp_reward || p.EmpReward || '').trim().toLowerCase() === empTier.toLowerCase()).length;
        if (tierCount > 0) estimatedRemainingInTier = tierCount;
      }
    } catch (_) {}

    const txPromise = (window.FirebaseSync && typeof window.FirebaseSync.openLuckyBoxTransaction === 'function')
      ? window.FirebaseSync.openLuckyBoxTransaction(emp, selectedLuckyBoxIndex, estimatedRemainingInTier)
      : Promise.resolve({
          success: true,
          record: {
            empId: String(emp.employee_id || emp.EmployeeID || emp.id || ''),
            emp_reward: empTier || 'Member',
            boxIndex: selectedLuckyBoxIndex + 1,
            result: 'won',
            prizeTitle: 'บัตรกำนัล Starbucks 300 บาท',
            prizePhoto: 'images/Starbucks-300.png',
            openedAt: new Date().toISOString(),
            claimed: false,
            claimedAt: null,
            alreadyOpened: false
          }
        });

    const [txRes] = await Promise.all([
      txPromise,
      new Promise(r => setTimeout(r, 1600))
    ]);
    clearInterval(shakeSoundTimer);

    const isSuccess = !!(txRes && (txRes.success || txRes.ok) && txRes.record);
    if (!isSuccess) {
      if (previewEl) previewEl.classList.remove('is-shaking');
      if (actionsBeforeEl) actionsBeforeEl.style.display = 'none';
      if (actionsAfterEl) actionsAfterEl.style.display = 'flex';
      if (resultBoxEl) resultBoxEl.style.display = 'flex';
      if (resultImgEl) resultImgEl.style.display = 'none';
      if (resultEmojiEl) { resultEmojiEl.textContent = '🔒'; resultEmojiEl.style.display = 'block'; }
      if (titleEl) titleEl.textContent = 'ไม่สามารถเปิดกล่องได้ในขณะนี้';
      if (resultTitleEl) resultTitleEl.textContent = (txRes && txRes.error) ? txRes.error : 'เกิดข้อผิดพลาดในการเชื่อมต่อ';
      if (resultSubEl) resultSubEl.textContent = 'กรุณาลองใหม่อีกครั้งหรือติดต่อเจ้าหน้าที่';
      const resultTimeErr = document.getElementById('luckyResultTime');
      if (resultTimeErr) resultTimeErr.style.display = 'none';
      const btnClaimErr = document.getElementById('btnLuckyClaimPrize');
      if (btnClaimErr) btnClaimErr.style.display = 'none';
      isOpeningLuckyBox = false;
      return;
    }

    const boxRecord = txRes.record;
    cachedLuckyBoxRecord = boxRecord;

    if (window.sound && !window.sound.isMuted) {
      try {
        if (boxRecord && boxRecord.result === 'won' && typeof window.sound.playWin === 'function') window.sound.playWin();
        else if (typeof window.sound.playSparkle === 'function') window.sound.playSparkle();
      } catch (_) {}
    }

    renderLuckyResultInModal(boxRecord, !boxRecord.alreadyOpened);
    isOpeningLuckyBox = false;
  }

  async function renderLuckyTab(emp) {
    const checkingView = document.getElementById('luckyCheckingView');
    const ineligibleView = document.getElementById('luckyIneligibleView');
    const playedView = document.getElementById('luckyAlreadyPlayedView');
    const introView = document.getElementById('luckyIntroView');
    const shelfView = document.getElementById('luckyShelfView');
    const introVisual = document.getElementById('luckyIntroBoxVisual');
    const introTierPill = document.getElementById('luckyIntroTierPill');
    const btnEnterShelf = document.getElementById('btnEnterLuckyShelf');
    const zone = document.getElementById('luckyGiftsZone');

    // Bind shelf & modal buttons once
    if (introVisual) {
      introVisual.innerHTML = createGiftBoxSvg(LUCKY_GIFT_PALETTES[0], 190);
    }
    if (btnEnterShelf && !btnEnterShelf.dataset.bound) {
      btnEnterShelf.dataset.bound = '1';
      btnEnterShelf.addEventListener('click', () => {
        if (btnEnterShelf.disabled) return;
        if (window.sound && typeof window.sound.playClick === 'function') {
          try { window.sound.playClick(); } catch (_) {}
        }
        if (cachedLuckyBoxRecord) {
          renderLuckyAlreadyPlayedView(cachedLuckyBoxRecord);
          return;
        }
        if (introView) introView.style.display = 'none';
        if (shelfView) shelfView.style.display = 'flex';
      });
    }

    // Bind inline "ยืนยันการรับรางวัล" button on AlreadyPlayedView
    const btnPlayedClaim = document.getElementById('btnLuckyPlayedClaim');
    const claimModalEl = document.getElementById('luckyClaimConfirmModal');
    if (btnPlayedClaim && !btnPlayedClaim.dataset.bound) {
      btnPlayedClaim.dataset.bound = '1';
      btnPlayedClaim.addEventListener('click', () => {
        if (btnPlayedClaim.disabled) return;
        if (claimModalEl) claimModalEl.style.display = 'flex';
      });
    }

    // Show Checking state while verifying Member + emp_reward + oneretail_box record
    if (checkingView) checkingView.style.display = 'flex';
    if (ineligibleView) ineligibleView.style.display = 'none';
    if (playedView) playedView.style.display = 'none';
    if (introView) introView.style.display = 'none';
    if (shelfView) shelfView.style.display = 'none';

    let targetEmp = emp || currentEmployee || {};
    const empIdForBox = String(targetEmp.employee_id || targetEmp.EmployeeID || targetEmp.id || '').trim();

    // Refresh member doc + box config + single box record in parallel (max 3 single-doc reads)
    if (window.FirebaseSync && empIdForBox) {
      try {
        const [freshEmp, cfg, rec] = await Promise.all([
          typeof window.FirebaseSync.fetchSingleMemberFromCloud === 'function'
            ? window.FirebaseSync.fetchSingleMemberFromCloud(empIdForBox) : Promise.resolve(null),
          typeof window.FirebaseSync.fetchBoxConfigFromCloud === 'function'
            ? window.FirebaseSync.fetchBoxConfigFromCloud() : Promise.resolve(null),
          typeof window.FirebaseSync.fetchSingleBoxRecord === 'function'
            ? window.FirebaseSync.fetchSingleBoxRecord(empIdForBox) : Promise.resolve(null)
        ]);
        if (freshEmp) {
          targetEmp = { ...targetEmp, ...freshEmp };
          currentEmployee = targetEmp;
        }
        cachedLuckyBoxConfig = cfg;
        cachedLuckyBoxRecord = rec;
      } catch (_) {}
    }

    if (checkingView) checkingView.style.display = 'none';

    // 1. If already played (record exists in oneretail_box), show saved result immediately!
    if (cachedLuckyBoxRecord) {
      renderLuckyAlreadyPlayedView(cachedLuckyBoxRecord);
    } else {
      // 2. Check Eligibility: must be Member AND have valid emp_reward
      const elig = checkLuckyBoxEligibility(targetEmp);
      if (!elig.eligible) {
        if (ineligibleView) ineligibleView.style.display = 'flex';
        const memValEl = document.getElementById('luckyEligMemberVal');
        const rewValEl = document.getElementById('luckyEligRewardVal');
        const reasonEl = document.getElementById('luckyIneligibleReason');
        if (memValEl) {
          memValEl.textContent = elig.isMember ? '✅ Member (มีสิทธิ์)' : `❌ ${elig.rawMember}`;
          memValEl.className = elig.isMember ? 'lucky-elig-ok' : 'lucky-elig-no';
        }
        if (rewValEl) {
          rewValEl.textContent = elig.tier ? `✅ ${elig.tier}` : `❌ ${elig.rawReward}`;
          rewValEl.className = elig.tier ? 'lucky-elig-ok' : 'lucky-elig-no';
        }
        if (reasonEl) {
          reasonEl.textContent = !elig.isMember
            ? 'ขออภัย สิทธิ์การเปิดกล่องสุ่มสงวนเฉพาะผู้ลงทะเบียนที่เป็น Member เท่านั้น'
            : 'ขออภัย ไม่พบระดับสิทธิ์ emp_reward (Grand Ambassador / Ambassador / Diamond) ในระบบ';
        }
      } else {
        // 3. Eligible & not yet opened -> show Intro Gate
        if (introView) introView.style.display = 'flex';
        if (introTierPill) {
          introTierPill.textContent = `✅ สิทธิ์ Member • ระดับ ${elig.tier}`;
          introTierPill.style.display = 'inline-flex';
        }
        if (btnEnterShelf) {
          const isClosed = !!(cachedLuckyBoxConfig && cachedLuckyBoxConfig.isOpen === false);
          if (introVisual) introVisual.classList.toggle('is-closed', isClosed);
          btnEnterShelf.classList.toggle('is-closed', isClosed);
          if (isClosed) {
            btnEnterShelf.disabled = true;
            btnEnterShelf.textContent = '🔒 ระบบได้ปิดการสุ่มรางวัล';
          } else {
            btnEnterShelf.disabled = false;
            btnEnterShelf.textContent = '🎁 เลือกกล่องของขวัญ';
          }
        }
      }
    }

    if (!zone) return;

    // Place 9 equal-sized larger luxury gift boxes (80px each) aligned level across all 3 shelves
    const GIFT_BOX_SIZE = 80;
    const shelfSlots = [
      // ชั้นบน (แถวที่ 3)
      { left: 30, bottom: 80.8, size: GIFT_BOX_SIZE, lowerRow: false },
      { left: 50, bottom: 80.8, size: GIFT_BOX_SIZE, lowerRow: false },
      { left: 70, bottom: 80.8, size: GIFT_BOX_SIZE, lowerRow: false },
      // ชั้นกลาง (แถวที่ 2 - ระดับเท่ากันทุกใบ)
      { left: 29, bottom: 45.2, size: GIFT_BOX_SIZE, lowerRow: true },
      { left: 50, bottom: 45.2, size: GIFT_BOX_SIZE, lowerRow: true },
      { left: 71, bottom: 45.2, size: GIFT_BOX_SIZE, lowerRow: true },
      // ชั้นล่าง (แถวที่ 1 - ระดับเท่ากันทุกใบ)
      { left: 28, bottom: 9.5, size: GIFT_BOX_SIZE, lowerRow: true },
      { left: 50, bottom: 9.5, size: GIFT_BOX_SIZE, lowerRow: true },
      { left: 72, bottom: 9.5, size: GIFT_BOX_SIZE, lowerRow: true }
    ];

    const extendedPalettes = [
      ...LUCKY_GIFT_PALETTES,
      LUCKY_GIFT_PALETTES[0],
      LUCKY_GIFT_PALETTES[3]
    ].sort(() => Math.random() - 0.5);

    zone.innerHTML = shelfSlots.map((slot, idx) => {
      const pal = extendedPalettes[idx % extendedPalettes.length];
      const delay = (idx * 0.25).toFixed(2);

      return `
        <button type="button" class="tree-gift-btn ${slot.lowerRow ? 'shelf-row-lower' : ''}" data-gift-box-idx="${idx}"
          style="left:${slot.left}%; bottom:${slot.bottom}%; animation-delay:${delay}s;"
          title="คลิกเพื่อเลือกกล่องของขวัญใบที่ ${idx + 1}">
          ${createGiftBoxSvg(pal, slot.size)}
          <span class="tree-gift-num-badge">${idx + 1}</span>
        </button>
      `;
    }).join('');

    zone.querySelectorAll('.tree-gift-btn').forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        if (window.sound && typeof window.sound.playClick === 'function') {
          try { window.sound.playClick(); } catch (_) {}
        }
        openLuckyGiftModal(extendedPalettes[idx % extendedPalettes.length], idx);
      });
    });

    // Bind modal action buttons once
    const btnRepick = document.getElementById('btnLuckyPickAnother');
    const btnOpen = document.getElementById('btnLuckyOpenBox');
    const btnCloseAfter = document.getElementById('btnLuckyCloseAfter');
    if (btnRepick && !btnRepick.dataset.bound) {
      btnRepick.dataset.bound = '1';
      btnRepick.addEventListener('click', () => {
        if (window.sound && typeof window.sound.playClick === 'function') {
          try { window.sound.playClick(); } catch (_) {}
        }
        closeLuckyGiftModal();
      });
    }
    if (btnOpen && !btnOpen.dataset.bound) {
      btnOpen.dataset.bound = '1';
      btnOpen.addEventListener('click', handleOpenLuckyBox);
    }
    if (btnCloseAfter && !btnCloseAfter.dataset.bound) {
      btnCloseAfter.dataset.bound = '1';
      btnCloseAfter.addEventListener('click', closeLuckyGiftModal);
    }

    // Bind Claim Prize Button & Confirmation Lightbox
    const btnClaim = document.getElementById('btnLuckyClaimPrize');
    const claimModal = document.getElementById('luckyClaimConfirmModal');
    const btnClaimCancel = document.getElementById('btnClaimCancel');
    const btnClaimConfirm = document.getElementById('btnClaimConfirm');

    if (btnClaim && !btnClaim.dataset.bound) {
      btnClaim.dataset.bound = '1';
      btnClaim.addEventListener('click', () => {
        if (btnClaim.disabled) return;
        if (claimModal) claimModal.style.display = 'flex';
      });
    }
    if (btnClaimCancel && !btnClaimCancel.dataset.bound) {
      btnClaimCancel.dataset.bound = '1';
      btnClaimCancel.addEventListener('click', () => {
        if (claimModal) claimModal.style.display = 'none';
      });
    }
    if (btnClaimConfirm && !btnClaimConfirm.dataset.bound) {
      btnClaimConfirm.dataset.bound = '1';
      btnClaimConfirm.addEventListener('click', async () => {
        if (claimModal) claimModal.style.display = 'none';
        const nowIso = new Date().toISOString();
        if (btnClaim) {
          btnClaim.disabled = true;
          btnClaim.classList.add('is-claimed');
          btnClaim.textContent = '✓ ยืนยันการรับรางวัลแล้ว';
        }
        const modalClaimHint = document.getElementById('luckyClaimHint');
        if (modalClaimHint) modalClaimHint.style.display = 'none';
        const empId = String((currentEmployee && (currentEmployee.employee_id || currentEmployee.EmployeeID || currentEmployee.id)) || '').trim();
        if (empId) {
          localStorage.setItem('oneretail_lucky_claimed_' + empId, 'true');
          if (cachedLuckyBoxRecord) {
            cachedLuckyBoxRecord.claimed = true;
            cachedLuckyBoxRecord.claimedAt = nowIso;
          }
          if (window.FirebaseSync && typeof window.FirebaseSync.claimLuckyBoxPrize === 'function') {
            try { await window.FirebaseSync.claimLuckyBoxPrize(empId); } catch (_) {}
          }
          // Sync inline AlreadyPlayedView if visible
          const playedViewEl = document.getElementById('luckyAlreadyPlayedView');
          if (playedViewEl && playedViewEl.style.display !== 'none' && cachedLuckyBoxRecord) {
            renderLuckyAlreadyPlayedView(cachedLuckyBoxRecord);
          }
        }
      });
    }
  }

  function renderNewProfileTab(emp) {
    if (!emp) return;
    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val || '-'; };
    setText('profileFullName', emp.emp_name || emp.EmpName || emp.name || '-');
    setText('profileEmpId', emp.employee_id || emp.EmployeeID || emp.id || '-');
    setText('profileEmpPosition', emp.emp_position || emp.EmpPosition || emp.position || '-');
    setText('profileEmpBranch', emp.emp_branch || emp.EmpBranch || emp.branch || '-');
    setText('profileEmpZone', emp.emp_zone || emp.EmpZone || emp.zone || '-');
    setText('profileEmpRh', emp.emp_rh || emp.Group || emp.department || '-');
    setText('profileEmpReward', emp.emp_reward || emp.EmpReward || '-');
    setText('profileEmpTable', emp.Table || emp.table || '-');
  }

  function refreshActiveTabContent() {
    if (!currentEmployee) return;

    renderHomeTab(currentEmployee);
    if (activeTab === 'seating') {
      renderSeatingTab(currentEmployee);
    } else if (activeTab === 'lucky') {
      renderLuckyTab(currentEmployee);
    } else if (activeTab === 'profile') {
      renderNewProfileTab(currentEmployee);
      if (typeof renderProfileTab === 'function') renderProfileTab(currentEmployee);
    }
  }

  // ========================================================
  // 4. TOP BAR RENDERING & LOGOUT
  // ========================================================
  function renderTopBar(employee) {
    if (!employee) return;
    const photo = employee.photo || employee.photoPath;
    const name = employee.EmpName || employee.name || 'พนักงาน';

    if (photo && photo.length > 5) {
      if (topbarAvatarImg) {
        topbarAvatarImg.src = photo;
        topbarAvatarImg.style.display = 'block';
      }
      if (topbarAvatarLetter) topbarAvatarLetter.style.display = 'none';
    } else {
      if (topbarAvatarImg) topbarAvatarImg.style.display = 'none';
      if (topbarAvatarLetter) {
        topbarAvatarLetter.textContent = name.charAt(0) || 'พ';
        topbarAvatarLetter.style.display = 'block';
      }
    }
  }

  function handleLogout() {
    showUserConfirm(
      'คุณต้องการออกจากระบบ (Logout) ใช่หรือไม่?',
      'ยืนยันการออกจากระบบ',
      '🚪',
      () => {
        localStorage.removeItem('crsdg_active_user_emp_id');
        currentEmployee = null;
        cachedLuckyBoxRecord = null;
        cachedLuckyBoxConfig = null;
        activeTab = 'home';
        if (empIdInput) empIdInput.value = '';
        hideFeedback();
        document.body.classList.remove('portal-mode-white');
        const mobileDeviceFrame = document.querySelector('.mobile-device-frame');
        if (mobileDeviceFrame) {
          mobileDeviceFrame.classList.remove('portal-mode-white');
          mobileDeviceFrame.classList.remove('tab-home-active');
        }
        showView('registration');
      },
      null,
      'ออกจากระบบ',
      'ยกเลิก',
      true
    );
  }

  // ========================================================
  // 5. TAB 1: หน้าหลัก (HOME & REAL-TIME LUCKY DRAW)
  // ========================================================
  function resolveRewardImagePath(rawReward) {
    const clean = String(rawReward || '').trim();
    if (!clean) return '';
    const norm = clean.toLowerCase().replace(/\s+/g, ' ');
    if (norm === 'grand ambassador') return 'images/Grand Ambassador.png';
    if (norm === 'ambassador') return 'images/Ambassador.png';
    if (norm === 'diamond') return 'images/Diamond.png';
    if (norm === 'rising star') return 'images/Rising Star.png';
    return `images/${clean}.png`;
  }

  function renderHomeTab(employee) {
    if (!employee) return;
    const empName = employee.emp_name || employee.EmpName || employee.name || 'พนักงาน';
    const empId = String(employee.employee_id || employee.EmployeeID || employee.id || '-').trim();
    const empPos = String(employee.emp_position || employee.EmpPosition || employee.position || '').trim();
    const empBranch = String(employee.emp_branch || employee.EmpBranch || employee.branch || '').trim();
    const empZone = String(employee.emp_zone || employee.EmpZone || employee.zone || '').trim();
    const empRh = String(employee.emp_rh || employee.Group || employee.department || '').trim();
    const empReward = String(employee.emp_reward || employee.EmpReward || '').trim();
    const tableNo = String(employee.Table || employee.table || '-').trim() || '-';
    const isGuest = String(employee.Member || employee.member || '').trim().toLowerCase() === 'guest';

    const awardHeroCard = document.getElementById('homeAwardHeroCard');
    const guestWelcomeCard = document.getElementById('homeGuestWelcomeCard');
    const guestNameEl = document.getElementById('homeGuestEmpName');
    if (isGuest) {
      if (awardHeroCard) awardHeroCard.style.display = 'none';
      if (guestWelcomeCard) guestWelcomeCard.style.display = 'flex';
      if (guestNameEl) guestNameEl.textContent = empName;
    } else {
      if (awardHeroCard) awardHeroCard.style.display = 'flex';
      if (guestWelcomeCard) guestWelcomeCard.style.display = 'none';
    }

    if (homeWelcomeName) homeWelcomeName.textContent = empName;

    // Position & Affiliation (สังกัด)
    const posEl = document.getElementById('homeAwardEmpPosition');
    const orgEl = document.getElementById('homeAwardEmpOrg');
    if (posEl) {
      posEl.textContent = empPos && empPos !== '-' ? empPos : 'ผู้เข้าร่วมงาน ONE Retail Club 2026';
    }
    if (orgEl) {
      const orgParts = [empBranch, empZone, empRh].filter(v => v && v !== '-');
      orgEl.textContent = orgParts.length > 0 ? orgParts.join(' • ') : 'ONE Retail Club';
    }

    // Dynamic Award Image matched by emp_reward
    const rewardImgEl = document.getElementById('homeRewardImg');
    const rewardFallbackEl = document.getElementById('homeRewardFallback');
    const rewardBadgeEl = document.getElementById('homeRewardTierBadge');
    const imgSrc = resolveRewardImagePath(empReward);

    if (rewardBadgeEl) {
      rewardBadgeEl.textContent = empReward || 'ONE Retail Club 2026';
      rewardBadgeEl.classList.remove('tier-diamond', 'tier-ambassador');
      const normTier = empReward.toLowerCase();
      if (normTier === 'diamond') rewardBadgeEl.classList.add('tier-diamond');
      else if (normTier === 'ambassador') rewardBadgeEl.classList.add('tier-ambassador');
    }

    if (rewardImgEl && rewardFallbackEl) {
      if (imgSrc) {
        rewardImgEl.onerror = () => {
          rewardImgEl.style.display = 'none';
          rewardFallbackEl.style.display = 'block';
        };
        rewardImgEl.onload = () => {
          rewardImgEl.style.display = 'block';
          rewardFallbackEl.style.display = 'none';
        };
        rewardImgEl.src = imgSrc;
        rewardImgEl.alt = empReward || 'Award 2026';
        rewardImgEl.style.display = 'block';
        rewardFallbackEl.style.display = 'none';
      } else {
        rewardImgEl.style.display = 'none';
        rewardFallbackEl.style.display = 'block';
      }
    }

    // 3 Quick Access Cards
    const quickTableEl = document.getElementById('homeQuickTableNo');
    const quickEmpIdEl = document.getElementById('homeQuickEmpId');
    const quickLuckyEl = document.getElementById('homeQuickLuckyStatus');
    if (quickTableEl) quickTableEl.textContent = tableNo;
    if (quickEmpIdEl) quickEmpIdEl.textContent = `ID ${empId}`;
    if (quickLuckyEl) {
      if (cachedLuckyBoxRecord) {
        quickLuckyEl.textContent = cachedLuckyBoxRecord.result === 'won' ? '🎉 ได้รางวัล' : 'เปิดกล่องแล้ว';
      } else {
        quickLuckyEl.textContent = 'เปิดลุ้นรางวัล';
      }
    }

    // Bind quick card navigation once
    const btnTable = document.getElementById('btnHomeCardTable');
    const btnLucky = document.getElementById('btnHomeCardLucky');
    const btnProfile = document.getElementById('btnHomeCardProfile');

    // Disable Lucky Gift Box quick card for Guest
    if (btnLucky) {
      btnLucky.disabled = isGuest;
      btnLucky.classList.toggle('is-disabled', isGuest);
      if (isGuest && quickLuckyEl) {
        quickLuckyEl.textContent = 'เฉพาะ Member';
      }
    }

    if (btnTable && !btnTable.dataset.bound) {
      btnTable.dataset.bound = '1';
      btnTable.addEventListener('click', () => switchHomeTab('seating'));
    }
    if (btnLucky && !btnLucky.dataset.bound) {
      btnLucky.dataset.bound = '1';
      btnLucky.addEventListener('click', () => {
        if (btnLucky.disabled) return;
        switchHomeTab('lucky');
      });
    }
    if (btnProfile && !btnProfile.dataset.bound) {
      btnProfile.dataset.bound = '1';
      btnProfile.addEventListener('click', () => switchHomeTab('profile'));
    }

    renderLuckyDrawResult(employee);
  }

  function renderLuckyDrawResult(employee) {
    if (!luckyDrawResultContainer) return;
    const empId = String(employee.EmployeeID || employee.id).trim().toLowerCase();

    // Check crsdg_winner in stateManager
    let winningRecord = null;
    if (window.stateManager && typeof window.stateManager.getWinners === 'function') {
      const winners = window.stateManager.getWinners();
      winningRecord = winners.find(w => {
        const wId = String(w.empId || w.employeeId || w.EmployeeID || w.id || '').trim().toLowerCase();
        return wId === empId || (wId.replace(/^0+/, '') && wId.replace(/^0+/, '') === empId.replace(/^0+/, ''));
      });
    }

    if (winningRecord) {
      currentWinningPrize = winningRecord;
      const prizeName = winningRecord.prizeName || winningRecord.prizeTitle || 'ของรางวัลสุดพิเศษ';
      const prizeIcon = winningRecord.prizeIcon || '🎁';
      const prizeImg = winningRecord.prizeImg || winningRecord.image || '';
      const isClaimed = Boolean(winningRecord.claimed);
      const sponsor = winningRecord.sponsor || winningRecord.donor || '';

      luckyDrawResultContainer.innerHTML = `
        <div class="lucky-card-winner animate-gold-glow">
          <div class="winner-congrats-tag">🎉 ยินดีด้วย! คุณได้รับรางวัล</div>
          
          <div class="winner-prize-visual">
            ${prizeImg ? `<img src="${prizeImg}" alt="${prizeName}" class="winner-prize-img">` : `<div class="winner-prize-fallback">${prizeIcon}</div>`}
          </div>

          <div class="winner-prize-name">${prizeName}</div>
          ${sponsor ? `<div class="winner-prize-sponsor">ผู้สนับสนุน: <strong>${sponsor}</strong></div>` : ''}

          <div class="winner-status-wrapper">
            ${isClaimed ? `
              <div class="medal-status-pill claimed">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
                <span>ยืนยันรับของรางวัลแล้ว</span>
              </div>
              <div class="medal-time-stamp">ขอบคุณที่ร่วมกิจกรรม AL Drive Forum Special</div>
            ` : `
              <button type="button" class="btn-claim-medal" id="btnOpenClaimModal">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
                <span>กดรับของรางวัล</span>
              </button>
            `}
          </div>
        </div>
      `;

      const btnOpen = document.getElementById('btnOpenClaimModal');
      if (btnOpen) {
        btnOpen.addEventListener('click', () => {
          openClaimModal(winningRecord);
        });
      }
    } else {
      // Waiting for Lucky Draw
      currentWinningPrize = null;
      luckyDrawResultContainer.innerHTML = `
        <div class="lucky-waiting-card">
          <div class="waiting-icon-pulse">
            <span class="waiting-emoji">🎁</span>
          </div>
          <h4 class="waiting-title">กำลังรอการจับสลากรางวัล</h4>
          <p class="waiting-desc">ระบบจะทำการอัปเดตผลการจับรางวัลแบบ Real-time ทันทีเมื่อมีการสุ่มของรางวัลบนเวที</p>
          <div class="waiting-realtime-badge">
            <span class="live-pulse-dot"></span>
            <span>รอสัญญาณผลสลากแบบสด</span>
          </div>
        </div>
      `;
    }
  }

  // ========================================================
  // 9. TAB 5: ข้อมูลคุณ (YOUR PROFILE, EDIT PHOTO, LOGOUT)
  // ========================================================
  function renderProfileTab(employee) {
    if (!employee) return;
    const name = employee.EmpName || employee.name || 'พนักงาน';
    const id = employee.EmployeeID || employee.id || '-';
    const dept = employee.Group || employee.department || 'ฝ่ายงานทั่วไป';
    const photo = employee.photo || employee.photoPath;

    if (profileEmpName) profileEmpName.textContent = name;
    if (profileEmpId) profileEmpId.textContent = id;
    if (profileEmpDept) profileEmpDept.textContent = dept;

    if (photo && photo.length > 5) {
      if (profileAvatarImg) {
        profileAvatarImg.src = photo;
        profileAvatarImg.style.display = 'block';
      }
      if (profileAvatarLetter) profileAvatarLetter.style.display = 'none';
    } else {
      if (profileAvatarImg) profileAvatarImg.style.display = 'none';
      if (profileAvatarLetter) {
        profileAvatarLetter.textContent = name.charAt(0) || 'พ';
        profileAvatarLetter.style.display = 'block';
      }
    }
  }

  // ========================================================
  // 10. EVENT BINDING FOR PORTAL NAVIGATION
  // ========================================================
  function bindPortalNavigationEvents() {
    // Bottom Nav items (5 Tabs)
    if (btnNavHome) btnNavHome.addEventListener('click', () => switchHomeTab('home'));
    if (btnNavSeating) btnNavSeating.addEventListener('click', () => switchHomeTab('seating'));
    if (btnNavAgenda) btnNavAgenda.addEventListener('click', () => switchHomeTab('agenda'));
    if (btnNavLucky) btnNavLucky.addEventListener('click', () => switchHomeTab('lucky'));
    if (btnNavProfile) btnNavProfile.addEventListener('click', () => switchHomeTab('profile'));
    if (btnProfileLogout) btnProfileLogout.addEventListener('click', () => handleLogout());

    // Top Bar items
    if (topbarUserAvatar) {
      topbarUserAvatar.addEventListener('click', () => {
        switchHomeTab('profile');
      });
    }
    if (topbarBtnLogout) {
      topbarBtnLogout.addEventListener('click', () => {
        handleLogout();
      });
    }

    // Tab 1 Quick Pills
    if (quickPillTeam) quickPillTeam.addEventListener('click', () => switchHomeTab('team'));
    if (quickPillVote) quickPillVote.addEventListener('click', () => switchHomeTab('vote'));
    if (quickPillGame) quickPillGame.addEventListener('click', () => switchHomeTab('game'));
    if (quickPillProfile) quickPillProfile.addEventListener('click', () => switchHomeTab('profile'));

    // Tab 5 Profile actions (แก้ไขรูปภาพ / ออกจากระบบ)
    const getActiveProfileEmp = () => {
      if (currentEmployee) return currentEmployee;
      const cachedEmpId = localStorage.getItem('crsdg_active_user_emp_id');
      if (cachedEmpId && window.stateManager) {
        const matched = window.stateManager.getMembers().find(m => String(m.EmployeeID || m.id).trim().toLowerCase() === String(cachedEmpId).trim().toLowerCase());
        if (matched) {
          currentEmployee = matched;
          return matched;
        }
      }
      return null;
    };

    if (profileAvatarCircle) {
      profileAvatarCircle.addEventListener('click', () => {
        const emp = getActiveProfileEmp();
        if (emp) openPhotoUploadView(emp);
      });
    }
    if (btnEditProfilePhoto) {
      btnEditProfilePhoto.addEventListener('click', (e) => {
        e.stopPropagation();
        const emp = getActiveProfileEmp();
        if (emp) openPhotoUploadView(emp);
      });
    }
    if (btnChangePhotoAction) {
      btnChangePhotoAction.addEventListener('click', () => {
        const emp = getActiveProfileEmp();
        if (emp) openPhotoUploadView(emp);
      });
    }
    if (btnLogoutProfile) {
      btnLogoutProfile.addEventListener('click', () => {
        handleLogout();
      });
    }

    // Modal Claim confirmation
    if (btnClaimModalCancel) {
      btnClaimModalCancel.addEventListener('click', closeClaimModal);
    }
    if (btnClaimModalConfirm) {
      btnClaimModalConfirm.addEventListener('click', confirmClaimPrize);
    }
  }

  // ========================================================
  // 11. REGISTRATION FORM LOGIC
  // ========================================================
  function bindRegistrationEvents() {
    if (btnClear && empIdInput) {
      btnClear.addEventListener('click', () => {
        empIdInput.value = '';
        empIdInput.focus();
        hideFeedback();
      });
    }

    if (empIdInput) {
      empIdInput.addEventListener('input', () => {
        hideFeedback();
      });
    }

    if (regForm) {
      regForm.addEventListener('submit', (e) => {
        e.preventDefault();
        handleRegistrationSubmit();
      });
    }
  }

  function showFeedback(message, isError = true) {
    if (!feedbackMsg) return;
    feedbackMsg.textContent = message;
    feedbackMsg.className = isError ? 'feedback-msg is-error' : 'feedback-msg is-success';
    feedbackMsg.style.display = 'block';

    if (formGroupEmpId && isError) {
      formGroupEmpId.classList.add('has-error');
      formGroupEmpId.animate([
        { transform: 'translateX(0)' },
        { transform: 'translateX(-6px)' },
        { transform: 'translateX(6px)' },
        { transform: 'translateX(-4px)' },
        { transform: 'translateX(4px)' },
        { transform: 'translateX(0)' }
      ], { duration: 350 });
    }
  }

  function hideFeedback() {
    if (!feedbackMsg) return;
    feedbackMsg.textContent = '';
    feedbackMsg.style.display = 'none';
    if (formGroupEmpId) formGroupEmpId.classList.remove('has-error');
  }

  async function handleRegistrationSubmit() {
    if (!empIdInput) return;
    const inputVal = empIdInput.value.trim();

    if (!inputVal) {
      showFeedback('กรุณากรอกรหัสพนักงาน', true);
      showUserAlert('กรุณากรอกรหัสพนักงานก่อนทำการลงทะเบียน', 'แจ้งเตือน', '⚠️');
      empIdInput.focus();
      return;
    }

    if (!window.stateManager) {
      showFeedback('ไม่พบระบบฐานข้อมูล กรุณารีเฟรชหน้าเว็บใหม่อีกครั้ง', true);
      showUserAlert('ไม่พบระบบฐานข้อมูล กรุณารีเฟรชหน้าเว็บใหม่อีกครั้ง', 'ข้อผิดพลาดระบบ', '❌');
      return;
    }

    if (btnSubmit) btnSubmit.classList.add('is-loading');

    const cleanQuery = inputVal.toLowerCase();
    const cleanNoZero = cleanQuery.replace(/^0+/, '');
    let matched = null;
    let cloudChecked = false;

    // 1. Cloud-First: ดึงข้อมูลสดจาก Firebase Firestore (oneretail_member) เป็นอันดับแรกเสมอ
    if (window.FirebaseSync && typeof window.FirebaseSync.fetchSingleMemberFromCloud === 'function' && navigator.onLine !== false) {
      try {
        const cloudMember = await window.FirebaseSync.fetchSingleMemberFromCloud(inputVal.trim());
        cloudChecked = true;
        if (cloudMember && cloudMember.EmployeeID) {
          matched = cloudMember;
          if (window.stateManager && typeof window.stateManager.applyCloudMembers === 'function') {
            window.stateManager.applyCloudMembers([cloudMember]);
          }
        }
      } catch (err) {
        console.warn('[Index] Cloud-first fetchSingleMemberFromCloud offline/error fallback:', err);
      }
    }

    // 2. Offline Fallback: ใช้ข้อมูลจากเครื่อง (localStorage) เฉพาะกรณีไม่สามารถเชื่อมต่อ Firebase ได้
    if (!matched && !cloudChecked) {
      const members = window.stateManager.getMembers();
      matched = members.find(m => {
        const idVal = String(m.EmployeeID || m.id || '').trim().toLowerCase();
        const idNoZero = idVal.replace(/^0+/, '');
        return idVal === cleanQuery || (cleanNoZero && idNoZero === cleanNoZero);
      });
    }

    if (!matched) {
      if (btnSubmit) btnSubmit.classList.remove('is-loading');
      openGuestRegisterModal(inputVal.trim());
      return;
    }

    const empId = String(matched.EmployeeID || matched.id).trim();
    const isAlreadyReg = (matched.registered === true || matched.isRegistered === true) && !!matched.registeredAt;
    const regTimestamp = isAlreadyReg ? matched.registeredAt : new Date().toISOString();

    if (!isAlreadyReg) {
      window.stateManager.updateMember(empId, {
        registered: true,
        isRegistered: true,
        registeredAt: regTimestamp
      });
      // Save registration directly to Firestore oneretail_member so it persists across devices & onSnapshot
      if (window.FirebaseSync && typeof window.FirebaseSync.updateMemberRegistration === 'function') {
        try {
          await window.FirebaseSync.updateMemberRegistration(empId, {
            registered: true,
            registeredAt: regTimestamp
          });
        } catch (regErr) {
          console.warn('[Index] updateMemberRegistration warning:', regErr);
        }
      }
    }

    currentEmployee = {
      ...matched,
      registered: true,
      isRegistered: true,
      registeredAt: regTimestamp
    };
    // ไม่บันทึกค่า login ลง localStorage (ยกเลิกการจำค่า login ของผู้ใช้งาน)

    setTimeout(() => {
      if (btnSubmit) btnSubmit.classList.remove('is-loading');
      checkPhotoAndNavigate(currentEmployee);
    }, 400);
  }

  function openGuestRegisterModal(rawEmpId) {
    const modal = document.getElementById('guestRegisterModal');
    const idInput = document.getElementById('guestEmpIdInput');
    const nameInput = document.getElementById('guestEmpNameInput');
    const confirmCb = document.getElementById('guestConfirmCheckbox');
    const feedbackEl = document.getElementById('guestRegFeedback');
    const btnCancel = document.getElementById('btnGuestRegCancel');
    const btnConfirm = document.getElementById('btnGuestRegConfirm');
    if (!modal) return;

    const syncGuestSubmitState = () => {
      if (!btnConfirm) return;
      const hasName = !!(nameInput && nameInput.value.trim().length > 0);
      const isChecked = !!(confirmCb && confirmCb.checked);
      btnConfirm.disabled = !(hasName && isChecked);
      if (hasName && isChecked && feedbackEl) {
        feedbackEl.style.display = 'none';
      }
    };

    if (idInput) idInput.value = String(rawEmpId || '').trim();
    if (nameInput) nameInput.value = '';
    if (confirmCb) confirmCb.checked = false;
    if (feedbackEl) { feedbackEl.textContent = ''; feedbackEl.style.display = 'none'; }
    if (btnConfirm) { btnConfirm.textContent = 'ยืนยัน'; btnConfirm.disabled = true; }

    if (nameInput && !nameInput.dataset.boundGuestState) {
      nameInput.dataset.boundGuestState = '1';
      nameInput.addEventListener('input', syncGuestSubmitState);
    }
    if (confirmCb && !confirmCb.dataset.boundGuestState) {
      confirmCb.dataset.boundGuestState = '1';
      confirmCb.addEventListener('change', syncGuestSubmitState);
    }

    if (btnCancel && !btnCancel.dataset.bound) {
      btnCancel.dataset.bound = '1';
      btnCancel.addEventListener('click', () => {
        modal.style.display = 'none';
        if (empIdInput) {
          empIdInput.value = '';
          empIdInput.focus();
        }
        hideFeedback();
        showView('registration');
      });
    }

    if (btnConfirm && !btnConfirm.dataset.bound) {
      btnConfirm.dataset.bound = '1';
      btnConfirm.addEventListener('click', async () => {
        const gId = String(idInput ? idInput.value : '').trim();
        const gName = String(nameInput ? nameInput.value : '').trim();
        const isChecked = !!(confirmCb && confirmCb.checked);

        if (!gName) {
          if (feedbackEl) {
            feedbackEl.textContent = 'กรุณากรอกชื่อ - นามสกุล';
            feedbackEl.style.display = 'block';
          }
          if (nameInput) nameInput.focus();
          return;
        }
        if (!isChecked) {
          if (feedbackEl) {
            feedbackEl.textContent = 'กรุณาติ๊กยืนยันเข้าร่วมงานก่อนกดยืนยัน';
            feedbackEl.style.display = 'block';
          }
          return;
        }

        if (feedbackEl) feedbackEl.style.display = 'none';
        btnConfirm.disabled = true;
        btnConfirm.textContent = '⏳ กำลังบันทึก...';

        const nowIso = new Date().toISOString();
        const guestRecord = {
          id: gId,
          employee_id: gId,
          EmployeeID: gId,
          emp_name: gName,
          EmpName: gName,
          name: gName,
          emp_branch: '',
          emp_zone: '',
          emp_rh: 'Guest',
          Group: 'Guest',
          department: 'Guest',
          emp_position: 'Guest',
          Member: 'Guest',
          member: 'Guest',
          emp_reward: null,
          Table: null,
          table: null,
          photo: '',
          registered: true,
          isRegistered: true,
          registeredAt: nowIso
        };

        try {
          if (window.FirebaseSync && typeof window.FirebaseSync.saveMember === 'function') {
            await window.FirebaseSync.saveMember(guestRecord);
          }
          if (window.stateManager && typeof window.stateManager.applyCloudMembers === 'function') {
            window.stateManager.applyCloudMembers([guestRecord]);
          }
        } catch (err) {
          console.warn('[Index] Guest registration save warning:', err);
        }

        currentEmployee = guestRecord;
        modal.style.display = 'none';
        btnConfirm.disabled = false;
        btnConfirm.textContent = 'ยืนยัน';
        checkPhotoAndNavigate(currentEmployee);
      });
    }

    modal.style.display = 'flex';
    setTimeout(() => {
      if (nameInput) nameInput.focus();
    }, 100);
  }

  // ========================================================
  // 12. PHOTO VERIFICATION & TRANSITION
  // ========================================================
  async function checkPhotoAndNavigate(employee) {
    if (!employee) return;
    const empId = String(employee.EmployeeID || employee.id || '').trim();
    if (!empId || empId.toLowerCase() === 'null') {
      showView('registration');
      return;
    }

    // Direct transition to home portal immediately without checking photo
    showView('home');
    triggerConfetti();

    // Targeted 1-doc lookup to check if this attendee won a prize (saves 99% Firestore reads!)
    if (window.FirebaseSync && typeof window.FirebaseSync.fetchSingleWinnerByEmpId === 'function') {
      window.FirebaseSync.fetchSingleWinnerByEmpId(empId).then(winRec => {
        if (winRec && window.stateManager && typeof window.stateManager.applyCloudWinners === 'function') {
          window.stateManager.applyCloudWinners([winRec]);
          renderHomeTab(currentEmployee);
        }
      }).catch(e => console.warn('[Index] Single winner check notice:', e));
    }
  }

  function openPhotoUploadView(employee) {
    currentEmployee = employee;
    const empName = employee.EmpName || employee.name || 'พนักงาน';
    const empId = employee.EmployeeID || employee.id || '';
    const dept = employee.Group || employee.department || '';

    if (uploadEmpName) uploadEmpName.textContent = empName;
    if (uploadEmpId) uploadEmpId.textContent = `รหัส: ${empId}`;
    if (uploadEmpDept) uploadEmpDept.textContent = dept ? `ฝ่าย: ${dept}` : '';
    if (uploadAvatarInitial) uploadAvatarInitial.textContent = empName.charAt(0) || 'พ';

    if (photoDropzoneBox) photoDropzoneBox.style.display = 'block';
    if (photoCropperWorkspace) photoCropperWorkspace.style.display = 'none';
    if (memberPhotoFileInput) memberPhotoFileInput.value = '';

    showView('photo');
  }

  // ========================================================
  // 13. INTERACTIVE CROPPER & ZOOM/SCALE
  // ========================================================
  function bindCropperEvents() {
    const returnToHomeFromPhoto = () => {
      activeTab = 'home';
      showView('home');
      switchHomeTab('home');
    };

    if (btnBackToHomeFromPhoto) {
      btnBackToHomeFromPhoto.addEventListener('click', returnToHomeFromPhoto);
    }

    if (btnCancelUploadHome) {
      btnCancelUploadHome.addEventListener('click', returnToHomeFromPhoto);
    }

    if (memberPhotoFileInput) {
      memberPhotoFileInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) loadCropperFile(file);
      });
    }

    if (btnChangePhoto) {
      btnChangePhoto.addEventListener('click', () => {
        if (memberPhotoFileInput) memberPhotoFileInput.click();
      });
    }

    if (btnZoomIn) {
      btnZoomIn.addEventListener('click', () => adjustZoom(0.1));
    }

    if (btnZoomOut) {
      btnZoomOut.addEventListener('click', () => adjustZoom(-0.1));
    }

    if (zoomRangeSlider) {
      zoomRangeSlider.addEventListener('input', () => {
        cropperState.zoom = parseFloat(zoomRangeSlider.value) || 1.0;
        updateZoomBadge();
        drawCropper();
      });
    }

    if (btnResetScale) {
      btnResetScale.addEventListener('click', () => {
        cropperState.zoom = 1.0;
        cropperState.offsetX = 0;
        cropperState.offsetY = 0;
        cropperState.rotation = 0;
        if (zoomRangeSlider) zoomRangeSlider.value = '1.0';
        updateZoomBadge();
        drawCropper();
      });
    }

    if (btnRotate90) {
      btnRotate90.addEventListener('click', () => {
        cropperState.rotation = (cropperState.rotation + 90) % 360;
        drawCropper();
      });
    }

    if (btnSavePhoto) {
      btnSavePhoto.addEventListener('click', saveCroppedPhoto);
    }

    if (btnSkipPhoto) {
      btnSkipPhoto.addEventListener('click', returnToHomeFromPhoto);
    }

    // Touch & Mouse Drag on Canvas
    const viewport = document.getElementById('cropperViewportWrapper');
    if (viewport) {
      viewport.addEventListener('mousedown', (e) => {
        cropperState.isDragging = true;
        cropperState.dragStartX = e.clientX - cropperState.offsetX;
        cropperState.dragStartY = e.clientY - cropperState.offsetY;
      });

      window.addEventListener('mousemove', (e) => {
        if (!cropperState.isDragging) return;
        cropperState.offsetX = e.clientX - cropperState.dragStartX;
        cropperState.offsetY = e.clientY - cropperState.dragStartY;
        drawCropper();
      });

      window.addEventListener('mouseup', () => {
        cropperState.isDragging = false;
      });

      viewport.addEventListener('wheel', (e) => {
        e.preventDefault();
        const delta = (e.deltaY < 0) ? 0.08 : -0.08;
        adjustZoom(delta);
      }, { passive: false });

      viewport.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
          cropperState.isDragging = true;
          cropperState.dragStartX = e.touches[0].clientX - cropperState.offsetX;
          cropperState.dragStartY = e.touches[0].clientY - cropperState.offsetY;
        } else if (e.touches.length === 2) {
          cropperState.isDragging = false;
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          cropperState.initialPinchDistance = Math.hypot(dx, dy);
          cropperState.initialPinchZoom = cropperState.zoom;
        }
      }, { passive: true });

      viewport.addEventListener('touchmove', (e) => {
        if (e.touches.length === 1 && cropperState.isDragging) {
          cropperState.offsetX = e.touches[0].clientX - cropperState.dragStartX;
          cropperState.offsetY = e.touches[0].clientY - cropperState.dragStartY;
          drawCropper();
        } else if (e.touches.length === 2 && cropperState.initialPinchDistance) {
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          const dist = Math.hypot(dx, dy);
          const factor = dist / cropperState.initialPinchDistance;
          let newZoom = cropperState.initialPinchZoom * factor;
          newZoom = Math.max(0.2, Math.min(3.0, newZoom));
          cropperState.zoom = newZoom;
          if (zoomRangeSlider) zoomRangeSlider.value = newZoom.toFixed(2);
          updateZoomBadge();
          drawCropper();
        }
      }, { passive: true });

      viewport.addEventListener('touchend', (e) => {
        if (e.touches.length < 2) cropperState.initialPinchDistance = null;
        if (e.touches.length === 0) cropperState.isDragging = false;
      });
    }
  }

  function adjustZoom(delta) {
    let nextZoom = cropperState.zoom + delta;
    nextZoom = Math.max(0.2, Math.min(3.0, nextZoom));
    cropperState.zoom = nextZoom;
    if (zoomRangeSlider) zoomRangeSlider.value = nextZoom.toFixed(2);
    updateZoomBadge();
    drawCropper();
  }

  function updateZoomBadge() {
    if (zoomValueBadge) {
      zoomValueBadge.textContent = `${Math.round(cropperState.zoom * 100)}%`;
    }
  }

  function loadCropperFile(file) {
    if (!file.type.startsWith('image/')) {
      showUserAlert('กรุณาเลือกไฟล์รูปภาพเท่านั้น (JPG, PNG, WebP)', 'รูปแบบไฟล์ไม่ถูกต้อง', '⚠️');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        cropperImage = img;
        const minDimension = Math.min(img.width, img.height);
        cropperState.baseScale = (CROP_RADIUS * 2) / minDimension;
        cropperState.zoom = 1.0;
        cropperState.offsetX = 0;
        cropperState.offsetY = 0;
        cropperState.rotation = 0;

        if (zoomRangeSlider) zoomRangeSlider.value = '1.0';
        updateZoomBadge();

        if (photoDropzoneBox) photoDropzoneBox.style.display = 'none';
        if (photoCropperWorkspace) photoCropperWorkspace.style.display = 'flex';

        drawCropper();
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  }

  function drawCropper() {
    if (!ctx || !cropperImage) return;

    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    ctx.save();
    const cx = CANVAS_SIZE / 2;
    const cy = CANVAS_SIZE / 2;

    ctx.translate(cx + cropperState.offsetX, cy + cropperState.offsetY);
    ctx.rotate((cropperState.rotation * Math.PI) / 180);

    const scale = cropperState.baseScale * cropperState.zoom;
    const w = cropperImage.width * scale;
    const h = cropperImage.height * scale;

    ctx.drawImage(cropperImage, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  async function saveCroppedPhoto() {
    if (!cropperImage || !currentEmployee) {
      showUserAlert('ไม่พบรูปภาพสำหรับการบันทึก', 'แจ้งเตือน', '⚠️');
      return;
    }

    const empId = String(currentEmployee.EmployeeID || currentEmployee.id || '').trim();
    if (!empId || empId.toLowerCase() === 'null' || empId.toLowerCase() === 'undefined') {
      showUserAlert('ไม่พบรหัสพนักงานสำหรับการจัดเก็บรูปภาพ', 'แจ้งเตือน', '⚠️');
      return;
    }

    if (btnSavePhoto) {
      btnSavePhoto.classList.add('is-loading');
      btnSavePhoto.disabled = true;
    }

    try {
      // Export size max 350px per requirement
      const exportSize = 350;
      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = exportSize;
      exportCanvas.height = exportSize;
      const expCtx = exportCanvas.getContext('2d');

      const expCenter = exportSize / 2;
      const scaleRatio = exportSize / (CROP_RADIUS * 2);

      expCtx.save();
      expCtx.translate(
        expCenter + cropperState.offsetX * scaleRatio,
        expCenter + cropperState.offsetY * scaleRatio
      );
      expCtx.rotate((cropperState.rotation * Math.PI) / 180);

      const scale = cropperState.baseScale * cropperState.zoom * scaleRatio;
      const w = cropperImage.width * scale;
      const h = cropperImage.height * scale;

      expCtx.drawImage(cropperImage, -w / 2, -h / 2, w, h);
      expCtx.restore();

      const localDataUrl = exportCanvas.toDataURL('image/jpeg', 0.88);
      let finalPhotoUrl = localDataUrl;
      let storedPath = `Member/${empId}`;

      // Upload directly to designated Firebase Storage location (Member/<empId>)
      if (window.FirebaseStorageManager && typeof window.FirebaseStorageManager.uploadMemberPhoto === 'function') {
        try {
          const uploadRes = await window.FirebaseStorageManager.uploadMemberPhoto(empId, exportCanvas);
          if (uploadRes && (uploadRes.downloadUrl || uploadRes.dataUrl)) {
            finalPhotoUrl = uploadRes.downloadUrl || uploadRes.dataUrl;
            storedPath = uploadRes.storagePath || storedPath;
          }
        } catch (uploadErr) {
          console.warn('[PhotoCropper] Firebase upload warning, using local fallback:', uploadErr);
        }
      }

      const regTimestamp = new Date().toISOString();
      if (window.stateManager) {
        window.stateManager.updateMember(empId, {
          photo: finalPhotoUrl,
          photoPath: storedPath,
          registered: true,
          registeredAt: regTimestamp
        });
      }
      if (window.FirebaseSync && typeof window.FirebaseSync.updateMemberRegistration === 'function') {
        window.FirebaseSync.updateMemberRegistration(empId, {
          registered: true,
          registeredAt: regTimestamp,
          photo: finalPhotoUrl
        });
      }

      currentEmployee.photo = finalPhotoUrl;
      currentEmployee.photoPath = storedPath;
      currentEmployee.registered = true;

      showView('home');
      switchHomeTab('profile');
      triggerConfetti();

    } catch (err) {
      console.error('[SaveCroppedPhoto] Error:', err);
      showUserAlert('เกิดข้อผิดพลาดในการบันทึกรูปภาพ กรุณาลองใหม่อีกครั้ง', 'บันทึกไม่สำเร็จ', '❌');
    } finally {
      if (btnSavePhoto) {
        btnSavePhoto.classList.remove('is-loading');
        btnSavePhoto.disabled = false;
      }
    }
  }

  // ========================================================
  // 14. CLAIM PRIZE MODAL
  // ========================================================
  function openClaimModal(winningRecord) {
    if (!claimConfirmModal || !winningRecord || !currentEmployee) return;

    if (claimModalEmpId) claimModalEmpId.textContent = currentEmployee.EmployeeID || currentEmployee.id || '-';
    if (claimModalEmpName) claimModalEmpName.textContent = currentEmployee.EmpName || currentEmployee.name || '-';

    const prizeName = winningRecord.prizeName || winningRecord.prizeTitle || 'ของรางวัล';
    if (claimModalPrizeName) claimModalPrizeName.textContent = prizeName;

    const prizeImg = winningRecord.prizeImg || winningRecord.image || '';
    if (prizeImg && claimModalPrizeImg) {
      claimModalPrizeImg.src = prizeImg;
      claimModalPrizeImg.style.display = 'block';
      if (claimModalPrizeFallback) claimModalPrizeFallback.style.display = 'none';
    } else {
      if (claimModalPrizeImg) claimModalPrizeImg.style.display = 'none';
      if (claimModalPrizeFallback) {
        claimModalPrizeFallback.textContent = winningRecord.prizeIcon || '🎁';
        claimModalPrizeFallback.style.display = 'block';
      }
    }

    claimConfirmModal.classList.add('is-active');
  }

  function closeClaimModal() {
    if (claimConfirmModal) claimConfirmModal.classList.remove('is-active');
  }

  function confirmClaimPrize() {
    if (!currentWinningPrize) return;

    const winnerId = currentWinningPrize.id;
    if (window.stateManager && typeof window.stateManager.claimPrize === 'function' && winnerId) {
      window.stateManager.claimPrize(winnerId);
    } else if (window.stateManager && typeof window.stateManager.getWinners === 'function') {
      const winners = window.stateManager.getWinners();
      const idx = winners.findIndex(w => w.id === winnerId || (w.employeeId === currentEmployee.EmployeeID));
      if (idx !== -1) {
        winners[idx].claimed = true;
        winners[idx].claimedAt = new Date().toISOString();
        if (typeof window.stateManager.saveWinners === 'function') {
          window.stateManager.saveWinners(winners);
        }
      }
    }

    closeClaimModal();
    if (currentEmployee) {
      renderLuckyDrawResult(currentEmployee);
    }
    triggerConfetti();
    showUserAlert('ยืนยันการรับรางวัลเรียบร้อยแล้ว ขอแสดงความยินดีด้วยครับ! 🎉', 'รับรางวัลสำเร็จ', '🎁');
  }

  function triggerConfetti() {
    if (typeof confetti === 'function') {
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 }
        });
      } catch (e) { }
    }
  }


  // ========================================================
  // QR CODE & EVALUATION LIGHTBOX HANDLERS
  // ========================================================
  window.openQrLightbox = function () {
    const modal = document.getElementById('qrLightboxModal');
    if (modal) {
      modal.classList.add('is-active');
      modal.style.display = 'flex';
    }
  };

  window.closeQrLightbox = function () {
    const modal = document.getElementById('qrLightboxModal');
    if (modal) {
      modal.classList.remove('is-active');
      modal.style.display = 'none';
    }
  };

  // ========================================================
  // PWA SERVICE WORKER REGISTRATION (ซ่อน Address Bar ใน Standalone Mode)
  // ========================================================
  function initPwaInstallHandlers() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').then((reg) => {
          console.log('[PWA] Service Worker registered successfully:', reg.scope);
        }).catch((err) => {
          console.warn('[PWA] Service Worker registration failed:', err);
        });
      });
    }
  }

  // Start app when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }

})();
