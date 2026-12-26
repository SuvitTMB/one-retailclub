/**
 * REMOTE REWARD CONTROLLER (remote-reward.html)
 * Mobile-First Remote Controller for Lucky Draw Stage
 */

(function () {
    'use strict';

    const state = window.state || new StateManager();
    const sound = window.sound || window.soundEffects || null;

    function getVisiblePrizes() {
        return state.getPrizes().filter(p => p && p.visible !== false);
    }

    const rewardChannel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('oneretail_reward_channel') : null;

    let prizes = [];
    let currentPrizeIndex = 0;
    let isSpinning = false;
    let isMuted = false;
    let lastSentCmdTs = 0;

    // Manual 5-Digit Reel State (synced with stage)
    let remoteManualInterval = null;
    let remoteStoppedDigits = [false, false, false, false, false];
    let remoteRevealedDigits = [null, null, null, null, null];

    // DOM Elements
    const connStatusTextEl = document.getElementById('connStatusText');
    const remoteEligibleCountEl = document.getElementById('remoteEligibleCount');
    const remotePrizeIndexTagEl = document.getElementById('remotePrizeIndexTag');

    const remoteSponsorImgEl = document.getElementById('remoteSponsorImg');
    const remoteSponsorNameEl = document.getElementById('remoteSponsorName');
    const remotePrizeTitleEl = document.getElementById('remotePrizeTitle');
    const remoteGroupBadgeEl = document.getElementById('remoteGroupBadge');
    const remoteDrawnBadgeEl = document.getElementById('remoteDrawnBadge');
    const remotePrizeSelectEl = document.getElementById('remotePrizeSelect');

    const btnPrevPrizeEl = document.getElementById('btnPrevPrize');
    const btnNextPrizeEl = document.getElementById('btnNextPrize');

    const btnRemoteSpinEl = document.getElementById('btnRemoteSpin');
    const giantBtnIconEl = document.getElementById('giantBtnIcon');
    const giantBtnLabelEl = document.getElementById('giantBtnLabel');
    const giantBtnSubEl = document.getElementById('giantBtnSub');

    const btnRemoteQuickDrawEl = document.getElementById('btnRemoteQuickDraw');
    const btnRemoteRerollEl = document.getElementById('btnRemoteReroll');
    const btnRemoteToggleSoundEl = document.getElementById('btnRemoteToggleSound');
    const remoteSoundIconEl = document.getElementById('remoteSoundIcon');

    const remoteWinnerIdEl = document.getElementById('remoteWinnerId');
    const remoteWinnerNameEl = document.getElementById('remoteWinnerName');
    const remoteWinnerDeptEl = document.getElementById('remoteWinnerDept');
    const remoteWinnerSponsorLabelEl = document.getElementById('remoteWinnerSponsorLabel');
    const btnCancelWinnerEl = document.getElementById('btnCancelWinner');

    const executiveGridPickerEl = document.getElementById('executiveGridPicker');
    const execCountTagEl = document.getElementById('execCountTag');

    // Manual 5-Digit Wheel Elements (Image 2)
    const remoteManualReelsSectionEl = document.getElementById('remoteManualReelsSection');
    const remoteManualStatusPillEl = document.getElementById('remoteManualStatusPill');
    const remoteDrumEls = [
        document.getElementById('remoteDrum0'),
        document.getElementById('remoteDrum1'),
        document.getElementById('remoteDrum2'),
        document.getElementById('remoteDrum3'),
        document.getElementById('remoteDrum4')
    ];
    const remoteDigitEls = [
        document.getElementById('remoteDigit0'),
        document.getElementById('remoteDigit1'),
        document.getElementById('remoteDigit2'),
        document.getElementById('remoteDigit3'),
        document.getElementById('remoteDigit4')
    ];
    const remoteStopBtnEls = [
        document.getElementById('btnRemoteStopDigit0'),
        document.getElementById('btnRemoteStopDigit1'),
        document.getElementById('btnRemoteStopDigit2'),
        document.getElementById('btnRemoteStopDigit3'),
        document.getElementById('btnRemoteStopDigit4')
    ];

    function isCurrentPrizeManual(prizeObj) {
        const p = prizeObj || ((prizes && currentPrizeIndex >= 0) ? prizes[currentPrizeIndex] : null);
        return !!(p && p.drawMode === 'manual_digit');
    }

    function stopRemoteManualAnimation() {
        if (remoteManualInterval) {
            clearInterval(remoteManualInterval);
            remoteManualInterval = null;
        }
    }

    function startRemoteManualAnimation() {
        stopRemoteManualAnimation();
        remoteManualInterval = setInterval(() => {
            for (let i = 0; i < 5; i++) {
                if (!remoteStoppedDigits[i] && remoteDigitEls[i]) {
                    remoteDigitEls[i].textContent = Math.floor(Math.random() * 10);
                }
            }
        }, 55);
    }

    function renderManualReelsUI(prizeObj, existingWinner) {
        if (!remoteManualReelsSectionEl) return;
        const p = prizeObj || ((prizes && currentPrizeIndex >= 0) ? prizes[currentPrizeIndex] : null);
        const manual = isCurrentPrizeManual(p);

        remoteManualReelsSectionEl.style.display = manual ? 'block' : 'none';
        if (!manual) {
            stopRemoteManualAnimation();
            return;
        }

        const totalQty = p ? (parseInt(p.quantity, 10) || 1) : 1;
        const drawnCount = p ? (parseInt(p.drawn, 10) || 0) : 0;
        const isAlreadyDrawn = (drawnCount >= totalQty) || !!existingWinner;

        if (isSpinning) {
            const stoppedCount = remoteStoppedDigits.filter(Boolean).length;
            if (remoteManualStatusPillEl) {
                remoteManualStatusPillEl.className = 'manual-status-pill spinning';
                remoteManualStatusPillEl.textContent = `กำลังหมุน (${stoppedCount}/5)`;
            }
            for (let i = 0; i < 5; i++) {
                const isStopped = !!remoteStoppedDigits[i];
                if (remoteDrumEls[i]) {
                    remoteDrumEls[i].classList.toggle('rolling', !isStopped);
                    remoteDrumEls[i].classList.toggle('stopped', isStopped);
                }
                if (isStopped && remoteDigitEls[i] && remoteRevealedDigits[i] !== null) {
                    remoteDigitEls[i].textContent = remoteRevealedDigits[i];
                }
                if (remoteStopBtnEls[i]) {
                    remoteStopBtnEls[i].disabled = isStopped;
                    remoteStopBtnEls[i].className = isStopped
                        ? 'btn-remote-stop-digit stopped-btn'
                        : 'btn-remote-stop-digit active-stop';
                    remoteStopBtnEls[i].textContent = isStopped ? 'หยุดแล้ว' : 'หยุด';
                }
            }
            if (stoppedCount < 5) {
                if (!remoteManualInterval) startRemoteManualAnimation();
            } else {
                stopRemoteManualAnimation();
            }
        } else {
            stopRemoteManualAnimation();
            remoteStoppedDigits = [false, false, false, false, false];
            remoteRevealedDigits = [null, null, null, null, null];

            const empId = existingWinner
                ? String(existingWinner.empId || (existingWinner.participant && existingWinner.participant.id) || '').padStart(5, '0')
                : '00000';

            if (remoteManualStatusPillEl) {
                if (isAlreadyDrawn) {
                    remoteManualStatusPillEl.className = 'manual-status-pill completed';
                    remoteManualStatusPillEl.textContent = 'สุ่มครบแล้ว';
                } else {
                    remoteManualStatusPillEl.className = 'manual-status-pill';
                    remoteManualStatusPillEl.textContent = 'พร้อมสุ่ม';
                }
            }

            for (let i = 0; i < 5; i++) {
                if (remoteDigitEls[i]) remoteDigitEls[i].textContent = empId[i] || '0';
                if (remoteDrumEls[i]) {
                    remoteDrumEls[i].classList.remove('rolling');
                    remoteDrumEls[i].classList.toggle('stopped', isAlreadyDrawn);
                }
                if (remoteStopBtnEls[i]) {
                    remoteStopBtnEls[i].disabled = true;
                    remoteStopBtnEls[i].className = 'btn-remote-stop-digit';
                    remoteStopBtnEls[i].textContent = 'หยุด';
                }
            }
        }
    }

    function applyManualStateFromStage(manualState) {
        if (!manualState || typeof manualState !== 'object') return;
        if (Array.isArray(manualState.stoppedDigits) && manualState.stoppedDigits.length === 5) {
            remoteStoppedDigits = manualState.stoppedDigits.map(Boolean);
        }
        if (Array.isArray(manualState.revealedDigits) && manualState.revealedDigits.length === 5) {
            remoteRevealedDigits = manualState.revealedDigits.map(v => (v !== null && v !== undefined) ? String(v) : null);
        }
        const prize = (prizes && currentPrizeIndex >= 0) ? prizes[currentPrizeIndex] : null;
        const winners = state.getWinners();
        const existingWinner = prize ? winners.find(w => w.prizeId === prize.id) : null;
        renderManualReelsUI(prize, existingWinner);
    }

    // Cancel Winner Lightbox Modal Elements
    const cancelWinnerModalEl = document.getElementById('cancelWinnerModal');
    const modalCancelSponsorEl = document.getElementById('modalCancelSponsor');
    const modalCancelEmpInfoEl = document.getElementById('modalCancelEmpInfo');
    const modalCancelEmpDeptEl = document.getElementById('modalCancelEmpDept');
    const btnCloseCancelModalEl = document.getElementById('btnCloseCancelModal');
    const btnDismissCancelModalEl = document.getElementById('btnDismissCancelModal');
    const btnConfirmCancelWinnerEl = document.getElementById('btnConfirmCancelWinner');

    // ========================================================
    // INITIALIZATION
    // ========================================================
    function init() {
        prizes = getVisiblePrizes();
        if (prizes.length === 0) return;

        // Current prize lookup
        const curPrize = state.getCurrentPrize();
        if (curPrize) {
            currentPrizeIndex = prizes.findIndex(p => p.id === curPrize.id);
            if (currentPrizeIndex < 0) currentPrizeIndex = 0;
        }

        populatePrizeDropdown();
        renderExecutiveGrid();
        updatePrizeDisplay();
        updateEligibleCount();
        setupEventListeners();
        setupChannelListeners();

        // Request current stage sync (isUserAction = false to prevent premature vibrate/audio)
        sendCommand({ type: 'REMOTE_REQUEST_SYNC' }, false);
    }

    function renderExecutiveGrid() {
        if (!executiveGridPickerEl) return;
        const winners = state.getWinners();
        const wonPrizeIds = new Set(winners.map(w => w.prizeId));
        const currentPrize = prizes[currentPrizeIndex];

        if (execCountTagEl) {
            execCountTagEl.textContent = `${prizes.length} รายการ`;
        }

        const existingCards = executiveGridPickerEl.querySelectorAll('.exec-card-item');
        // If cards already rendered and count matches, update classes/status in-place (ZERO FLICKER)
        if (existingCards.length === prizes.length) {
            existingCards.forEach((card, idx) => {
                const p = prizes[idx];
                if (!p) return;
                const isSelected = (currentPrize && currentPrize.id === p.id) || (idx === currentPrizeIndex);
                const isDrawn = (p.drawn > 0) || wonPrizeIds.has(p.id);

                if (isSelected) {
                    card.classList.add('active');
                } else {
                    card.classList.remove('active');
                }

                if (isDrawn) {
                    card.classList.add('drawn');
                } else {
                    card.classList.remove('drawn');
                }

                const statusEl = card.querySelector('.exec-card-status');
                if (statusEl) {
                    if (isDrawn) {
                        statusEl.className = 'exec-card-status drawn';
                        statusEl.textContent = '✓ สุ่มแล้ว';
                    } else {
                        statusEl.className = 'exec-card-status waiting';
                        statusEl.textContent = 'รอลุ้น';
                    }
                }
            });
            return;
        }

        // Full render only on initial load or if prize count changes
        executiveGridPickerEl.innerHTML = prizes.map((p, idx) => {
            const isSelected = (currentPrize && currentPrize.id === p.id) || (idx === currentPrizeIndex);
            const isDrawn = (p.drawn > 0) || wonPrizeIds.has(p.id);
            const sponsorName = p.sponsorName || 'ผู้บริหาร';
            const avatarSrc = resolveSponsorAvatar(sponsorName, p.sponsorPhoto);

            return `
                <div class="exec-card-item ${isSelected ? 'active' : ''} ${isDrawn ? 'drawn' : ''}" 
                     data-prize-id="${p.id}"
                     data-index="${idx}"
                     onclick="window.remoteSelectPrizeIndex(${idx})">
                    <img src="${avatarSrc}" 
                         class="exec-card-avatar" 
                         alt="${sponsorName}"
                         loading="lazy"
                         onerror="this.onerror=null; this.src='images/logo@.png'; this.onerror=function(){this.onerror=null; this.style.display='none';};">
                    <div class="exec-card-name" title="${sponsorName}">${sponsorName}</div>
                    <div class="exec-card-status ${isDrawn ? 'drawn' : 'waiting'}">
                        ${isDrawn ? '✓ สุ่มแล้ว' : 'รอลุ้น'}
                    </div>
                </div>
            `;
        }).join('');
    }

    function selectPrizeIndex(idx) {
        if (isSpinning) return;
        if (idx < 0 || idx >= prizes.length) return;
        currentPrizeIndex = idx;
        const p = prizes[currentPrizeIndex];
        updatePrizeDisplay();
        renderExecutiveGrid();
        sendCommand({ type: 'REMOTE_CMD_SELECT_PRIZE', prizeId: p.id }, true);
    }

    window.remoteSelectPrizeIndex = (idx) => {
        selectPrizeIndex(idx);
    };

    function populatePrizeDropdown() {
        if (!remotePrizeSelectEl) return;
        if (remotePrizeSelectEl.options && remotePrizeSelectEl.options.length === prizes.length) {
            if (prizes[currentPrizeIndex]) {
                remotePrizeSelectEl.value = prizes[currentPrizeIndex].id;
            }
            return;
        }
        remotePrizeSelectEl.innerHTML = prizes.map((p, idx) => {
            const sponsor = p.sponsorName || 'ผู้บริหาร';
            return `<option value="${p.id}" ${idx === currentPrizeIndex ? 'selected' : ''}>
                #${p.orderNo || (idx + 1)}: ${sponsor} - ${p.title}
            </option>`;
        }).join('');
    }

    // ========================================================
    // SPONSOR AVATAR RESOLVER (LOOP-PROOF)
    // ========================================================
    function resolveSponsorAvatar(sponsorName, sponsorPhoto) {
        if (typeof window !== 'undefined' && typeof window.resolveSponsorAvatar === 'function') {
            return window.resolveSponsorAvatar(sponsorName, sponsorPhoto);
        }
        const invalidPlaceholders = [
            'images/Khun Thakorn.png',
            'images/P Kim.png',
            'images/P Khao.png',
            'images/P Kaojao.png',
            'images/P Yai.png',
            'Khun Thakorn.png',
            'P Kim.png',
            'P Khao.png',
            'P Kaojao.png',
            'P Yai.png'
        ];
        if (sponsorPhoto && typeof sponsorPhoto === 'string' && sponsorPhoto.trim()) {
            const trimmed = sponsorPhoto.trim();
            if (!invalidPlaceholders.some(p => trimmed.endsWith(p))) {
                return trimmed;
            }
        }
        const name = String(sponsorName || '').trim();
        if (name.includes('โอเล่')) return 'images/P Ole.png';
        if (name.includes('เอก')) return 'images/P Eak.png';
        if (name.includes('ฝน')) return 'images/P Fon.png';
        if (name.includes('เป้ง')) return 'images/P Peng.png';
        if (name.includes('แนน')) return 'images/P Nan.png';
        if (name.includes('ต่าย')) return 'images/P Tai.png';
        if (name.includes('ปาล์ม')) return 'images/P Palm.png';
        if (name.includes('เพลิน')) return 'images/P Plearn.png';
        if (name.includes('อ้อม')) return 'images/P Aom.png';
        if (name.includes('วรรณ')) return 'images/P Wan.png';
        if (name.includes('ลอร์ด')) return 'images/P Lord.png';
        if (name.includes('พิมพ์')) return 'images/P Pim.png';
        if (name.includes('ยุ') || name.includes('ชุ')) return 'images/P Chu.png';
        if (name.includes('ติ่ง')) return 'images/P Ting.png';
        if (name.includes('ผู้บริหาร')) return 'images/logo@.png';
        return 'images/logo@.png';
    }

    function updatePrizeDisplay() {
        if (prizes.length === 0) return;
        const prize = prizes[currentPrizeIndex];
        if (!prize) return;

        if (remotePrizeIndexTagEl) {
            remotePrizeIndexTagEl.textContent = `${currentPrizeIndex + 1}/${prizes.length}`;
        }
        if (remoteSponsorNameEl) remoteSponsorNameEl.textContent = prize.sponsorName || 'ผู้บริหาร';
        if (remotePrizeTitleEl) remotePrizeTitleEl.textContent = prize.title || 'Lucky Draw';
        if (remoteGroupBadgeEl) remoteGroupBadgeEl.textContent = prize.group || 'Management';

        const totalQty = parseInt(prize.quantity, 10) || 1;
        const drawnCount = parseInt(prize.drawn, 10) || 0;
        if (remoteDrawnBadgeEl) {
            remoteDrawnBadgeEl.textContent = `สุ่มแล้ว ${drawnCount}/${totalQty}`;
        }

        if (remotePrizeSelectEl && remotePrizeSelectEl.value !== prize.id) {
            remotePrizeSelectEl.value = prize.id;
        }

        // Sponsor image with loop-proof onerror and reload-prevention
        const sponsorName = prize.sponsorName || '';
        const avatarSrc = resolveSponsorAvatar(sponsorName, prize.sponsorPhoto);
        if (remoteSponsorImgEl) {
            if (remoteSponsorImgEl.getAttribute('data-src') !== avatarSrc) {
                remoteSponsorImgEl.setAttribute('data-src', avatarSrc);
                remoteSponsorImgEl.onerror = () => {
                    remoteSponsorImgEl.onerror = null;
                    remoteSponsorImgEl.src = 'images/logo@.png';
                    remoteSponsorImgEl.onerror = () => {
                        remoteSponsorImgEl.onerror = null;
                        remoteSponsorImgEl.style.display = 'none';
                    };
                };
                remoteSponsorImgEl.src = avatarSrc;
            }
        }

        // Check if prize has winner in winners list
        const winners = state.getWinners();
        const existingWinner = winners.find(w => w.prizeId === prize.id);
        if (existingWinner) {
            displayWinnerFeedback(existingWinner, prize);
        } else {
            displayEmptyWinnerFeedback(prize);
        }

        // Highlight matching card in executive grid
        if (executiveGridPickerEl) {
            const cards = executiveGridPickerEl.querySelectorAll('.exec-card-item');
            cards.forEach((c) => {
                if (c.getAttribute('data-prize-id') === prize.id) {
                    c.classList.add('active');
                } else {
                    c.classList.remove('active');
                }
            });
        }

        // Update spin button enabled / disabled state based on whether this prize is already drawn
        setSpinButtonState(isSpinning);

        // Update 5-digit manual reels visibility and state
        renderManualReelsUI(prize, existingWinner);
    }

    function updateEligibleCount() {
        const eligible = state.getEligibleParticipants();
        if (remoteEligibleCountEl) {
            remoteEligibleCountEl.textContent = eligible.length;
        }
    }

    function displayWinnerFeedback(winner, prize) {
        if (!winner) return;
        const p = prize || (currentPrizeIndex >= 0 ? prizes[currentPrizeIndex] : null);
        if (remoteWinnerSponsorLabelEl && p) {
            remoteWinnerSponsorLabelEl.innerHTML = `🎁 รางวัลของ: <strong>${p.sponsorName || 'ผู้บริหาร'}</strong>`;
        }
        if (remoteWinnerIdEl) {
            remoteWinnerIdEl.textContent = winner.empId || (winner.participant && winner.participant.id) || '-----';
        }
        if (remoteWinnerNameEl) {
            remoteWinnerNameEl.textContent = winner.empName || (winner.participant && winner.participant.name) || '-';
        }
        if (remoteWinnerDeptEl) {
            const dept = winner.department || (winner.participant && winner.participant.department) || '-';
            remoteWinnerDeptEl.textContent = `สังกัด: ${dept}`;
        }
        if (btnCancelWinnerEl) {
            btnCancelWinnerEl.disabled = false;
        }
    }

    function displayEmptyWinnerFeedback(prize) {
        const p = prize || (currentPrizeIndex >= 0 ? prizes[currentPrizeIndex] : null);
        if (remoteWinnerSponsorLabelEl && p) {
            remoteWinnerSponsorLabelEl.innerHTML = `🎁 รางวัลของ: <strong>${p.sponsorName || 'ผู้บริหาร'}</strong>`;
        }
        if (remoteWinnerIdEl) {
            remoteWinnerIdEl.textContent = '-----';
        }
        if (remoteWinnerNameEl) {
            remoteWinnerNameEl.textContent = 'ยังไม่มีการสุ่มผู้โชคดี';
        }
        if (remoteWinnerDeptEl) {
            remoteWinnerDeptEl.textContent = 'สังกัด: -';
        }
        if (btnCancelWinnerEl) {
            btnCancelWinnerEl.disabled = true;
        }
    }

    // ========================================================
    // REMOTE COMMAND SENDER
    // ========================================================
    function sendCommand(cmd, isUserAction = false) {
        // Haptic feedback & click audio for direct user interactions only
        if (isUserAction) {
            if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                try { navigator.vibrate(40); } catch (e) {}
            }
            if (sound && !isMuted && typeof sound.playClick === 'function') {
                try { sound.playClick(); } catch (e) {}
            }
        }

        const now = Date.now();
        if (isUserAction) {
            lastSentCmdTs = now;
        }

        const payload = {
            ...cmd,
            timestamp: now
        };

        if (rewardChannel) {
            try { rewardChannel.postMessage(payload); } catch (e) {}
        }

        // Cross-window storage fallback
        try {
            localStorage.setItem('oneretail_reward_remote_cmd', JSON.stringify(payload));
        } catch (e) {}

        // Cloud Firestore Sync (Cross-device iPad to stage server)
        if (window.FirebaseSync && typeof window.FirebaseSync.saveVoteSettings === 'function') {
            window.FirebaseSync.saveVoteSettings({
                remote_reward_cmd: payload
            }).catch(err => console.warn('[Remote] saveVoteSettings notice:', err));
        } else if (typeof firebase !== 'undefined' && firebase.firestore) {
            try {
                firebase.firestore().collection('oneretail_box').doc('config').set({
                    remote_reward_cmd: payload
                }, { merge: true }).catch(err => console.warn('[Remote] direct set notice:', err));
            } catch (e) {}
        }
    }

    function setSpinButtonState(spinning) {
        isSpinning = spinning;
        if (!btnRemoteSpinEl) return;

        const prize = (prizes && currentPrizeIndex >= 0) ? prizes[currentPrizeIndex] : null;
        const winners = state.getWinners();
        const existingWinner = prize ? winners.find(w => w.prizeId === prize.id) : null;
        const totalQty = prize ? (parseInt(prize.quantity, 10) || 1) : 1;
        const drawnCount = prize ? (parseInt(prize.drawn, 10) || 0) : 0;
        const isAlreadyDrawn = (drawnCount >= totalQty) || !!existingWinner;
        const sponsorName = prize ? (prize.sponsorName || 'ผู้บริหาร') : 'ผู้บริหาร';

        if (isSpinning) {
            btnRemoteSpinEl.disabled = true;
            btnRemoteSpinEl.className = 'btn-giant-spin spinning';
            if (isCurrentPrizeManual(prize)) {
                if (giantBtnIconEl) giantBtnIconEl.textContent = '🎰';
                if (giantBtnLabelEl) giantBtnLabelEl.textContent = 'กำลังหมุน (กดหยุดทีละหลัก)';
                if (giantBtnSubEl) giantBtnSubEl.textContent = 'STOP EACH DIGIT';
            } else {
                if (giantBtnIconEl) giantBtnIconEl.textContent = '🎲';
                if (giantBtnLabelEl) giantBtnLabelEl.textContent = 'กำลังสุ่มอัตโนมัติ...';
                if (giantBtnSubEl) giantBtnSubEl.textContent = 'SPINNING...';
            }
            if (btnCancelWinnerEl) btnCancelWinnerEl.disabled = true;
        } else if (isAlreadyDrawn) {
            btnRemoteSpinEl.disabled = true;
            btnRemoteSpinEl.className = 'btn-giant-spin disabled';
            if (giantBtnIconEl) giantBtnIconEl.textContent = '✓';
            if (giantBtnLabelEl) giantBtnLabelEl.textContent = 'สุ่มครบแล้ว';
            if (giantBtnSubEl) giantBtnSubEl.textContent = 'ALREADY DRAWN';
            if (btnCancelWinnerEl) btnCancelWinnerEl.disabled = false;
        } else {
            btnRemoteSpinEl.disabled = false;
            btnRemoteSpinEl.className = 'btn-giant-spin';
            if (giantBtnIconEl) giantBtnIconEl.textContent = '🎲';
            if (giantBtnLabelEl) giantBtnLabelEl.textContent = `เริ่มสุ่มรางวัล - ${sponsorName}`;
            if (giantBtnSubEl) giantBtnSubEl.textContent = 'START SPIN';
            if (btnCancelWinnerEl) btnCancelWinnerEl.disabled = true;
        }
    }

    // ========================================================
    // EVENT LISTENERS
    // ========================================================
    function setupEventListeners() {
        // Big Spin Action (Auto-spin mode)
        if (btnRemoteSpinEl) {
            btnRemoteSpinEl.addEventListener('click', () => {
                if (btnRemoteSpinEl.disabled || isSpinning) return;
                const prize = (prizes && currentPrizeIndex >= 0) ? prizes[currentPrizeIndex] : null;
                if (prize) {
                    const totalQty = parseInt(prize.quantity, 10) || 1;
                    const drawnCount = parseInt(prize.drawn, 10) || 0;
                    const winners = state.getWinners();
                    if (drawnCount >= totalQty || winners.some(w => w.prizeId === prize.id)) {
                        return;
                    }
                }
                sendCommand({ type: 'REMOTE_CMD_SPIN', isFast: false }, true);
                remoteStoppedDigits = [false, false, false, false, false];
                remoteRevealedDigits = [null, null, null, null, null];
                setSpinButtonState(true);
                renderManualReelsUI(prize, null);
            });
        }

        // Manual 5-Digit Stop Buttons (remote-reward.html)
        remoteStopBtnEls.forEach((btn, idx) => {
            if (!btn) return;
            btn.addEventListener('click', () => {
                if (!isSpinning || btn.disabled || remoteStoppedDigits[idx]) return;
                const prize = (prizes && currentPrizeIndex >= 0) ? prizes[currentPrizeIndex] : null;
                if (!isCurrentPrizeManual(prize)) return;

                // Optimistically lock button to prevent double-tap while waiting for stage confirmation
                btn.disabled = true;
                btn.className = 'btn-remote-stop-digit stopped-btn';
                btn.textContent = 'กำลังหยุด...';

                sendCommand({
                    type: 'REMOTE_CMD_STOP_DIGIT',
                    digitIndex: idx,
                    prizeId: prize ? prize.id : null
                }, true);
            });
        });

        // Quick Draw Action (if present)
        if (btnRemoteQuickDrawEl) {
            btnRemoteQuickDrawEl.addEventListener('click', () => {
                if (!isSpinning) {
                    sendCommand({ type: 'REMOTE_CMD_SPIN', isFast: true }, true);
                    setSpinButtonState(true);
                }
            });
        }

        // Reroll Action
        if (btnRemoteRerollEl) {
            btnRemoteRerollEl.addEventListener('click', () => {
                sendCommand({ type: 'REMOTE_CMD_REROLL' }, true);
                setSpinButtonState(true);
            });
        }

        // Sound Toggle
        if (btnRemoteToggleSoundEl) {
            btnRemoteToggleSoundEl.addEventListener('click', () => {
                isMuted = !isMuted;
                if (remoteSoundIconEl) remoteSoundIconEl.textContent = isMuted ? '🔇' : '🔊';
                sendCommand({ type: 'REMOTE_CMD_TOGGLE_SOUND' }, true);
            });
        }

        // Prize Prev & Next
        if (btnPrevPrizeEl) {
            btnPrevPrizeEl.addEventListener('click', () => {
                if (currentPrizeIndex > 0) {
                    selectPrizeIndex(currentPrizeIndex - 1);
                }
            });
        }

        if (btnNextPrizeEl) {
            btnNextPrizeEl.addEventListener('click', () => {
                if (currentPrizeIndex < prizes.length - 1) {
                    selectPrizeIndex(currentPrizeIndex + 1);
                }
            });
        }

        // Dropdown selector (fallback)
        if (remotePrizeSelectEl) {
            remotePrizeSelectEl.addEventListener('change', (e) => {
                const prizeId = e.target.value;
                const idx = prizes.findIndex(p => p.id === prizeId);
                if (idx !== -1) {
                    selectPrizeIndex(idx);
                }
            });
        }

        // Cancel Winner Action with Lightbox Modal
        if (btnCancelWinnerEl) {
            btnCancelWinnerEl.addEventListener('click', () => {
                if (btnCancelWinnerEl.disabled || isSpinning) return;
                const prize = (prizes && currentPrizeIndex >= 0) ? prizes[currentPrizeIndex] : null;
                if (!prize) return;
                const winners = state.getWinners();
                const existing = winners.find(w => w.prizeId === prize.id);
                if (!existing) return;

                const sponsorName = prize.sponsorName || 'ผู้บริหาร';
                const winnerName = existing.empName || (existing.participant && existing.participant.name) || '-';
                const empId = existing.empId || (existing.participant && existing.participant.id) || '-';
                const dept = existing.department || (existing.participant && existing.participant.department) || '-';

                if (modalCancelSponsorEl) modalCancelSponsorEl.textContent = `รางวัลของ: ${sponsorName}`;
                if (modalCancelEmpInfoEl) modalCancelEmpInfoEl.textContent = `${empId} - ${winnerName}`;
                if (modalCancelEmpDeptEl) modalCancelEmpDeptEl.textContent = `สังกัด: ${dept}`;

                if (cancelWinnerModalEl) cancelWinnerModalEl.style.display = 'flex';
            });
        }

        // Modal Close / Dismiss Actions
        const closeCancelModal = () => {
            if (cancelWinnerModalEl) cancelWinnerModalEl.style.display = 'none';
        };

        if (btnCloseCancelModalEl) {
            btnCloseCancelModalEl.addEventListener('click', closeCancelModal);
        }
        if (btnDismissCancelModalEl) {
            btnDismissCancelModalEl.addEventListener('click', closeCancelModal);
        }
        if (cancelWinnerModalEl) {
            cancelWinnerModalEl.addEventListener('click', (e) => {
                if (e.target === cancelWinnerModalEl) closeCancelModal();
            });
        }
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && cancelWinnerModalEl && cancelWinnerModalEl.style.display === 'flex') {
                closeCancelModal();
            }
        });

        // Modal Confirm Delete Action
        if (btnConfirmCancelWinnerEl) {
            btnConfirmCancelWinnerEl.addEventListener('click', () => {
                closeCancelModal();
                const prize = (prizes && currentPrizeIndex >= 0) ? prizes[currentPrizeIndex] : null;
                if (!prize) return;
                const winners = state.getWinners();
                const existing = winners.find(w => w.prizeId === prize.id);
                if (!existing) return;

                state.deleteWinner(existing.id);

                prizes = getVisiblePrizes();
                displayEmptyWinnerFeedback(prize);
                renderExecutiveGrid();
                updatePrizeDisplay();
                updateEligibleCount();

                sendCommand({
                    type: 'REMOTE_CMD_CANCEL_WINNER',
                    prizeId: prize.id,
                    winnerId: existing.id
                }, true);
            });
        }
    }

    // ========================================================
    // CHANNEL & STORAGE & CLOUD LISTENERS
    // ========================================================
    function setupChannelListeners() {
        let lastProcessedStageTs = Date.now() - 3000;

        const handleSyncMessage = (data) => {
            if (!data || !data.type) return;

            // Stale check: ignore old STAGE_SYNC produced before our last direct user command
            // (Allow MANUAL_DIGIT_STOPPED and WINNER_REVEALED through to avoid cross-device clock skew issues)
            if (data.type !== 'MANUAL_DIGIT_STOPPED' && data.type !== 'WINNER_REVEALED' &&
                data.timestamp && lastSentCmdTs > 0 && data.timestamp < lastSentCmdTs) {
                return;
            }

            // Timestamp deduplication
            if (data.timestamp) {
                if (data.timestamp <= lastProcessedStageTs) return;
                lastProcessedStageTs = Math.max(lastProcessedStageTs, data.timestamp);
            }

            if (data.type === 'STAGE_SYNC') {
                if (data.prize) {
                    prizes = getVisiblePrizes();
                    const idx = prizes.findIndex(p => p.id === data.prize.id);
                    if (idx !== -1) {
                        currentPrizeIndex = idx;
                    }
                }
                setSpinButtonState(!!data.isSpinning);
                if (data.manualState) {
                    applyManualStateFromStage(data.manualState);
                }
                renderExecutiveGrid();
                updatePrizeDisplay();
                if (data.winner) {
                    displayWinnerFeedback(data.winner, data.prize);
                }
                if (typeof data.eligibleCount === 'number' && remoteEligibleCountEl) {
                    remoteEligibleCountEl.textContent = data.eligibleCount;
                }
                if (connStatusTextEl) {
                    connStatusTextEl.textContent = 'เชื่อมต่อกับเวทีสุ่มรางวัลแล้ว (Cloud)';
                }
            } else if (data.type === 'MANUAL_DIGIT_STOPPED') {
                if (data.prize) {
                    const idx = prizes.findIndex(p => p.id === data.prize.id);
                    if (idx !== -1) currentPrizeIndex = idx;
                }
                if (typeof data.isSpinning === 'boolean') {
                    setSpinButtonState(data.isSpinning);
                }
                if (data.manualState) {
                    applyManualStateFromStage(data.manualState);
                }
            } else if (data.type === 'WINNER_REVEALED') {
                stopRemoteManualAnimation();
                setSpinButtonState(false);
                prizes = getVisiblePrizes();
                if (data.prize) {
                    const idx = prizes.findIndex(p => p.id === data.prize.id);
                    if (idx !== -1) currentPrizeIndex = idx;
                }
                renderExecutiveGrid();
                updatePrizeDisplay();
                updateEligibleCount();
                if (data.winner) {
                    displayWinnerFeedback(data.winner, data.prize);
                    renderManualReelsUI(prizes[currentPrizeIndex] || data.prize, data.winner);
                }
            } else if (data.type === 'WINNERS_UPDATED' || data.type === 'PRIZES_UPDATED' || data.type === 'WINNER_CANCELLED' || data.type === 'REROLL_TRIGGERED') {
                prizes = getVisiblePrizes();
                populatePrizeDropdown();
                renderExecutiveGrid();
                updatePrizeDisplay();
                updateEligibleCount();
            }
        };

        if (rewardChannel) {
            rewardChannel.onmessage = (event) => handleSyncMessage(event.data);
        }

        window.addEventListener('storage', (e) => {
            if (e.key === 'oneretail_reward_sync_state' && e.newValue) {
                try {
                    const parsed = JSON.parse(e.newValue);
                    handleSyncMessage(parsed);
                } catch (err) {}
            } else if (e.key === 'oneretail_member') {
                updateEligibleCount();
            } else if (e.key === 'oneretail_winners' || e.key === 'oneretail_reward') {
                prizes = getVisiblePrizes();
                populatePrizeDropdown();
                renderExecutiveGrid();
                updatePrizeDisplay();
                updateEligibleCount();
            }
        });

        // Cloud Firestore Realtime Sync (cross-device iPad <-> Stage PC)
        if (window.FirebaseSync && typeof window.FirebaseSync.fetchVoteSettingsFromCloud === 'function') {
            window.FirebaseSync.fetchVoteSettingsFromCloud().then(() => {
                updateEligibleCount();
            }).catch(() => {});
        }
        if (window.FirebaseSync && typeof window.FirebaseSync.subscribe === 'function') {
            window.FirebaseSync.subscribe((event) => {
                if (!event) return;
                if (event.type === 'VOTE_SETTINGS_UPDATED') {
                    if (event.data && event.data.stage_reward_state) {
                        handleSyncMessage(event.data.stage_reward_state);
                    }
                    updateEligibleCount();
                } else if (event.type === 'MEMBERS_UPDATED') {
                    updateEligibleCount();
                } else if (event.type === 'PRIZES_UPDATED' || event.type === 'WINNERS_UPDATED') {
                    prizes = getVisiblePrizes();
                    populatePrizeDropdown();
                    renderExecutiveGrid();
                    updatePrizeDisplay();
                    updateEligibleCount();
                }
            });
        } else if (typeof firebase !== 'undefined' && firebase.firestore) {
            try {
                firebase.firestore().collection('oneretail_box').doc('config').onSnapshot(doc => {
                    if (doc && doc.exists) {
                        const d = doc.data();
                        if (d && d.stage_reward_state) {
                            handleSyncMessage(d.stage_reward_state);
                        }
                    }
                }, () => {});
            } catch (e) {}
        }
    }

    // Run on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
