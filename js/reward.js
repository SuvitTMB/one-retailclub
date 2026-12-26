/**
 * REWARD STAGE CONTROLLER (reward.html)
 * High-Energy Lucky Draw Game Show Stage - Image 3
 */

(function () {
    'use strict';

    // State & Sound dependencies
    const state = window.state || new StateManager();
    const sound = window.sound || window.soundEffects || null;
    const confetti = window.confetti || window.confettiSystem || null;

    // BroadcastChannel for instant stage & remote sync
    const rewardChannel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('oneretail_reward_channel') : null;

    // Stage State
    let currentPrize = null;
    let isSpinning = false;
    let spinInterval = null;
    let spinTimeout = null;
    let isMuted = false;
    let isFastMode = false;

    // Manual Digit Draw State (drawMode === 'manual_digit')
    let manualTargetWinner = null;
    let manualTargetDigits = ['0', '0', '0', '0', '0'];
    let manualStoppedDigits = [false, false, false, false, false];
    let manualEligiblePool = [];
    let isAutoRevealingRemaining = false;

    // DOM Elements
    const stageGroupIndicatorEl = document.getElementById('stageGroupIndicator');
    const currentGroupTagEl = document.getElementById('currentGroupTag');
    const eligibleCountTagEl = document.getElementById('eligibleCountTag');
    const soundToggleBtnEl = document.getElementById('soundToggleBtn');
    const soundIconEl = document.getElementById('soundIcon');
    const fullscreenToggleBtnEl = document.getElementById('fullscreenToggleBtn');
    const btnOpenQrModalEl = document.getElementById('btnOpenQrModal');
    const qrModalEl = document.getElementById('qrModal');
    const closeQrModalBtnEl = document.getElementById('closeQrModalBtn');

    // Reroll Lightbox Modal Elements
    const rerollModalEl = document.getElementById('rerollModal');
    const closeRerollModalBtnEl = document.getElementById('closeRerollModalBtn');
    const btnCancelRerollModalEl = document.getElementById('btnCancelRerollModal');
    const btnConfirmRerollModalEl = document.getElementById('btnConfirmRerollModal');
    const rerollModalWinnerNameEl = document.getElementById('rerollModalWinnerName');
    const rerollModalEmpIdEl = document.getElementById('rerollModalEmpId');
    const rerollModalPrizeNameEl = document.getElementById('rerollModalPrizeName');

    // System Alert Lightbox Modal Elements
    const alertModalEl = document.getElementById('alertModal');
    const alertModalTitleEl = document.getElementById('alertModalTitle');
    const alertModalIconEl = document.getElementById('alertModalIcon');
    const alertModalIconLargeEl = document.getElementById('alertModalIconLarge');
    const alertModalMessageEl = document.getElementById('alertModalMessage');
    const closeAlertModalBtnEl = document.getElementById('closeAlertModalBtn');
    const btnConfirmAlertModalEl = document.getElementById('btnConfirmAlertModal');
    let alertCloseCallback = null;

    // Matched Candidates Lightbox Modal Elements
    const matchedCandidatesModalEl = document.getElementById('matchedCandidatesModal');
    const matchedCandidatesModalTitleEl = document.getElementById('matchedCandidatesModalTitle');
    const matchedPatternBarEl = document.getElementById('matchedPatternBar');
    const matchedCandidatesTableBodyEl = document.getElementById('matchedCandidatesTableBody');
    const closeMatchedCandidatesModalBtnEl = document.getElementById('closeMatchedCandidatesModalBtn');
    const btnCloseMatchedCandidatesFooterEl = document.getElementById('btnCloseMatchedCandidatesFooter');

    // Stage Sponsor Showcase Elements
    const sponsorAvatarImgEl = document.getElementById('sponsorAvatarImg');
    const sponsorAvatarFallbackEl = document.getElementById('sponsorAvatarFallback');
    const sponsorNameTextEl = document.getElementById('sponsorNameText');
    const sponsorPositionTextEl = document.getElementById('sponsorPositionText');

    // Stage Draw Card Elements
    const cardGroupBadgeEl = document.getElementById('cardGroupBadge');
    const cardPrizeTitleEl = document.getElementById('cardPrizeTitle');
    const cardPrizeSubtitleEl = document.getElementById('cardPrizeSubtitle');
    const slotFieldIconEl = document.getElementById('slotFieldIcon');
    const slotFieldTitleEl = document.getElementById('slotFieldTitle');
    const slotDigitsContainerEl = document.getElementById('slotDigitsContainer');
    const manualSlotContainerEl = document.getElementById('manualSlotContainer');
    const digitEls = [
        document.getElementById('d0'),
        document.getElementById('d1'),
        document.getElementById('d2'),
        document.getElementById('d3'),
        document.getElementById('d4')
    ];
    const manualDigitEls = [
        document.getElementById('md0'),
        document.getElementById('md1'),
        document.getElementById('md2'),
        document.getElementById('md3'),
        document.getElementById('md4')
    ];
    const manualDrumEls = [
        document.getElementById('mDrum0'),
        document.getElementById('mDrum1'),
        document.getElementById('mDrum2'),
        document.getElementById('mDrum3'),
        document.getElementById('mDrum4')
    ];
    const manualStopBtnEls = [
        document.getElementById('btnStopDigit0'),
        document.getElementById('btnStopDigit1'),
        document.getElementById('btnStopDigit2'),
        document.getElementById('btnStopDigit3'),
        document.getElementById('btnStopDigit4')
    ];

    function getVisiblePrizes() {
        return state.getPrizes().filter(p => p && p.visible !== false);
    }

    function isMultiPrize(prizeObj) {
        const p = prizeObj || currentPrize;
        return !!p && (parseInt(p.quantity, 10) || 1) > 1;
    }

    function isManualDigitMode(prizeObj) {
        const p = prizeObj || currentPrize;
        if (isMultiPrize(p)) return false;
        return !!(p && p.drawMode === 'manual_digit');
    }

    function renderMultiWinnersPanel(prizeObj, winnersForPrize) {
        if (!multiWinnersPanelEl || !multiWinnersListEl) return;
        const p = prizeObj || currentPrize;
        const totalQty = p ? (parseInt(p.quantity, 10) || 1) : 1;

        if (totalQty <= 1) {
            multiWinnersPanelEl.style.display = 'none';
            multiWinnersListEl.innerHTML = '';
            return;
        }

        const list = Array.isArray(winnersForPrize)
            ? winnersForPrize.slice().reverse() // oldest first (#1, #2, #3...)
            : state.getWinners().filter(w => p && w.prizeId === p.id).reverse();

        multiWinnersPanelEl.style.display = 'block';
        if (multiWinnersHeaderTitleEl) {
            multiWinnersHeaderTitleEl.textContent = `🏆 รายชื่อผู้ได้รับรางวัล (${list.length}/${totalQty} คน)`;
        }

        const rows = [];
        for (let i = 0; i < totalQty; i++) {
            const w = list[i];
            if (w) {
                const empId = String(w.empId || (w.participant && w.participant.id) || '').padStart(5, '0');
                const empName = w.empName || (w.participant && w.participant.name) || '-';
                const dept = w.department || (w.participant && w.participant.department) || '-';
                rows.push(`
                    <div class="multi-winner-row won">
                        <span class="multi-winner-num">#${i + 1}</span>
                        <span class="multi-winner-empid">${empId}</span>
                        <span class="multi-winner-name">${empName}</span>
                        <span class="multi-winner-dept">${dept}</span>
                    </div>
                `);
            } else {
                rows.push(`
                    <div class="multi-winner-row pending">
                        <span class="multi-winner-num">#${i + 1}</span>
                        <span class="multi-winner-pending-text">รอลุ้นผู้โชคดีท่านที่ ${i + 1}...</span>
                    </div>
                `);
            }
        }
        multiWinnersListEl.innerHTML = rows.join('');
    }

    function resetSlotFieldHeader() {
        if (slotFieldIconEl) slotFieldIconEl.textContent = '🏷️';
        if (slotFieldTitleEl) {
            slotFieldTitleEl.classList.remove('manual-match-counter');
            slotFieldTitleEl.textContent = 'รหัสพนักงาน';
        }
    }

    function getManualMatchingCandidates() {
        const pool = (manualEligiblePool && manualEligiblePool.length > 0)
            ? manualEligiblePool
            : state.getEligibleParticipants();

        return pool.filter(emp => {
            const empId = String(emp.EmployeeID || emp.id || '').trim().padStart(5, '0');
            for (let i = 0; i < 5; i++) {
                if (manualStoppedDigits[i] && empId[i] !== manualTargetDigits[i]) {
                    return false;
                }
            }
            return true;
        });
    }

    function countManualMatchingCandidates() {
        return getManualMatchingCandidates().length;
    }

    function openMatchedCandidatesModal() {
        if (!matchedCandidatesModalEl) return;
        const candidates = getManualMatchingCandidates();

        if (matchedCandidatesModalTitleEl) {
            matchedCandidatesModalTitleEl.textContent = `รายชื่อผู้ที่มีสิทธิ์ได้รับรางวัล (${candidates.length} คน)`;
        }

        if (matchedPatternBarEl) {
            const pillsHtml = [0, 1, 2, 3, 4].map(i => {
                const locked = !!manualStoppedDigits[i];
                const val = locked ? (manualTargetDigits[i] || '0') : '?';
                return `<span class="pattern-digit-pill ${locked ? 'locked' : 'open'}" title="หลักที่ ${i + 1}">${val}</span>`;
            }).join('');
            matchedPatternBarEl.innerHTML = `<span class="pattern-bar-label">เงื่อนไขรหัสปัจจุบัน:</span><div class="pattern-digits-group">${pillsHtml}</div>`;
        }

        if (matchedCandidatesTableBodyEl) {
            if (candidates.length === 0) {
                matchedCandidatesTableBodyEl.innerHTML = `<tr><td colspan="4" class="matched-empty-row">ไม่พบรายชื่อผู้มีสิทธิ์ที่ตรงกับเงื่อนไข</td></tr>`;
            } else {
                matchedCandidatesTableBodyEl.innerHTML = candidates.map((emp, idx) => {
                    const empId = String(emp.EmployeeID || emp.id || '').trim().padStart(5, '0');
                    const empName = emp.EmpName || emp.name || '-';
                    const dept = emp.Group || emp.department || '-';
                    const formattedId = empId.split('').map((ch, pos) => (
                        manualStoppedDigits[pos]
                            ? `<span class="emp-digit-match">${ch}</span>`
                            : `<span class="emp-digit-hidden-box" title="ยังไม่เปิด"></span>`
                    )).join('');

                    return `
                        <tr>
                            <td style="text-align: center; color: #94a3b8;">${idx + 1}</td>
                            <td style="text-align: center;"><span class="matched-empid-code">${formattedId}</span></td>
                            <td class="matched-emp-name">${empName}</td>
                            <td class="matched-emp-dept">${dept}</td>
                        </tr>
                    `;
                }).join('');
            }
        }

        matchedCandidatesModalEl.style.display = 'flex';
        if (sound && !isMuted && typeof sound.playClick === 'function') {
            sound.playClick();
        }
    }

    function closeMatchedCandidatesModal() {
        if (matchedCandidatesModalEl) {
            matchedCandidatesModalEl.style.display = 'none';
        }
        if (sound && !isMuted && typeof sound.playClick === 'function') {
            sound.playClick();
        }
    }

    function updateManualMatchHeader() {
        if (!isManualDigitMode() && !isMultiPrize()) {
            resetSlotFieldHeader();
            return;
        }
        const stoppedCount = manualStoppedDigits.filter(Boolean).length;
        if (stoppedCount === 0) {
            resetSlotFieldHeader();
            return;
        }
        const matchedCount = countManualMatchingCandidates();
        if (slotFieldIconEl) slotFieldIconEl.textContent = '🎯';
        if (slotFieldTitleEl) {
            slotFieldTitleEl.classList.add('manual-match-counter');
            slotFieldTitleEl.innerHTML = `ผู้ที่จะได้รับรางวัล <button type="button" class="match-count-num match-count-btn" id="btnShowMatchedCandidates" title="คลิกเพื่อดูรายชื่อผู้ที่มีสิทธิ์ได้รับรางวัล">${matchedCount}</button> คน`;
            const btnShow = document.getElementById('btnShowMatchedCandidates');
            if (btnShow) {
                btnShow.addEventListener('click', openMatchedCandidatesModal);
            }
        }
    }

    function applyDrawModeUI(prizeObj) {
        const manual = isManualDigitMode(prizeObj);
        if (slotDigitsContainerEl) {
            slotDigitsContainerEl.style.display = manual ? 'none' : 'flex';
        }
        if (manualSlotContainerEl) {
            manualSlotContainerEl.style.display = manual ? 'grid' : 'none';
        }
        if (!manual) {
            resetSlotFieldHeader();
        }
    }

    function getManualStatePayload() {
        return {
            active: isManualDigitMode(),
            stoppedDigits: [...manualStoppedDigits],
            revealedDigits: manualStoppedDigits.map((stopped, i) => stopped ? (manualTargetDigits[i] || '0') : null)
        };
    }
    const winnerNameBoxEl = document.getElementById('winnerNameBox');
    const winnerNameTextEl = document.getElementById('winnerNameText');
    const winnerMetaPillEl = document.getElementById('winnerMetaPill');
    const winnerMetaDeptEl = document.getElementById('winnerMetaDept');
    const winnerMetaTimeEl = document.getElementById('winnerMetaTime');
    const multiWinnersPanelEl = document.getElementById('multiWinnersPanel');
    const multiWinnersHeaderTitleEl = document.getElementById('multiWinnersHeaderTitle');
    const multiWinnersListEl = document.getElementById('multiWinnersList');

    // Buttons
    const spinActionBtnEl = document.getElementById('spinActionBtn');
    const spinBtnIconEl = document.getElementById('spinBtnIcon');
    const spinBtnTextEl = document.getElementById('spinBtnText');
    const rerollActionBtnEl = document.getElementById('rerollActionBtn');
    const cardActionBarEl = document.getElementById('cardActionBar');
    const btnCardRerollTopEl = document.getElementById('btnCardRerollTop');
    const btnTopRerollEl = document.getElementById('btnTopReroll');
    const fastDrawModeCheckboxEl = document.getElementById('fastDrawModeCheckbox');

    // Bottom Carousel Elements
    const carouselGroupTitleEl = document.getElementById('carouselGroupTitle');
    const carouselCountBadgeEl = document.getElementById('carouselCountBadge');
    const prizeCarouselStripEl = document.getElementById('prizeCarouselStrip');
    const carouselScrollWrapperEl = document.getElementById('carouselScrollWrapper');

    // ========================================================
    // INITIALIZATION
    // ========================================================
    function init() {
        // Load initial prize
        const prizes = getVisiblePrizes();
        if (prizes.length === 0) return;

        // Check URL param or stored current prize
        const urlParams = new URLSearchParams(window.location.search);
        const queryPrizeId = urlParams.get('prizeId');
        if (queryPrizeId) {
            currentPrize = prizes.find(p => p.id === queryPrizeId) || prizes[0];
        } else {
            currentPrize = state.getCurrentPrize() || prizes[0];
        }

        renderCarousel();
        loadPrizeToStage(currentPrize);
        updateEligibleCount();
        setupEventListeners();
        setupRemoteListeners();
        syncStageStateToRemote();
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
        if (name.includes('ผู้บริหาร')) return 'images/logo@2.png';
        return 'images/person.png';
    }

    // ========================================================
    // STAGE RENDERING
    // ========================================================
    function loadPrizeToStage(prize) {
        if (!prize) return;
        currentPrize = prize;
        state.setCurrentPrize(prize.id);

        const prizes = getVisiblePrizes();
        const prizeIndex = prizes.findIndex(p => p.id === prize.id) + 1;
        const totalPrizes = prizes.length;

        // 1. Header indicators
        if (stageGroupIndicatorEl) {
            stageGroupIndicatorEl.textContent = `${prize.group || 'Management'} (${prizeIndex}/${totalPrizes})`;
        }
        if (currentGroupTagEl) {
            currentGroupTagEl.textContent = `🏷️ ${prize.group || 'Management'}`;
        }
        if (carouselGroupTitleEl) {
            carouselGroupTitleEl.textContent = `รายการของรางวัลในกลุ่ม ${prize.group || 'Management'}`;
        }
        if (carouselCountBadgeEl) {
            carouselCountBadgeEl.textContent = `${totalPrizes} รายการ`;
        }

        // 2. Left Sponsor Showcase
        const sponsorName = prize.sponsorName || 'ผู้บริหาร';
        if (sponsorNameTextEl) sponsorNameTextEl.textContent = sponsorName;
        if (sponsorPositionTextEl) {
            const pos = String(prize.sponsorPosition || '').trim();
            if (pos) {
                sponsorPositionTextEl.textContent = pos;
                sponsorPositionTextEl.style.display = 'inline-block';
            } else {
                sponsorPositionTextEl.textContent = '';
                sponsorPositionTextEl.style.display = 'none';
            }
        }

        // Avatar logic: Resolve real image path with loop-proof fallback
        const avatarSrc = resolveSponsorAvatar(sponsorName, prize.sponsorPhoto);

        if (sponsorAvatarImgEl) {
            if (sponsorAvatarImgEl.getAttribute('data-src') !== avatarSrc) {
                sponsorAvatarImgEl.setAttribute('data-src', avatarSrc);
                sponsorAvatarImgEl.onerror = () => {
                    sponsorAvatarImgEl.onerror = null;
                    sponsorAvatarImgEl.style.display = 'none';
                    if (sponsorAvatarFallbackEl) {
                        sponsorAvatarFallbackEl.textContent = sponsorName.replace(/^(พี่|คุณ)/, '').slice(0, 2) || 'ผบ';
                        sponsorAvatarFallbackEl.style.display = 'flex';
                    }
                };
                sponsorAvatarImgEl.src = avatarSrc;
            }
            sponsorAvatarImgEl.style.display = 'block';
            if (sponsorAvatarFallbackEl) sponsorAvatarFallbackEl.style.display = 'none';
        } else if (sponsorAvatarFallbackEl) {
            sponsorAvatarFallbackEl.textContent = sponsorName.replace(/^(พี่|คุณ)/, '').slice(0, 2) || 'ผบ';
            sponsorAvatarFallbackEl.style.display = 'flex';
        }

        // 3. Right Draw Card Info
        if (cardGroupBadgeEl) cardGroupBadgeEl.textContent = (prize.group || 'MANAGEMENT').toUpperCase();
        if (cardPrizeTitleEl) cardPrizeTitleEl.textContent = prize.title || 'Lucky Draw';

        const totalQty = parseInt(prize.quantity, 10) || 1;
        const drawnCount = parseInt(prize.drawn, 10) || 0;
        const isFull = drawnCount >= totalQty;

        if (cardPrizeSubtitleEl) {
            cardPrizeSubtitleEl.textContent = isFull
                ? `จำนวนทั้งหมด ${totalQty} รางวัล • สุ่มครบแล้ว (${drawnCount}/${totalQty})`
                : `จำนวนทั้งหมด ${totalQty} รางวัล • ยังไม่สุ่ม (${drawnCount}/${totalQty})`;
        }

        // Check if prize already has winners
        const winners = state.getWinners();
        const prizeWinners = winners.filter(w => w.prizeId === prize.id);
        const existingWinner = prizeWinners[0] || null;

        // Toggle normal vs manual 5-digit reel display & multi-winner panel
        applyDrawModeUI(prize);
        renderMultiWinnersPanel(prize, prizeWinners);

        if (existingWinner && isFull) {
            // Display already won info
            resetSlotFieldHeader();
            displayWinnerData(existingWinner);
            setButtonStateCompleted(drawnCount, totalQty);
            // Hide bottom buttons when drawn
            if (spinActionBtnEl) spinActionBtnEl.style.display = 'none';
            if (rerollActionBtnEl) rerollActionBtnEl.style.display = 'none';
            if (cardActionBarEl) cardActionBarEl.style.display = 'none';
            // Show top-right reroll icon
            if (btnCardRerollTopEl) btnCardRerollTopEl.style.display = 'inline-flex';
            if (btnTopRerollEl) btnTopRerollEl.style.display = 'inline-flex';
        } else {
            // Idle ready state
            resetSlotDisplay();
            renderMultiWinnersPanel(prize, prizeWinners);
            setButtonStateReady();
            if (cardActionBarEl) cardActionBarEl.style.display = 'flex';
            if (spinActionBtnEl) spinActionBtnEl.style.display = 'inline-flex';
            if (rerollActionBtnEl) rerollActionBtnEl.style.display = 'none';
            if (btnCardRerollTopEl) btnCardRerollTopEl.style.display = 'none';
            if (btnTopRerollEl) btnTopRerollEl.style.display = 'none';
        }

        // 4. Update active card in bottom carousel
        highlightCarouselCard(prize.id);
        updateEligibleCount();
        syncStageStateToRemote();
    }

    function renderCarousel() {
        if (!prizeCarouselStripEl) return;
        const prizes = getVisiblePrizes();
        const winners = state.getWinners();
        const wonPrizeIds = new Set(winners.map(w => w.prizeId));

        const existingCards = prizeCarouselStripEl.querySelectorAll('.prize-card-item');
        // In-place update to prevent flicker if cards already rendered
        if (existingCards.length === prizes.length) {
            existingCards.forEach((card, idx) => {
                const p = prizes[idx];
                if (!p) return;
                const totalQty = parseInt(p.quantity, 10) || 1;
                const drawnCount = parseInt(p.drawn, 10) || 0;
                const remainingQty = Math.max(0, totalQty - drawnCount);
                const isSelected = currentPrize && currentPrize.id === p.id;
                const isDrawn = (drawnCount >= totalQty) || (totalQty === 1 && wonPrizeIds.has(p.id));
                const isExhausted = remainingQty === 0 || isDrawn;

                if (isSelected) card.classList.add('active');
                else card.classList.remove('active');

                if (isExhausted) card.classList.add('drawn');
                else card.classList.remove('drawn');

                const qtyEl = card.querySelector('.prize-card-qty-badge');
                if (qtyEl) {
                    if (isExhausted) {
                        qtyEl.style.display = 'none';
                    } else {
                        qtyEl.style.display = 'inline-flex';
                        qtyEl.className = 'prize-card-qty-badge available';
                        qtyEl.textContent = String(remainingQty);
                        qtyEl.title = `คงเหลือ ${remainingQty} / ${totalQty} รางวัล`;
                    }
                }

                const statusEl = card.querySelector('.prize-card-status-pill');
                if (statusEl) {
                    statusEl.className = `prize-card-status-pill ${isExhausted ? 'drawn' : 'waiting'}`;
                    statusEl.textContent = isExhausted ? '✓ สุ่มแล้ว' : 'รอลุ้น';
                }
            });
            return;
        }

        prizeCarouselStripEl.innerHTML = prizes.map(p => {
            const totalQty = parseInt(p.quantity, 10) || 1;
            const drawnCount = parseInt(p.drawn, 10) || 0;
            const remainingQty = Math.max(0, totalQty - drawnCount);
            const isDrawn = (drawnCount >= totalQty) || (totalQty === 1 && wonPrizeIds.has(p.id));
            const isExhausted = remainingQty === 0 || isDrawn;
            const sponsorName = p.sponsorName || 'ผู้บริหาร';

            const avatarSrc = resolveSponsorAvatar(sponsorName, p.sponsorPhoto);

            return `
                <div class="prize-card-item ${currentPrize && currentPrize.id === p.id ? 'active' : ''} ${isExhausted ? 'drawn' : ''}" 
                     data-prize-id="${p.id}" 
                     title="${sponsorName}"
                     onclick="window.selectPrize('${p.id}')">
                    <span class="prize-card-qty-badge available" style="${isExhausted ? 'display: none;' : ''}" title="คงเหลือ ${remainingQty} / ${totalQty} รางวัล">${remainingQty}</span>
                    <img src="${avatarSrc}" 
                         class="prize-card-avatar" 
                         alt="${sponsorName}"
                         loading="lazy"
                         onerror="this.onerror=null; this.src='images/person.png'; this.onerror=function(){this.onerror=null; this.style.display='none';};">
                    <div class="prize-card-status-pill ${isExhausted ? 'drawn' : 'waiting'}">
                        ${isExhausted ? '✓ สุ่มแล้ว' : 'รอลุ้น'}
                    </div>
                </div>
            `;
        }).join('');
    }

    function highlightCarouselCard(prizeId) {
        if (!prizeCarouselStripEl) return;
        const cards = prizeCarouselStripEl.querySelectorAll('.prize-card-item');
        cards.forEach(c => {
            if (c.getAttribute('data-prize-id') === prizeId) {
                c.classList.add('active');
                c.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
            } else {
                c.classList.remove('active');
            }
        });
    }

    window.selectPrize = function (prizeId) {
        if (isSpinning) return;
        const prizes = getVisiblePrizes();
        const target = prizes.find(p => p.id === prizeId);
        if (target) {
            if (sound && !isMuted) sound.playClick();
            loadPrizeToStage(target);
        }
    };

    function updateEligibleCount() {
        const eligible = state.getEligibleParticipants();
        if (eligibleCountTagEl) {
            eligibleCountTagEl.textContent = `ผู้มีสิทธิ์: ${eligible.length} คน`;
        }
    }

    function displayWinnerData(winner) {
        const empId = String(winner.empId || (winner.participant && winner.participant.id) || '').padStart(5, '0');
        for (let i = 0; i < 5; i++) {
            const ch = empId[i] || '0';
            if (digitEls[i]) {
                digitEls[i].textContent = ch;
                if (digitEls[i].parentElement) {
                    digitEls[i].parentElement.classList.remove('rolling');
                    digitEls[i].parentElement.classList.add('stopped');
                }
            }
            if (manualDigitEls[i]) manualDigitEls[i].textContent = ch;
            if (manualDrumEls[i]) {
                manualDrumEls[i].classList.remove('rolling');
                manualDrumEls[i].classList.add('stopped');
            }
            if (manualStopBtnEls[i]) {
                manualStopBtnEls[i].disabled = true;
                manualStopBtnEls[i].className = 'btn-manual-stop';
                manualStopBtnEls[i].textContent = 'หยุด';
            }
        }

        const empName = winner.empName || (winner.participant && winner.participant.name) || '-';
        if (winnerNameTextEl) winnerNameTextEl.textContent = empName;
        if (winnerNameBoxEl) winnerNameBoxEl.classList.add('celebrate');

        if (winnerMetaPillEl) {
            winnerMetaPillEl.style.display = 'flex';
            const dept = winner.department || (winner.participant && winner.participant.department) || 'QC';
            if (winnerMetaDeptEl) winnerMetaDeptEl.textContent = `สังกัด: ${dept}`;
            if (winnerMetaTimeEl) {
                const timeStr = winner.wonAt ? new Date(winner.wonAt).toISOString().replace('T', ' ').slice(0, 19) : '';
                winnerMetaTimeEl.textContent = `เวลาสุ่ม: ${timeStr}`;
            }
        }
    }

    function resetSlotDisplay() {
        manualTargetWinner = null;
        manualTargetDigits = ['0', '0', '0', '0', '0'];
        manualStoppedDigits = [false, false, false, false, false];
        manualEligiblePool = [];
        isAutoRevealingRemaining = false;
        resetSlotFieldHeader();
        for (let i = 0; i < 5; i++) {
            if (digitEls[i]) {
                digitEls[i].textContent = '0';
                if (digitEls[i].parentElement) {
                    digitEls[i].parentElement.classList.remove('rolling', 'stopped');
                }
            }
            if (manualDigitEls[i]) manualDigitEls[i].textContent = '0';
            if (manualDrumEls[i]) {
                manualDrumEls[i].classList.remove('rolling', 'stopped');
            }
            if (manualStopBtnEls[i]) {
                manualStopBtnEls[i].disabled = true;
                manualStopBtnEls[i].className = 'btn-manual-stop';
                manualStopBtnEls[i].textContent = 'หยุด';
            }
        }
        if (winnerNameTextEl) winnerNameTextEl.textContent = '---- รอลุ้นผู้โชคดี ----';
        if (winnerNameBoxEl) winnerNameBoxEl.classList.remove('celebrate');
        if (winnerMetaPillEl) winnerMetaPillEl.style.display = 'none';
        if (cardActionBarEl) cardActionBarEl.style.display = 'flex';
        if (spinActionBtnEl) spinActionBtnEl.style.display = 'inline-flex';
        if (rerollActionBtnEl) rerollActionBtnEl.style.display = 'none';
        if (btnCardRerollTopEl) btnCardRerollTopEl.style.display = 'none';
        if (btnTopRerollEl) btnTopRerollEl.style.display = 'none';
    }

    function setButtonStateReady() {
        if (!spinActionBtnEl) return;
        spinActionBtnEl.className = 'btn-spin-action';
        if (spinBtnIconEl) spinBtnIconEl.textContent = '🎲';
        const sponsor = currentPrize ? (currentPrize.sponsorName || 'ผู้บริหาร') : '';
        const totalQty = currentPrize ? (parseInt(currentPrize.quantity, 10) || 1) : 1;
        const drawnCount = currentPrize ? (parseInt(currentPrize.drawn, 10) || 0) : 0;
        const remainingQty = Math.max(1, totalQty - drawnCount);
        if (spinBtnTextEl) {
            if (totalQty > 1) {
                spinBtnTextEl.textContent = sponsor
                    ? `เริ่มสุ่มรางวัล (${remainingQty} รางวัล) - ${sponsor}`
                    : `เริ่มสุ่มรางวัล (${remainingQty} รางวัล)`;
            } else {
                spinBtnTextEl.textContent = sponsor ? `เริ่มสุ่มรางวัล - ${sponsor}` : 'เริ่มสุ่มรางวัล (START SPIN)';
            }
        }
    }

    function setButtonStateSpinning() {
        if (!spinActionBtnEl) return;
        spinActionBtnEl.className = 'btn-spin-action spinning';
        if (spinBtnIconEl) spinBtnIconEl.textContent = '🎲';
        if (spinBtnTextEl) spinBtnTextEl.textContent = 'กำลังหมุนสุ่มรางวัล... (SPINNING)';
    }

    function setButtonStateCompleted(drawn, total) {
        if (!spinActionBtnEl) return;
        spinActionBtnEl.className = 'btn-spin-action completed';
        if (spinBtnIconEl) spinBtnIconEl.textContent = '✓';
        if (spinBtnTextEl) spinBtnTextEl.textContent = `สุ่มครบแล้ว (${drawn}/${total})`;
    }

    // ========================================================
    // SYSTEM ALERT LIGHTBOX MODAL (REPLACES BROWSER ALERT)
    // ========================================================
    function showRewardAlert(message, options = {}) {
        const title = options.title || 'แจ้งเตือนระบบ';
        const icon = options.icon || '⚠️';
        alertCloseCallback = typeof options.onClose === 'function' ? options.onClose : null;

        if (alertModalTitleEl) alertModalTitleEl.textContent = title;
        if (alertModalIconEl) alertModalIconEl.textContent = icon;
        if (alertModalIconLargeEl) alertModalIconLargeEl.textContent = icon;
        if (alertModalMessageEl) alertModalMessageEl.textContent = message || '';

        if (alertModalEl) {
            alertModalEl.style.display = 'flex';
        }
        if (sound && !isMuted) {
            if (typeof sound.playClick === 'function') sound.playClick();
        }
    }

    function closeAlertModal() {
        if (alertModalEl) {
            alertModalEl.style.display = 'none';
        }
        if (alertCloseCallback) {
            const cb = alertCloseCallback;
            alertCloseCallback = null;
            try { cb(); } catch (e) { console.warn(e); }
        }
        if (sound && !isMuted) {
            if (typeof sound.playClick === 'function') sound.playClick();
        }
    }

    // Expose globally and override window.alert in reward.html context
    window.showRewardAlert = showRewardAlert;
    window.closeRewardAlert = closeAlertModal;
    window.alert = function (msg) {
        showRewardAlert(String(msg || ''));
    };

    // ========================================================
    // LUCKY DRAW SPINNING ENGINE (AUTO-SPIN WITH SOUND & CONFETTI)
    // ========================================================
    function startSpin() {
        if (isSpinning) return;

        const eligible = state.getEligibleParticipants();
        if (eligible.length === 0) {
            syncStageStateToRemote();
            showRewardAlert('ไม่มีผู้มีสิทธิ์ร่วมสุ่มรางวัลเหลืออยู่ในระบบ\n(ผู้ร่วมงานทุกคนได้รับรางวัลไปแล้ว หรือยังไม่มีผู้ลงทะเบียน)', {
                title: 'แจ้งเตือนระบบสุ่มรางวัล',
                icon: '⚠️'
            });
            return;
        }

        isSpinning = true;
        setButtonStateSpinning();
        if (cardActionBarEl) cardActionBarEl.style.display = 'flex';
        if (spinActionBtnEl) spinActionBtnEl.style.display = 'inline-flex';
        if (rerollActionBtnEl) rerollActionBtnEl.style.display = 'none';
        if (btnCardRerollTopEl) btnCardRerollTopEl.style.display = 'none';
        if (btnTopRerollEl) btnTopRerollEl.style.display = 'none';
        if (winnerMetaPillEl) winnerMetaPillEl.style.display = 'none';
        if (winnerNameBoxEl) winnerNameBoxEl.classList.remove('celebrate');

        // Play suspense spinning wheel click audio (mechanical ratchet/ticker)
        if (sound && !isMuted) {
            if (typeof sound.startWheelSpin === 'function') sound.startWheelSpin();
            else if (typeof sound.startDrumroll === 'function') sound.startDrumroll();
            else if (typeof sound.playWheelClick === 'function') sound.playWheelClick();
            else if (typeof sound.playTick === 'function') sound.playTick();
        }

        // Multi-Quantity Prize (> 1 piece): Single click draws sequentially one-by-one until complete!
        if (isMultiPrize(currentPrize)) {
            startMultiPrizeDraw();
            return;
        }

        // Check if current prize uses Manual Digit Stop mode
        if (isManualDigitMode()) {
            manualEligiblePool = eligible.slice();
            const winnerIndex = Math.floor(Math.random() * eligible.length);
            manualTargetWinner = eligible[winnerIndex];
            const winnerEmpId = String(manualTargetWinner.EmployeeID || manualTargetWinner.id || '').padStart(5, '0');
            manualTargetDigits = winnerEmpId.split('').slice(0, 5);
            manualStoppedDigits = [false, false, false, false, false];
            isAutoRevealingRemaining = false;
            resetSlotFieldHeader();

            if (spinBtnIconEl) spinBtnIconEl.textContent = '🎰';
            if (spinBtnTextEl) spinBtnTextEl.textContent = 'กำลังหมุน... กดปุ่ม "หยุด" ทีละหลัก (0/5)';
            if (winnerNameTextEl) winnerNameTextEl.textContent = '---- กดหยุดทีละหลักเพื่อลุ้นผู้โชคดี ----';

            for (let i = 0; i < 5; i++) {
                if (manualDrumEls[i]) {
                    manualDrumEls[i].classList.remove('stopped');
                    manualDrumEls[i].classList.add('rolling');
                }
                if (manualStopBtnEls[i]) {
                    manualStopBtnEls[i].disabled = false;
                    manualStopBtnEls[i].className = 'btn-manual-stop active-stop';
                    manualStopBtnEls[i].textContent = 'หยุด';
                }
            }

            spinInterval = setInterval(() => {
                for (let i = 0; i < 5; i++) {
                    if (!manualStoppedDigits[i] && manualDigitEls[i]) {
                        manualDigitEls[i].textContent = Math.floor(Math.random() * 10);
                    }
                }
            }, 50);

            syncStageStateToRemote();
            return;
        }

        // Add rolling glow to digit boxes (Normal Auto-Spin Mode)
        digitEls.forEach(el => {
            if (el && el.parentElement) {
                el.parentElement.classList.remove('stopped');
                el.parentElement.classList.add('rolling');
            }
        });

        // Fast rapid roll animation
        spinInterval = setInterval(() => {
            // Rapid numbers
            for (let i = 0; i < 5; i++) {
                if (digitEls[i]) digitEls[i].textContent = Math.floor(Math.random() * 10);
            }
            // Rapid names from eligible
            if (winnerNameTextEl && eligible.length > 0) {
                const randomPick = eligible[Math.floor(Math.random() * eligible.length)];
                winnerNameTextEl.textContent = randomPick.EmpName || randomPick.name || 'กำลังสุ่ม...';
            }
        }, 50);

        syncStageStateToRemote();

        // Automatic spin: runs for ~3.0s then decelerates and stops automatically!
        spinTimeout = setTimeout(() => {
            if (isSpinning) stopSpin();
        }, 3000);
    }

    function stopManualDigit(digitIndex) {
        if (!isSpinning || !isManualDigitMode() || !manualTargetWinner || isAutoRevealingRemaining) return;
        const idx = parseInt(digitIndex, 10);
        if (isNaN(idx) || idx < 0 || idx > 4) return;
        if (manualStoppedDigits[idx]) return;

        const lockSingleDigitUI = (dIdx, countNow) => {
            manualStoppedDigits[dIdx] = true;
            const lockedChar = manualTargetDigits[dIdx] || '0';

            if (manualDigitEls[dIdx]) manualDigitEls[dIdx].textContent = lockedChar;
            if (digitEls[dIdx]) digitEls[dIdx].textContent = lockedChar;
            if (manualDrumEls[dIdx]) {
                manualDrumEls[dIdx].classList.remove('rolling');
                manualDrumEls[dIdx].classList.add('stopped');
            }
            if (manualStopBtnEls[dIdx]) {
                manualStopBtnEls[dIdx].disabled = true;
                manualStopBtnEls[dIdx].className = 'btn-manual-stop stopped-btn';
                manualStopBtnEls[dIdx].textContent = 'หยุดแล้ว';
            }

            if (sound && !isMuted) {
                if (typeof sound.playDigitLock === 'function') {
                    sound.playDigitLock(countNow - 1);
                } else if (typeof sound.playTick === 'function') {
                    sound.playTick(1 + (countNow - 1) * 0.15);
                }
            }
            return lockedChar;
        };

        const stoppedBefore = manualStoppedDigits.filter(Boolean).length;
        const lockedChar = lockSingleDigitUI(idx, stoppedBefore + 1);

        const stoppedCount = manualStoppedDigits.filter(Boolean).length;
        updateManualMatchHeader();

        if (spinBtnTextEl) {
            spinBtnTextEl.textContent = `กำลังหมุน... กดปุ่ม "หยุด" ทีละหลัก (${stoppedCount}/5)`;
        }

        const remainingMatches = countManualMatchingCandidates();

        // If all 5 digits are stopped -> finish immediately
        if (stoppedCount >= 5) {
            clearInterval(spinInterval);
            spinInterval = null;
            const chosenWinner = manualTargetWinner;
            manualTargetWinner = null;

            broadcastRewardEvent({
                type: 'MANUAL_DIGIT_STOPPED',
                prize: currentPrize,
                digitIndex: idx,
                digitValue: lockedChar,
                manualState: getManualStatePayload(),
                isSpinning: true
            });

            setTimeout(() => {
                finishSpinWinner(chosenWinner);
            }, 220);
            return;
        }

        // If only 1 matching candidate remains -> auto-reveal all remaining unstopped digits!
        if (remainingMatches <= 1) {
            isAutoRevealingRemaining = true;
            const chosenWinner = manualTargetWinner;
            const remainingIndices = [];
            for (let i = 0; i < 5; i++) {
                if (!manualStoppedDigits[i]) remainingIndices.push(i);
            }

            // Disable remaining stop buttons immediately so user cannot click during auto-reveal
            remainingIndices.forEach(rIdx => {
                if (manualStopBtnEls[rIdx]) manualStopBtnEls[rIdx].disabled = true;
            });

            // Broadcast the digit just stopped
            broadcastRewardEvent({
                type: 'MANUAL_DIGIT_STOPPED',
                prize: currentPrize,
                digitIndex: idx,
                digitValue: lockedChar,
                manualState: getManualStatePayload(),
                isSpinning: true
            });

            let step = 0;
            const autoRevealTimer = setInterval(() => {
                if (step < remainingIndices.length) {
                    const rIdx = remainingIndices[step];
                    const currentCount = manualStoppedDigits.filter(Boolean).length + 1;
                    const ch = lockSingleDigitUI(rIdx, currentCount);
                    updateManualMatchHeader();
                    if (spinBtnTextEl) {
                        spinBtnTextEl.textContent = `พบผู้โชคดีแล้ว! กำลังเปิดหลักที่เหลือ (${currentCount}/5)`;
                    }
                    broadcastRewardEvent({
                        type: 'MANUAL_DIGIT_STOPPED',
                        prize: currentPrize,
                        digitIndex: rIdx,
                        digitValue: ch,
                        manualState: getManualStatePayload(),
                        isSpinning: true
                    });
                    step++;
                } else {
                    clearInterval(autoRevealTimer);
                    clearInterval(spinInterval);
                    spinInterval = null;
                    manualTargetWinner = null;
                    isAutoRevealingRemaining = false;
                    setTimeout(() => {
                        finishSpinWinner(chosenWinner);
                    }, 220);
                }
            }, 180);
            return;
        }

        // Otherwise keep spinning remaining unstopped digits
        broadcastRewardEvent({
            type: 'MANUAL_DIGIT_STOPPED',
            prize: currentPrize,
            digitIndex: idx,
            digitValue: lockedChar,
            manualState: getManualStatePayload(),
            isSpinning: true
        });
    }

    function sleepMs(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    async function startMultiPrizeDraw() {
        const totalQty = parseInt(currentPrize.quantity, 10) || 1;
        let drawnCount = parseInt(currentPrize.drawn, 10) || 0;
        if (drawnCount >= totalQty) {
            isSpinning = false;
            return;
        }

        syncStageStateToRemote();
        let lastRecordedWinner = null;

        for (let slotNum = drawnCount + 1; slotNum <= totalQty; slotNum++) {
            const eligible = state.getEligibleParticipants();
            if (eligible.length === 0) {
                showRewardAlert('ไม่มีผู้มีสิทธิ์ร่วมสุ่มรางวัลเหลืออยู่ในระบบแล้ว', {
                    title: 'แจ้งเตือนระบบสุ่มรางวัล',
                    icon: '⚠️'
                });
                break;
            }

            if (cardPrizeSubtitleEl) {
                cardPrizeSubtitleEl.textContent = `กำลังสุ่มรางวัลที่ ${slotNum} จากทั้งหมด ${totalQty} รางวัล...`;
            }
            if (spinBtnTextEl) {
                spinBtnTextEl.textContent = `กำลังสุ่มรางวัลที่ ${slotNum}/${totalQty}...`;
            }
            if (winnerNameBoxEl) winnerNameBoxEl.classList.remove('celebrate');
            if (winnerMetaPillEl) winnerMetaPillEl.style.display = 'none';

            // Pick winner for this slot & shuffle the 5 digit reveal positions (Fisher-Yates)
            manualEligiblePool = eligible.slice();
            const chosenEmployee = eligible[Math.floor(Math.random() * eligible.length)];
            const winnerEmpId = String(chosenEmployee.EmployeeID || chosenEmployee.id || '').padStart(5, '0');
            manualTargetDigits = winnerEmpId.split('').slice(0, 5);
            manualStoppedDigits = [false, false, false, false, false];
            resetSlotFieldHeader();

            const revealOrder = [0, 1, 2, 3, 4];
            for (let i = revealOrder.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [revealOrder[i], revealOrder[j]] = [revealOrder[j], revealOrder[i]];
            }
            const lockedFlags = [false, false, false, false, false];

            if (winnerNameTextEl) {
                winnerNameTextEl.textContent = `---- กำลังสุ่มผู้โชคดีท่านที่ ${slotNum}/${totalQty} ----`;
            }

            // Start rolling all 5 digits continuously while locking one random position every 1.5s
            digitEls.forEach(el => {
                if (el && el.parentElement) {
                    el.parentElement.classList.remove('stopped');
                    el.parentElement.classList.add('rolling');
                }
            });

            if (sound && !isMuted) {
                if (typeof sound.startWheelSpin === 'function') sound.startWheelSpin();
                else if (typeof sound.startDrumroll === 'function') sound.startDrumroll();
            }

            spinInterval = setInterval(() => {
                for (let i = 0; i < 5; i++) {
                    if (!lockedFlags[i] && digitEls[i]) {
                        digitEls[i].textContent = Math.floor(Math.random() * 10);
                    }
                }
            }, 50);

            // Reveal each digit in randomized order with 1.5s suspense delay per digit
            for (let step = 0; step < 5; step++) {
                await sleepMs(1500);
                const dIdx = revealOrder[step];
                lockedFlags[dIdx] = true;
                manualStoppedDigits[dIdx] = true;
                if (digitEls[dIdx]) {
                    digitEls[dIdx].textContent = winnerEmpId[dIdx] || '0';
                    if (digitEls[dIdx].parentElement) {
                        digitEls[dIdx].parentElement.classList.remove('rolling');
                        digitEls[dIdx].parentElement.classList.add('stopped');
                    }
                }
                updateManualMatchHeader();
                if (sound && !isMuted) {
                    if (typeof sound.playDigitLock === 'function') sound.playDigitLock(step);
                    else if (typeof sound.playTick === 'function') sound.playTick(1 + step * 0.15);
                }

                // If only 1 matching candidate remains, immediately reveal all remaining digits
                if (countManualMatchingCandidates() === 1 && step < 4) {
                    for (let remStep = step + 1; remStep < 5; remStep++) {
                        const remIdx = revealOrder[remStep];
                        lockedFlags[remIdx] = true;
                        manualStoppedDigits[remIdx] = true;
                        if (digitEls[remIdx]) {
                            digitEls[remIdx].textContent = winnerEmpId[remIdx] || '0';
                            if (digitEls[remIdx].parentElement) {
                                digitEls[remIdx].parentElement.classList.remove('rolling');
                                digitEls[remIdx].parentElement.classList.add('stopped');
                            }
                        }
                    }
                    updateManualMatchHeader();
                    break;
                }
            }

            clearInterval(spinInterval);
            spinInterval = null;

            if (sound) {
                if (typeof sound.stopWheelSpin === 'function') sound.stopWheelSpin();
                else if (typeof sound.stopDrumroll === 'function') sound.stopDrumroll();
            }

            // Show winner in main box
            if (winnerNameTextEl) {
                winnerNameTextEl.textContent = chosenEmployee.EmpName || chosenEmployee.name || '-';
            }
            if (winnerNameBoxEl) {
                winnerNameBoxEl.classList.add('celebrate');
            }
            if (winnerMetaPillEl) {
                winnerMetaPillEl.style.display = 'flex';
                if (winnerMetaDeptEl) {
                    winnerMetaDeptEl.textContent = `สังกัด: ${chosenEmployee.Group || chosenEmployee.department || '-'}`;
                }
                if (winnerMetaTimeEl) {
                    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
                    winnerMetaTimeEl.textContent = `เวลาสุ่ม: ${nowStr}`;
                }
            }

            // Record winner immediately & update multi-winners list + carousel
            lastRecordedWinner = state.recordWinner(currentPrize, chosenEmployee);
            const refreshed = state.getPrizes().find(p => p.id === currentPrize.id);
            if (refreshed) currentPrize = refreshed;

            renderMultiWinnersPanel(currentPrize);
            renderCarousel();
            updateEligibleCount();

            // Play chime for each individual winner
            if (sound && !isMuted) {
                if (slotNum < totalQty) {
                    if (typeof sound.playSparkle === 'function') sound.playSparkle();
                } else {
                    if (typeof sound.playWin === 'function') sound.playWin();
                    setTimeout(() => {
                        if (typeof sound.playSparkle === 'function') sound.playSparkle();
                    }, 350);
                }
            }

            // Pause 2 seconds between winners so audience can read each name
            if (slotNum < totalQty) {
                await sleepMs(2000);
            }
        }

        // All pieces drawn! Final grand fireworks celebration + firework booms
        isSpinning = false;
        const finalDrawn = parseInt(currentPrize.drawn, 10) || totalQty;

        if (cardPrizeSubtitleEl) {
            cardPrizeSubtitleEl.textContent = `จำนวนทั้งหมด ${totalQty} รางวัล • สุ่มครบแล้ว (${finalDrawn}/${totalQty})`;
        }
        setButtonStateCompleted(finalDrawn, totalQty);
        if (spinActionBtnEl) spinActionBtnEl.style.display = 'none';
        if (rerollActionBtnEl) rerollActionBtnEl.style.display = 'none';
        if (cardActionBarEl) cardActionBarEl.style.display = 'none';
        if (btnCardRerollTopEl) btnCardRerollTopEl.style.display = 'inline-flex';
        if (btnTopRerollEl) btnTopRerollEl.style.display = 'inline-flex';

        if (sound && !isMuted && typeof sound.playFireworksShow === 'function') {
            sound.playFireworksShow(5500);
        }

        if (confetti && typeof confetti.fireworks === 'function') {
            try {
                confetti.fireworks(6000, () => {
                    if (sound && !isMuted && typeof sound.playFireworkBoom === 'function') {
                        sound.playFireworkBoom(0.75);
                    }
                });
            } catch (e) {}
        }

        const eligible = state.getEligibleParticipants();
        broadcastRewardEvent({
            type: 'WINNER_REVEALED',
            prize: currentPrize,
            winner: lastRecordedWinner,
            isSpinning: false,
            eligibleCount: eligible.length,
            isMuted: isMuted,
            manualState: getManualStatePayload()
        });
    }

    function stopSpin() {
        if (!isSpinning) return;
        clearInterval(spinInterval);
        clearTimeout(spinTimeout);

        const eligible = state.getEligibleParticipants();
        if (eligible.length === 0) {
            isSpinning = false;
            setButtonStateReady();
            if (sound) {
                if (typeof sound.stopWheelSpin === 'function') sound.stopWheelSpin();
                else if (typeof sound.stopDrumroll === 'function') sound.stopDrumroll();
            }
            return;
        }

        // Randomly pick winning candidate
        const winnerIndex = Math.floor(Math.random() * eligible.length);
        const chosenEmployee = eligible[winnerIndex];
        const winnerEmpId = String(chosenEmployee.EmployeeID || chosenEmployee.id || '').padStart(5, '0');

        // Sequential deceleration lock of the 5 digits with rising lock tone
        let digitIndex = 0;
        const lockInterval = setInterval(() => {
            if (digitIndex < 5) {
                if (digitEls[digitIndex]) {
                    digitEls[digitIndex].textContent = winnerEmpId[digitIndex] || '0';
                    if (digitEls[digitIndex].parentElement) {
                        digitEls[digitIndex].parentElement.classList.remove('rolling');
                        digitEls[digitIndex].parentElement.classList.add('stopped');
                    }
                }
                if (sound && !isMuted) {
                    if (typeof sound.playDigitLock === 'function') {
                        sound.playDigitLock(digitIndex);
                    } else if (typeof sound.playTick === 'function') {
                        sound.playTick(1 + digitIndex * 0.15);
                    }
                }
                digitIndex++;
            } else {
                clearInterval(lockInterval);
                finishSpinWinner(chosenEmployee);
            }
        }, 130);
    }

    function finishSpinWinner(winner) {
        isSpinning = false;

        // Stop continuous wheel spinning sound
        if (sound) {
            if (typeof sound.stopWheelSpin === 'function') sound.stopWheelSpin();
            else if (typeof sound.stopDrumroll === 'function') sound.stopDrumroll();
        }

        // 1. Immediately update winner UI first for instant zero-lag visual feedback
        if (winnerNameTextEl) {
            winnerNameTextEl.textContent = winner.EmpName || winner.name || '-';
        }
        if (winnerNameBoxEl) {
            winnerNameBoxEl.classList.add('celebrate');
        }

        if (winnerMetaPillEl) {
            winnerMetaPillEl.style.display = 'flex';
            if (winnerMetaDeptEl) {
                winnerMetaDeptEl.textContent = `สังกัด: ${winner.Group || winner.department || 'QC'}`;
            }
            if (winnerMetaTimeEl) {
                const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
                winnerMetaTimeEl.textContent = `เวลาสุ่ม: ${nowStr}`;
            }
        }

        // Update button & card states immediately
        const totalQty = parseInt(currentPrize.quantity, 10) || 1;
        const nextDrawnCount = (parseInt(currentPrize.drawn, 10) || 0) + 1;
        currentPrize.drawn = nextDrawnCount;

        if (cardPrizeSubtitleEl) {
            cardPrizeSubtitleEl.textContent = `จำนวนทั้งหมด ${totalQty} รางวัล • สุ่มครบแล้ว (${nextDrawnCount}/${totalQty})`;
        }
        setButtonStateCompleted(nextDrawnCount, totalQty);
        if (spinActionBtnEl) spinActionBtnEl.style.display = 'none';
        if (rerollActionBtnEl) rerollActionBtnEl.style.display = 'none';
        if (cardActionBarEl) cardActionBarEl.style.display = 'none';
        if (btnCardRerollTopEl) btnCardRerollTopEl.style.display = 'inline-flex';
        if (btnTopRerollEl) btnTopRerollEl.style.display = 'inline-flex';

        // 2. Fanfare Win Audio + Grand Fireworks with Firework Boom Audio
        if (sound && !isMuted) {
            if (typeof sound.playWin === 'function') sound.playWin();
            if (typeof sound.playFireworksShow === 'function') sound.playFireworksShow(5500);
            setTimeout(() => {
                if (typeof sound.playSparkle === 'function') sound.playSparkle();
            }, 350);
        }

        if (confetti) {
            try {
                if (typeof confetti.fireworks === 'function') {
                    confetti.fireworks(6000, () => {
                        if (sound && !isMuted && typeof sound.playFireworkBoom === 'function') {
                            sound.playFireworkBoom(0.75);
                        }
                    });
                }
            } catch (e) {
                console.warn('Confetti error:', e);
            }
        }

        // 3. Persist winner & sync to remote on next tick so UI paint & fireworks start immediately without stutter
        setTimeout(() => {
            const recordedWinner = state.recordWinner(currentPrize, winner);
            const prizes = getVisiblePrizes();
            const refreshedPrize = prizes.find(p => p.id === currentPrize.id);
            if (refreshedPrize) currentPrize = refreshedPrize;

            renderCarousel();
            updateEligibleCount();

            const eligible = state.getEligibleParticipants();
            broadcastRewardEvent({
                type: 'WINNER_REVEALED',
                prize: currentPrize,
                winner: recordedWinner,
                isSpinning: false,
                eligibleCount: eligible.length,
                isMuted: isMuted,
                manualState: getManualStatePayload()
            });
        }, 30);
    }

    // ========================================================
    // REROLL LIGHTBOX CONFIRMATION & EXECUTION
    // ========================================================
    function openRerollModal() {
        if (isSpinning) return;
        const winners = state.getWinners();
        const existing = currentPrize ? winners.find(w => w.prizeId === currentPrize.id) : null;

        if (rerollModalWinnerNameEl) {
            rerollModalWinnerNameEl.textContent = existing ? (existing.empName || existing.EmpName || 'ผู้ได้รับรางวัล') : (winnerNameTextEl ? winnerNameTextEl.textContent : 'ผู้ได้รับรางวัลปัจจุบัน');
        }
        if (rerollModalEmpIdEl) {
            const empId = existing ? (existing.empId || existing.employeeId || existing.EmployeeID || '') : '';
            rerollModalEmpIdEl.textContent = empId ? `(รหัส: ${empId})` : '';
        }
        if (rerollModalPrizeNameEl && currentPrize) {
            rerollModalPrizeNameEl.textContent = `รางวัล: ${currentPrize.name || 'Lucky Draw'} (${currentPrize.sponsorName || 'ผู้บริหาร'})`;
        }

        if (rerollModalEl) rerollModalEl.style.display = 'flex';
    }

    function closeRerollModal() {
        if (rerollModalEl) rerollModalEl.style.display = 'none';
    }

    function confirmReroll() {
        closeRerollModal();
        executeReroll();
    }

    function executeReroll() {
        if (isSpinning) return;

        // 1. Delete all previous winners for this prize from state & Firestore
        const winners = state.getWinners();
        const existingList = currentPrize ? winners.filter(w => w.prizeId === currentPrize.id) : [];
        existingList.forEach(existing => {
            state.deleteWinner(existing.id);
        });

        // 2. Re-fetch current prize from state to sync drawn count
        const prizes = getVisiblePrizes();
        const updatedPrize = prizes.find(p => p.id === currentPrize.id);
        if (updatedPrize) {
            currentPrize = updatedPrize;
        }

        // 3. Reset slot display and update carousel
        resetSlotDisplay();
        renderCarousel();
        updateEligibleCount();
        syncStageStateToRemote();

        // 4. Broadcast reroll event
        broadcastRewardEvent({
            type: 'REROLL_TRIGGERED',
            prize: currentPrize
        });

        // 5. Immediately start auto-spinning for the new winner!
        setTimeout(() => {
            startSpin();
        }, 220);
    }

    function cancelCurrentPrizeWinner(targetPrizeId, targetWinnerId) {
        if (isSpinning) return;
        const prizeId = targetPrizeId || (currentPrize ? currentPrize.id : null);
        if (!prizeId) return;

        const winners = state.getWinners();
        const existing = targetWinnerId
            ? winners.find(w => w.id === targetWinnerId)
            : winners.find(w => w.prizeId === prizeId);

        if (existing) {
            state.deleteWinner(existing.id);
        }

        // Re-fetch current prize from state to sync drawn count
        const prizes = getVisiblePrizes();
        const updatedPrize = prizes.find(p => p.id === (currentPrize ? currentPrize.id : prizeId));
        if (updatedPrize && currentPrize && currentPrize.id === updatedPrize.id) {
            currentPrize = updatedPrize;
        }

        if (currentPrize && currentPrize.id === prizeId) {
            resetSlotDisplay();
        }

        renderCarousel();
        updateEligibleCount();
        syncStageStateToRemote();

        broadcastRewardEvent({
            type: 'WINNER_CANCELLED',
            prizeId: prizeId
        });
    }

    // ========================================================
    // REMOTE & CROSS-TAB SYNCHRONIZATION
    // ========================================================
    function broadcastRewardEvent(data) {
        const payload = {
            ...data,
            timestamp: Date.now()
        };

        if (rewardChannel) {
            try { rewardChannel.postMessage(payload); } catch (e) {}
        }
        // Also persist in localStorage for multi-browser support
        try {
            localStorage.setItem('oneretail_reward_sync_state', JSON.stringify(payload));
        } catch (e) {}

        // Cloud Firestore sync (Remote iPad to Stage PC across network)
        if (window.FirebaseSync && typeof window.FirebaseSync.saveVoteSettings === 'function') {
            window.FirebaseSync.saveVoteSettings({
                stage_reward_state: payload
            }).catch(() => {});
        } else if (typeof firebase !== 'undefined' && firebase.firestore) {
            try {
                firebase.firestore().collection('oneretail_box').doc('config').set({
                    stage_reward_state: payload
                }, { merge: true }).catch(() => {});
            } catch (e) {}
        }
    }

    function syncStageStateToRemote() {
        const eligible = state.getEligibleParticipants();
        const winners = state.getWinners();
        const existingWinner = currentPrize ? winners.find(w => w.prizeId === currentPrize.id) : null;

        broadcastRewardEvent({
            type: 'STAGE_SYNC',
            prize: currentPrize,
            isSpinning: isSpinning,
            winner: existingWinner || null,
            eligibleCount: eligible.length,
            isMuted: isMuted,
            manualState: getManualStatePayload()
        });
    }

    function setupRemoteListeners() {
        let lastProcessedCmdTs = Date.now() - 3000;

        const handleRemoteMessage = (data) => {
            if (!data || !data.type) return;

            // Timestamp deduplication
            if (data.timestamp) {
                if (data.timestamp <= lastProcessedCmdTs) return;
                lastProcessedCmdTs = data.timestamp;
            }

            switch (data.type) {
                case 'REMOTE_CMD_SELECT_PRIZE':
                    if (data.prizeId && !isSpinning) {
                        const prizes = getVisiblePrizes();
                        const p = prizes.find(x => x.id === data.prizeId);
                        if (p) loadPrizeToStage(p);
                    }
                    break;

                case 'REMOTE_CMD_SPIN':
                    if (!isSpinning) {
                        isFastMode = !!data.isFast;
                        startSpin();
                    }
                    break;

                case 'REMOTE_CMD_STOP':
                    if (isSpinning) {
                        stopSpin();
                    }
                    break;

                case 'REMOTE_CMD_STOP_DIGIT':
                    if (isSpinning && isManualDigitMode()) {
                        stopManualDigit(data.digitIndex);
                    }
                    break;

                case 'REMOTE_CMD_QUICK_DRAW':
                    if (!isSpinning) {
                        isFastMode = true;
                        startSpin();
                    }
                    break;

                case 'REMOTE_CMD_REROLL':
                    executeReroll();
                    break;

                case 'REMOTE_CMD_CANCEL_WINNER':
                    cancelCurrentPrizeWinner(data.prizeId, data.winnerId);
                    break;

                case 'REMOTE_CMD_TOGGLE_SOUND':
                    toggleSound();
                    break;

                case 'REMOTE_REQUEST_SYNC':
                    syncStageStateToRemote();
                    break;
            }
        };

        if (rewardChannel) {
            rewardChannel.onmessage = (event) => handleRemoteMessage(event.data);
        }

        window.addEventListener('storage', (e) => {
            if (e.key === 'oneretail_reward_remote_cmd' && e.newValue) {
                try {
                    const parsed = JSON.parse(e.newValue);
                    handleRemoteMessage(parsed);
                } catch (err) {}
            } else if (e.key === 'oneretail_member' || e.key === 'oneretail_draw_eligibility_mode') {
                updateEligibleCount();
            } else if (e.key === 'oneretail_reward' || e.key === 'oneretail_winners') {
                renderCarousel();
                if (currentPrize && !isSpinning) {
                    const prizes = getVisiblePrizes();
                    const updated = prizes.find(p => p.id === currentPrize.id);
                    if (updated) {
                        const modeChanged = updated.drawMode !== currentPrize.drawMode;
                        const drawnChanged = (parseInt(updated.drawn, 10) || 0) !== (parseInt(currentPrize.drawn, 10) || 0);
                        currentPrize = updated;
                        if (modeChanged || drawnChanged) {
                            applyDrawModeUI(updated);
                            loadPrizeToStage(updated);
                        }
                    }
                }
                updateEligibleCount();
            }
        });

        // Cloud Firestore Realtime Sync (Receives commands from iPad remote)
        if (window.FirebaseSync && typeof window.FirebaseSync.subscribe === 'function') {
            window.FirebaseSync.subscribe((event) => {
                if (!event) return;
                if (event.type === 'VOTE_SETTINGS_UPDATED' && event.data) {
                    if (event.data.remote_reward_cmd) {
                        handleRemoteMessage(event.data.remote_reward_cmd);
                    }
                    updateEligibleCount();
                } else if (event.type === 'MEMBERS_UPDATED' || event.type === 'DRAW_ELIGIBILITY_UPDATED') {
                    updateEligibleCount();
                } else if (event.type === 'PRIZES_UPDATED' || event.type === 'WINNERS_UPDATED') {
                    renderCarousel();
                    if (currentPrize && !isSpinning) {
                        const prizes = getVisiblePrizes();
                        const updated = prizes.find(p => p.id === currentPrize.id);
                        if (updated) {
                            const modeChanged = updated.drawMode !== currentPrize.drawMode;
                            const drawnChanged = (parseInt(updated.drawn, 10) || 0) !== (parseInt(currentPrize.drawn, 10) || 0);
                            currentPrize = updated;
                            if (modeChanged || drawnChanged) {
                                applyDrawModeUI(updated);
                                loadPrizeToStage(updated);
                            }
                        }
                    }
                    updateEligibleCount();
                }
            });
        } else if (typeof firebase !== 'undefined' && firebase.firestore) {
            try {
                firebase.firestore().collection('oneretail_box').doc('config').onSnapshot(doc => {
                    if (doc && doc.exists) {
                        const d = doc.data();
                        if (d && d.remote_reward_cmd) {
                            handleRemoteMessage(d.remote_reward_cmd);
                        }
                    }
                }, () => {});
            } catch (e) {}
        }
    }

    // ========================================================
    // EVENT LISTENERS
    // ========================================================
    function toggleSound() {
        isMuted = !isMuted;
        if (soundIconEl) soundIconEl.textContent = isMuted ? '🔇' : '🔊';
        syncStageStateToRemote();
    }

    function toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(() => {});
            if (fullscreenToggleBtnEl) fullscreenToggleBtnEl.title = 'ออกจากเต็มจอ';
        } else {
            if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
            if (fullscreenToggleBtnEl) fullscreenToggleBtnEl.title = 'ขยายเต็มจอ';
        }
    }

    function setupEventListeners() {
        if (spinActionBtnEl) {
            spinActionBtnEl.addEventListener('click', () => {
                if (isSpinning) return; // In auto-spin mode, runs automatically
                const totalQty = parseInt(currentPrize.quantity, 10) || 1;
                const drawnCount = parseInt(currentPrize.drawn, 10) || 0;
                if (drawnCount < totalQty) {
                    startSpin();
                } else {
                    showRewardAlert(`รางวัลนี้ได้รับการสุ่มครบจำนวนแล้ว (${drawnCount}/${totalQty} รางวัล)\nหากต้องการสุ่มใหม่ สามารถกดปุ่ม "สุ่มใหม่" ได้ครับ`, {
                        title: 'สุ่มรางวัลครบตามจำนวนแล้ว',
                        icon: '✓'
                    });
                }
            });
        }

        // Manual 5-digit Stop Buttons (reward.html)
        manualStopBtnEls.forEach((btn, idx) => {
            if (btn) {
                btn.addEventListener('click', () => {
                    stopManualDigit(idx);
                });
            }
        });

        if (rerollActionBtnEl) {
            rerollActionBtnEl.addEventListener('click', openRerollModal);
        }

        if (btnCardRerollTopEl) {
            btnCardRerollTopEl.addEventListener('click', openRerollModal);
        }

        if (btnTopRerollEl) {
            btnTopRerollEl.addEventListener('click', openRerollModal);
        }

        if (closeRerollModalBtnEl) {
            closeRerollModalBtnEl.addEventListener('click', closeRerollModal);
        }
        if (btnCancelRerollModalEl) {
            btnCancelRerollModalEl.addEventListener('click', closeRerollModal);
        }
        if (btnConfirmRerollModalEl) {
            btnConfirmRerollModalEl.addEventListener('click', confirmReroll);
        }
        if (rerollModalEl) {
            rerollModalEl.addEventListener('click', (e) => {
                if (e.target === rerollModalEl) closeRerollModal();
            });
        }

        // Alert Modal Events
        if (closeAlertModalBtnEl) {
            closeAlertModalBtnEl.addEventListener('click', closeAlertModal);
        }
        if (btnConfirmAlertModalEl) {
            btnConfirmAlertModalEl.addEventListener('click', closeAlertModal);
        }
        if (alertModalEl) {
            alertModalEl.addEventListener('click', (e) => {
                if (e.target === alertModalEl) closeAlertModal();
            });
        }

        // Matched Candidates Modal Events
        if (closeMatchedCandidatesModalBtnEl) {
            closeMatchedCandidatesModalBtnEl.addEventListener('click', closeMatchedCandidatesModal);
        }
        if (btnCloseMatchedCandidatesFooterEl) {
            btnCloseMatchedCandidatesFooterEl.addEventListener('click', closeMatchedCandidatesModal);
        }
        if (matchedCandidatesModalEl) {
            matchedCandidatesModalEl.addEventListener('click', (e) => {
                if (e.target === matchedCandidatesModalEl) closeMatchedCandidatesModal();
            });
        }

        // Escape Key to close modals
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (matchedCandidatesModalEl && matchedCandidatesModalEl.style.display === 'flex') {
                    closeMatchedCandidatesModal();
                } else if (alertModalEl && alertModalEl.style.display === 'flex') {
                    closeAlertModal();
                } else if (rerollModalEl && rerollModalEl.style.display === 'flex') {
                    closeRerollModal();
                } else if (qrModalEl && qrModalEl.style.display === 'flex') {
                    qrModalEl.style.display = 'none';
                }
            }
        });

        if (soundToggleBtnEl) {
            soundToggleBtnEl.addEventListener('click', toggleSound);
        }

        if (fullscreenToggleBtnEl) {
            fullscreenToggleBtnEl.addEventListener('click', toggleFullscreen);
        }

        if (btnOpenQrModalEl && qrModalEl) {
            btnOpenQrModalEl.addEventListener('click', () => {
                qrModalEl.style.display = 'flex';
            });
        }
        if (closeQrModalBtnEl && qrModalEl) {
            closeQrModalBtnEl.addEventListener('click', () => {
                qrModalEl.style.display = 'none';
            });
        }

        window.cancelPrizeWinner = cancelCurrentPrizeWinner;
    }

    // Run on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
