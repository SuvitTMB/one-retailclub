/**
 * RANDOM GIFT STAGE CONTROLLER (random.html)
 * 3-Column Tier Quota Draw: Grand Ambassador | Ambassador | Diamond
 * Data Source: oneretail_gift (prizes & winners) + oneretail_member (emp_reward filter)
 */

(function () {
    'use strict';

    const state = window.state || new StateManager();
    const sound = window.sound || window.soundEffects || null;
    const confetti = window.confetti || window.confettiSystem || null;

    const TIERS = [
        { key: 'Grand Ambassador', icon: '👑', colClass: 'tier-col-ga', pillClass: 'tier-ga', qtyField: 'qtyGrandAmbassador', listId: 'listGrandAmbassador', quotaId: 'tierQuotaGA', poolId: 'tierPoolGA', groupId: 'tierGroupLabelGA', g2CountId: 'g2CountGA' },
        { key: 'Ambassador', icon: '⭐', colClass: 'tier-col-amb', pillClass: 'tier-amb', qtyField: 'qtyAmbassador', listId: 'listAmbassador', quotaId: 'tierQuotaAmb', poolId: 'tierPoolAmb', groupId: 'tierGroupLabelAmb', g2CountId: 'g2CountAmb' },
        { key: 'Diamond', icon: '💎', colClass: 'tier-col-dia', pillClass: 'tier-dia', qtyField: 'qtyDiamond', listId: 'listDiamond', quotaId: 'tierQuotaDia', poolId: 'tierPoolDia', groupId: 'tierGroupLabelDia', g2CountId: 'g2CountDia' }
    ];
    const GROUP2_BOX_SIZE = 10;

    // Stage State
    let currentGift = null;
    let activeGroup2TierKey = 'Grand Ambassador';
    let isSpinning = false;
    let isMuted = false;
    let rollingTimer = null;

    // DOM Elements
    const stageGroupIndicatorEl = document.getElementById('stageGroupIndicator');
    const eligibleCountTagEl = document.getElementById('eligibleCountTag');
    const soundToggleBtnEl = document.getElementById('soundToggleBtn');
    const soundIconEl = document.getElementById('soundIcon');
    const fullscreenToggleBtnEl = document.getElementById('fullscreenToggleBtn');
    const btnTopRerollEl = document.getElementById('btnTopReroll');
    const btnCardRerollTopEl = document.getElementById('btnCardRerollTop');

    const giftStageImgEl = document.getElementById('giftStageImg');
    const giftStageFallbackEl = document.getElementById('giftStageFallback');
    const giftStageTitleEl = document.getElementById('giftStageTitle');
    const giftStageGroupBadgeEl = document.getElementById('giftStageGroupBadge');

    const spinActionBtnEl = document.getElementById('spinActionBtn');
    const spinBtnIconEl = document.getElementById('spinBtnIcon');
    const spinBtnTextEl = document.getElementById('spinBtnText');
    const giftCardsLeftEl = document.getElementById('giftCardsLeft');
    const giftCardsRightEl = document.getElementById('giftCardsRight');
    const randomTierGridEl = document.getElementById('randomTierGrid');
    const randomGroup2GridEl = document.getElementById('randomGroup2Grid');
    const group2TierBtnBarEl = document.getElementById('group2TierBtnBar');
    const group2TierBtns = [
        document.getElementById('btnSelectTierGA'),
        document.getElementById('btnSelectTierAmb'),
        document.getElementById('btnSelectTierDia')
    ].filter(Boolean);

    // Reroll Modal Elements
    const rerollModalEl = document.getElementById('rerollModal');
    const closeRerollModalBtnEl = document.getElementById('closeRerollModalBtn');
    const btnCancelRerollModalEl = document.getElementById('btnCancelRerollModal');
    const btnConfirmRerollModalEl = document.getElementById('btnConfirmRerollModal');
    const rerollModalGiftNameEl = document.getElementById('rerollModalGiftName');
    const rerollModalGiftCountEl = document.getElementById('rerollModalGiftCount');

    // Alert Modal Elements
    const alertModalEl = document.getElementById('alertModal');
    const alertModalTitleEl = document.getElementById('alertModalTitle');
    const alertModalIconEl = document.getElementById('alertModalIcon');
    const alertModalIconLargeEl = document.getElementById('alertModalIconLarge');
    const alertModalMessageEl = document.getElementById('alertModalMessage');
    const closeAlertModalBtnEl = document.getElementById('closeAlertModalBtn');
    const btnConfirmAlertModalEl = document.getElementById('btnConfirmAlertModal');
    let alertCloseCallback = null;

    // Gift Detail Preview Modal Elements
    const giftDetailModalEl = document.getElementById('giftDetailModal');
    const giftDetailTitleEl = document.getElementById('giftDetailTitle');
    const giftDetailImgEl = document.getElementById('giftDetailImg');
    const giftDetailFallbackEl = document.getElementById('giftDetailFallback');
    const giftDetailNameEl = document.getElementById('giftDetailName');
    const giftDetailTotalBadgeEl = document.getElementById('giftDetailTotalBadge');
    const gdQuotaGAEl = document.getElementById('gdQuotaGA');
    const gdQuotaAmbEl = document.getElementById('gdQuotaAmb');
    const gdQuotaDiaEl = document.getElementById('gdQuotaDia');
    const gdEligibleGAEl = document.getElementById('gdEligibleGA');
    const gdEligibleAmbEl = document.getElementById('gdEligibleAmb');
    const gdEligibleDiaEl = document.getElementById('gdEligibleDia');
    const closeGiftDetailModalBtnEl = document.getElementById('closeGiftDetailModalBtn');
    const btnCloseGiftDetailFooterEl = document.getElementById('btnCloseGiftDetailFooter');
    const btnSpinFromGiftDetailEl = document.getElementById('btnSpinFromGiftDetail');
    const giftDetailProgressBarEl = document.getElementById('giftDetailProgressBar');
    let giftDetailAutoCloseTimer = null;

    // ========================================================
    // HELPERS
    // ========================================================
    function normalizeRewardTier(val) {
        const s = String(val || '').trim().toLowerCase().replace(/\s+/g, ' ');
        if (s === 'grand ambassador') return 'Grand Ambassador';
        if (s === 'ambassador') return 'Ambassador';
        if (s === 'diamond') return 'Diamond';
        return '';
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function shuffleArray(arr) {
        const copy = arr.slice();
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    }

    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    function getDisplayGroupName(gift) {
        if (!gift) return 'Group-1';
        const g = String(gift.group || '').trim();
        if (g && g.toLowerCase() !== 'management') return g;
        return 'Group-1';
    }

    function isGroup2Gift(gift) {
        if (!gift) return false;
        const g1 = String(gift.group || '').trim().toLowerCase();
        const g2 = String(gift.groupBadge || '').trim().toLowerCase();
        return g1 === 'group-2' || g2 === 'group-2';
    }

    function getTierObjByKey(tierKey) {
        return TIERS.find(t => t.key === tierKey) || TIERS[0];
    }

    function getTierEligiblePools() {
        const eligibleAll = typeof state.getGiftEligibleParticipants === 'function'
            ? state.getGiftEligibleParticipants()
            : [];

        const pools = {
            'Grand Ambassador': [],
            'Ambassador': [],
            'Diamond': []
        };

        eligibleAll.forEach(m => {
            const tier = normalizeRewardTier(m.emp_reward || m.EmpReward || '');
            if (tier && pools[tier]) {
                pools[tier].push(m);
            }
        });

        return { eligibleAll, pools };
    }

    function getGiftTierQuota(gift, tierObj) {
        if (!gift) return 0;
        return Math.max(0, parseInt(gift[tierObj.qtyField], 10) || 0);
    }

    function getGiftWinnersByTier(gift) {
        const grouped = {
            'Grand Ambassador': [],
            'Ambassador': [],
            'Diamond': []
        };
        if (!gift || !Array.isArray(gift.winners)) return grouped;

        gift.winners.forEach(w => {
            if (!w) return;
            const tier = normalizeRewardTier(w.tier || w.emp_reward || '');
            if (tier && grouped[tier]) {
                grouped[tier].push(w);
            }
        });
        return grouped;
    }

    function getGiftTotalQuota(gift) {
        if (!gift) return 0;
        const sumTiers = TIERS.reduce((sum, t) => sum + getGiftTierQuota(gift, t), 0);
        return sumTiers > 0 ? sumTiers : (parseInt(gift.quantity, 10) || 0);
    }

    // ========================================================
    // ALERT & REROLL MODALS
    // ========================================================
    function showAlertModal(message, options = {}) {
        if (!alertModalEl) return;
        const title = options.title || 'แจ้งเตือนระบบ';
        const icon = options.icon || '⚠️';
        if (alertModalTitleEl) alertModalTitleEl.textContent = title;
        if (alertModalIconEl) alertModalIconEl.textContent = icon;
        if (alertModalIconLargeEl) alertModalIconLargeEl.textContent = icon;
        if (alertModalMessageEl) alertModalMessageEl.innerHTML = String(message || '').replace(/\n/g, '<br>');
        alertCloseCallback = typeof options.onClose === 'function' ? options.onClose : null;
        alertModalEl.style.display = 'flex';
    }

    function closeAlertModal() {
        if (alertModalEl) alertModalEl.style.display = 'none';
        if (alertCloseCallback) {
            const cb = alertCloseCallback;
            alertCloseCallback = null;
            cb();
        }
    }

    function openRerollModal() {
        if (!currentGift || isSpinning) return;
        const existingCount = Array.isArray(currentGift.winners) ? currentGift.winners.length : 0;
        if (existingCount === 0) return;

        if (rerollModalGiftNameEl) rerollModalGiftNameEl.textContent = currentGift.title || 'ของขวัญสุ่ม';
        if (rerollModalGiftCountEl) rerollModalGiftCountEl.textContent = `ผู้ได้รับรางวัลปัจจุบัน: ${existingCount} ท่าน`;
        if (rerollModalEl) rerollModalEl.style.display = 'flex';
    }

    function closeRerollModal() {
        if (rerollModalEl) rerollModalEl.style.display = 'none';
    }

    function openGiftDetailModal(gift) {
        if (!gift || !giftDetailModalEl) return;

        const { pools } = getTierEligiblePools();
        const groupedWinners = getGiftWinnersByTier(gift);
        const qGA = getGiftTierQuota(gift, TIERS[0]);
        const qAmb = getGiftTierQuota(gift, TIERS[1]);
        const qDia = getGiftTierQuota(gift, TIERS[2]);
        const totalQuota = getGiftTotalQuota(gift);
        const totalDrawn = Array.isArray(gift.winners) ? gift.winners.length : 0;
        const remainingTotal = Math.max(0, totalQuota - totalDrawn);

        if (giftDetailTitleEl) giftDetailTitleEl.textContent = gift.title || 'รายละเอียดของขวัญสุ่ม';
        if (giftDetailNameEl) giftDetailNameEl.textContent = gift.title || 'ของขวัญสุ่ม';
        if (giftDetailTotalBadgeEl) {
            giftDetailTotalBadgeEl.textContent = remainingTotal > 0
                ? `🎁 จำนวนรางวัลที่จะลุ้น: ${remainingTotal} รางวัล (ทั้งหมด ${totalQuota} รางวัล)`
                : `✅ สุ่มครบแล้วทั้งหมด ${totalQuota} รางวัล`;
        }

        const validSponsorPhoto = (gift.sponsorPhoto && !String(gift.sponsorPhoto).includes('person.png')) ? gift.sponsorPhoto : '';
        const photoSrc = gift.prizePhoto || validSponsorPhoto || '';
        if (photoSrc && giftDetailImgEl) {
            giftDetailImgEl.src = photoSrc;
            giftDetailImgEl.style.display = 'block';
            if (giftDetailFallbackEl) giftDetailFallbackEl.style.display = 'none';
            giftDetailImgEl.onerror = () => {
                giftDetailImgEl.style.display = 'none';
                if (giftDetailFallbackEl) {
                    giftDetailFallbackEl.textContent = gift.icon || '🎀';
                    giftDetailFallbackEl.style.display = 'block';
                }
            };
        } else {
            if (giftDetailImgEl) giftDetailImgEl.style.display = 'none';
            if (giftDetailFallbackEl) {
                giftDetailFallbackEl.textContent = gift.icon || '🎀';
                giftDetailFallbackEl.style.display = 'block';
            }
        }

        const dGA = (groupedWinners['Grand Ambassador'] || []).length;
        const dAmb = (groupedWinners['Ambassador'] || []).length;
        const dDia = (groupedWinners['Diamond'] || []).length;

        if (gdQuotaGAEl) gdQuotaGAEl.textContent = dGA > 0 ? `${dGA} / ${qGA} รางวัล` : `${qGA} รางวัล`;
        if (gdQuotaAmbEl) gdQuotaAmbEl.textContent = dAmb > 0 ? `${dAmb} / ${qAmb} รางวัล` : `${qAmb} รางวัล`;
        if (gdQuotaDiaEl) gdQuotaDiaEl.textContent = dDia > 0 ? `${dDia} / ${qDia} รางวัล` : `${qDia} รางวัล`;

        if (gdEligibleGAEl) gdEligibleGAEl.textContent = `${pools['Grand Ambassador'].length} ท่าน`;
        if (gdEligibleAmbEl) gdEligibleAmbEl.textContent = `${pools['Ambassador'].length} ท่าน`;
        if (gdEligibleDiaEl) gdEligibleDiaEl.textContent = `${pools['Diamond'].length} ท่าน`;

        if (btnSpinFromGiftDetailEl) {
            btnSpinFromGiftDetailEl.style.display = remainingTotal > 0 ? 'inline-flex' : 'none';
        }

        giftDetailModalEl.style.display = 'flex';

        // Restart 6s countdown progress bar animation
        if (giftDetailProgressBarEl) {
            giftDetailProgressBarEl.classList.remove('running');
            void giftDetailProgressBarEl.offsetWidth;
            giftDetailProgressBarEl.classList.add('running');
        }

        // Auto-close lightbox after 6 seconds
        if (giftDetailAutoCloseTimer) {
            clearTimeout(giftDetailAutoCloseTimer);
            giftDetailAutoCloseTimer = null;
        }
        giftDetailAutoCloseTimer = setTimeout(() => {
            closeGiftDetailModal();
        }, 6000);
    }

    function closeGiftDetailModal() {
        if (giftDetailAutoCloseTimer) {
            clearTimeout(giftDetailAutoCloseTimer);
            giftDetailAutoCloseTimer = null;
        }
        if (giftDetailProgressBarEl) {
            giftDetailProgressBarEl.classList.remove('running');
        }
        if (giftDetailModalEl) giftDetailModalEl.style.display = 'none';
    }

    // ========================================================
    // STAGE RENDERING
    // ========================================================
    function getVisibleGifts() {
        return state.getGifts().filter(g => g && g.visible !== false);
    }

    function updateHeaderAndEligibleCounts() {
        const gifts = getVisibleGifts();
        const { pools } = getTierEligiblePools();
        const totalTierEligible = pools['Grand Ambassador'].length + pools['Ambassador'].length + pools['Diamond'].length;

        if (eligibleCountTagEl) {
            eligibleCountTagEl.textContent = `ผู้มีสิทธิ์: ${totalTierEligible} คน`;
        }

        if (stageGroupIndicatorEl) {
            const currentIdx = currentGift ? gifts.findIndex(g => g.id === currentGift.id) : -1;
            const grpName = getDisplayGroupName(currentGift);
            stageGroupIndicatorEl.textContent = gifts.length > 0
                ? `${grpName} (${(currentIdx >= 0 ? currentIdx + 1 : 1)}/${gifts.length})`
                : 'Group-1 (0/0)';
        }

        TIERS.forEach(t => {
            const poolEl = document.getElementById(t.poolId);
            if (poolEl) {
                poolEl.textContent = `ผู้มีสิทธิ์: ${pools[t.key].length} คน`;
            }
        });
    }

    function buildSlotHtml(slotIndex, winner, isRolling = false) {
        if (!winner) {
            return `
                <div class="tier-winner-slot" data-slot-idx="${slotIndex}">
                    <span class="tier-slot-index">#${slotIndex + 1}</span>
                    <div class="tier-slot-info">
                        <span class="tier-slot-placeholder">รอลุ้นผู้โชคดีท่านที่ ${slotIndex + 1}...</span>
                    </div>
                </div>
            `;
        }

        const rawEmpId = String(winner.empId || winner.EmployeeID || winner.employee_id || '-').trim();
        const empId = escapeHtml(rawEmpId);
        const empName = escapeHtml(winner.empName || winner.EmpName || winner.emp_name || winner.name || '-');

        // Resolve position, branch, zone, department (fallback to member record if needed)
        let pos = String(winner.position || winner.emp_position || winner.EmpPosition || '').trim();
        let branch = String(winner.branch || winner.emp_branch || winner.EmpBranch || '').trim();
        let zone = String(winner.zone || winner.emp_zone || winner.EmpZone || '').trim();
        let dept = String(winner.department || winner.emp_rh || winner.Group || '').trim();

        if ((!pos || pos === '-' || !branch || branch === '-' || !zone || zone === '-' || !dept || dept === '-') && rawEmpId && rawEmpId !== '-') {
            const mem = state.getMembers().find(m => String(m.employee_id || m.EmployeeID || m.id || '').trim() === rawEmpId);
            if (mem) {
                if (!pos || pos === '-') pos = String(mem.emp_position || mem.EmpPosition || mem.position || '').trim();
                if (!branch || branch === '-') branch = String(mem.emp_branch || mem.EmpBranch || mem.branch || '').trim();
                if (!zone || zone === '-') zone = String(mem.emp_zone || mem.EmpZone || mem.zone || '').trim();
                if (!dept || dept === '-') dept = String(mem.emp_rh || mem.Group || mem.department || '').trim();
            }
        }

        const cleanParts = [pos, branch, zone, dept].filter(v => v && v !== '-').map(escapeHtml);
        const metaLine = cleanParts.join(' • ');

        return `
            <div class="tier-winner-slot ${isRolling ? 'rolling' : 'revealed'}" data-slot-idx="${slotIndex}">
                <span class="tier-slot-index">#${slotIndex + 1}</span>
                <div class="tier-slot-info">
                    <div class="tier-slot-top">
                        <span class="tier-slot-empid">${empId}</span>
                        <span class="tier-slot-name" title="${empName}">${empName}</span>
                    </div>
                    ${metaLine ? `<div class="tier-slot-dept" title="${metaLine}">${metaLine}</div>` : ''}
                </div>
            </div>
        `;
    }

    function renderTierColumns(gift) {
        const groupedWinners = getGiftWinnersByTier(gift);
        const grpName = getDisplayGroupName(gift);

        TIERS.forEach(t => {
            const listEl = document.getElementById(t.listId);
            const quotaEl = document.getElementById(t.quotaId);
            const groupEl = document.getElementById(t.groupId);
            const quota = getGiftTierQuota(gift, t);
            const tierWinners = groupedWinners[t.key] || [];

            if (groupEl) groupEl.textContent = grpName;
            if (quotaEl) quotaEl.textContent = `${tierWinners.length} / ${quota} ชิ้น`;

            if (!listEl) return;
            if (quota <= 0 && tierWinners.length === 0) {
                listEl.innerHTML = '<div class="tier-empty-quota">ไม่มีโควต้าในระดับนี้</div>';
                return;
            }

            const slotCount = Math.max(quota, tierWinners.length);
            let html = '';
            for (let i = 0; i < slotCount; i++) {
                html += buildSlotHtml(i, tierWinners[i] || null, false);
            }
            listEl.innerHTML = html;
        });
    }

    function updateGroup2TierButtons(gift) {
        if (!group2TierBtnBarEl) return;
        const groupedWinners = getGiftWinnersByTier(gift);

        TIERS.forEach(t => {
            const quota = getGiftTierQuota(gift, t);
            const drawn = (groupedWinners[t.key] || []).length;
            const countEl = document.getElementById(t.g2CountId);
            if (countEl) {
                countEl.textContent = `${drawn}/${quota}`;
            }
        });

        group2TierBtns.forEach(btn => {
            const tKey = btn.getAttribute('data-tier');
            btn.classList.toggle('active', tKey === activeGroup2TierKey);
        });
    }

    function renderGroup2Boxes(gift) {
        if (!randomGroup2GridEl) return;
        const tierObj = getTierObjByKey(activeGroup2TierKey);
        const groupedWinners = getGiftWinnersByTier(gift);
        const { pools } = getTierEligiblePools();
        const quota = getGiftTierQuota(gift, tierObj);
        const tierWinners = (groupedWinners[tierObj.key] || []).slice().sort((a, b) =>
            String(a.empId || '').localeCompare(String(b.empId || ''), undefined, { numeric: true })
        );
        const totalSlots = Math.max(quota, tierWinners.length);
        const eligibleCount = (pools[tierObj.key] || []).length;

        if (totalSlots <= 0) {
            randomGroup2GridEl.innerHTML = `
                <div class="random-tier-col ${tierObj.colClass}" data-chunk-idx="0">
                    <div class="tier-col-header">
                        <div class="tier-col-title-row">
                            <span class="tier-col-icon">${tierObj.icon}</span>
                            <span class="tier-col-name">${tierObj.key}</span>
                        </div>
                        <div class="tier-col-meta-row">
                            <span class="tier-quota-pill ${tierObj.pillClass}">0 / 0 ชิ้น</span>
                            <span class="tier-pool-pill">ผู้มีสิทธิ์: ${eligibleCount} คน</span>
                        </div>
                    </div>
                    <div class="tier-winners-list">
                        <div class="tier-empty-quota">ไม่มีโควต้าในระดับนี้</div>
                    </div>
                </div>
            `;
            return;
        }

        const numBoxes = Math.ceil(totalSlots / GROUP2_BOX_SIZE);
        let boxesHtml = '';

        for (let b = 0; b < numBoxes; b++) {
            const startSlot = b * GROUP2_BOX_SIZE;
            const endSlot = Math.min(startSlot + GROUP2_BOX_SIZE, totalSlots);
            const boxCapacity = endSlot - startSlot;
            let boxDrawnCount = 0;
            let slotsHtml = '';

            for (let s = startSlot; s < endSlot; s++) {
                const w = tierWinners[s] || null;
                if (w) boxDrawnCount++;
                slotsHtml += buildSlotHtml(s, w, false);
            }

            const boxTitleSuffix = numBoxes > 1 ? ` (${startSlot + 1}–${endSlot})` : '';
            boxesHtml += `
                <div class="random-tier-col ${tierObj.colClass}" data-chunk-idx="${b}">
                    <div class="tier-col-header">
                        <div class="tier-col-title-row">
                            <span class="tier-col-icon">${tierObj.icon}</span>
                            <span class="tier-col-name">${tierObj.key}${boxTitleSuffix}</span>
                        </div>
                        <div class="tier-col-meta-row">
                            <span class="tier-quota-pill ${tierObj.pillClass}" id="g2BoxQuota_${b}">${boxDrawnCount} / ${boxCapacity} ชิ้น</span>
                            <span class="tier-pool-pill">ผู้มีสิทธิ์: ${eligibleCount} คน</span>
                        </div>
                    </div>
                    <div class="tier-winners-list" id="g2BoxList_${b}">
                        ${slotsHtml}
                    </div>
                </div>
            `;
        }

        randomGroup2GridEl.innerHTML = boxesHtml;
    }

    function updateSpinButtonForCurrentGift(gift) {
        if (!gift) return;
        const groupedWinners = getGiftWinnersByTier(gift);
        const totalDrawnAll = Array.isArray(gift.winners) ? gift.winners.length : 0;

        if (isGroup2Gift(gift)) {
            const tierObj = getTierObjByKey(activeGroup2TierKey);
            const tierQuota = getGiftTierQuota(gift, tierObj);
            const tierDrawn = (groupedWinners[tierObj.key] || []).length;
            const tierRemaining = Math.max(0, tierQuota - tierDrawn);
            const isTierFullyDrawn = tierQuota > 0 && tierRemaining === 0;

            if (spinActionBtnEl) {
                spinActionBtnEl.disabled = isSpinning || isTierFullyDrawn || tierQuota === 0;
                spinActionBtnEl.classList.toggle('btn-completed', isTierFullyDrawn);
            }
            if (spinBtnIconEl && spinBtnTextEl) {
                if (tierQuota === 0) {
                    spinBtnIconEl.textContent = '⚠️';
                    spinBtnTextEl.textContent = `ไม่มีโควต้า ${tierObj.key}`;
                } else if (isTierFullyDrawn) {
                    spinBtnIconEl.textContent = '✅';
                    spinBtnTextEl.textContent = `${tierObj.key} สุ่มครบแล้ว (${tierDrawn}/${tierQuota})`;
                } else {
                    spinBtnIconEl.textContent = '🎲';
                    spinBtnTextEl.textContent = `เริ่มสุ่ม ${tierObj.key} (${tierRemaining} รางวัล)`;
                }
            }
        } else {
            const totalQuota = getGiftTotalQuota(gift);
            const remainingTotal = TIERS.reduce((sum, t) => {
                const q = getGiftTierQuota(gift, t);
                const d = (groupedWinners[t.key] || []).length;
                return sum + Math.max(0, q - d);
            }, 0);
            const isFullyDrawn = totalQuota > 0 && remainingTotal === 0;

            if (spinActionBtnEl) {
                spinActionBtnEl.disabled = isSpinning || isFullyDrawn || totalQuota === 0;
                spinActionBtnEl.classList.toggle('btn-completed', isFullyDrawn);
            }
            if (spinBtnIconEl && spinBtnTextEl) {
                if (totalQuota === 0) {
                    spinBtnIconEl.textContent = '⚠️';
                    spinBtnTextEl.textContent = 'ยังไม่ได้กำหนดโควต้าของขวัญ';
                } else if (isFullyDrawn) {
                    spinBtnIconEl.textContent = '✅';
                    spinBtnTextEl.textContent = `สุ่มครบแล้ว (${totalDrawnAll}/${totalQuota} รางวัล)`;
                } else {
                    spinBtnIconEl.textContent = '🎲';
                    spinBtnTextEl.textContent = `เริ่มสุ่มรางวัล (${remainingTotal} รางวัล) — ${gift.title}`;
                }
            }
        }

        const showReroll = totalDrawnAll > 0 && !isSpinning;
        if (btnTopRerollEl) btnTopRerollEl.style.display = showReroll ? 'inline-flex' : 'none';
        if (btnCardRerollTopEl) btnCardRerollTopEl.style.display = showReroll ? 'inline-flex' : 'none';
    }

    function loadGiftToStage(gift) {
        if (!gift) {
            currentGift = null;
            if (giftStageTitleEl) giftStageTitleEl.textContent = 'ยังไม่มีรายการของขวัญใน oneretail_gift';
            if (giftStageImgEl) giftStageImgEl.style.display = 'none';
            if (giftStageFallbackEl) {
                giftStageFallbackEl.textContent = '🎀';
                giftStageFallbackEl.style.display = 'flex';
            }
            if (spinActionBtnEl) spinActionBtnEl.disabled = true;
            if (spinBtnTextEl) spinBtnTextEl.textContent = 'ไม่มีรายการของขวัญสุ่ม';
            if (btnTopRerollEl) btnTopRerollEl.style.display = 'none';
            if (btnCardRerollTopEl) btnCardRerollTopEl.style.display = 'none';
            renderTierColumns(null);
            updateHeaderAndEligibleCounts();
            return;
        }

        const prevGiftId = currentGift ? currentGift.id : null;
        currentGift = gift;
        const grpName = getDisplayGroupName(gift);
        const isG2 = isGroup2Gift(gift);

        // When switching to a different Group-2 gift, default to first tier with quota > 0
        if (isG2 && prevGiftId !== gift.id) {
            const firstWithQuota = TIERS.find(t => getGiftTierQuota(gift, t) > 0);
            activeGroup2TierKey = firstWithQuota ? firstWithQuota.key : TIERS[0].key;
        }

        // Left showcase
        if (giftStageTitleEl) giftStageTitleEl.textContent = gift.title || 'ของขวัญสุ่ม';
        if (giftStageGroupBadgeEl) {
            giftStageGroupBadgeEl.textContent = grpName;
            giftStageGroupBadgeEl.style.display = 'inline-flex';
        }

        if (gift.prizePhoto && giftStageImgEl) {
            giftStageImgEl.src = gift.prizePhoto;
            giftStageImgEl.style.display = 'block';
            if (giftStageFallbackEl) giftStageFallbackEl.style.display = 'none';
            giftStageImgEl.onerror = () => {
                giftStageImgEl.style.display = 'none';
                if (giftStageFallbackEl) {
                    giftStageFallbackEl.textContent = gift.icon || '🎀';
                    giftStageFallbackEl.style.display = 'flex';
                }
            };
        } else {
            if (giftStageImgEl) giftStageImgEl.style.display = 'none';
            if (giftStageFallbackEl) {
                giftStageFallbackEl.textContent = gift.icon || '🎀';
                giftStageFallbackEl.style.display = 'flex';
            }
        }

        // Toggle Group-1 (3 tiers) vs Group-2 (tier selector + 10-per-box chunks)
        if (isG2) {
            if (randomTierGridEl) randomTierGridEl.style.display = 'none';
            if (randomGroup2GridEl) randomGroup2GridEl.style.display = 'flex';
            if (group2TierBtnBarEl) group2TierBtnBarEl.style.display = 'inline-flex';
            updateGroup2TierButtons(gift);
            renderGroup2Boxes(gift);
        } else {
            if (randomTierGridEl) randomTierGridEl.style.display = 'flex';
            if (randomGroup2GridEl) randomGroup2GridEl.style.display = 'none';
            if (group2TierBtnBarEl) group2TierBtnBarEl.style.display = 'none';
            renderTierColumns(gift);
        }

        updateSpinButtonForCurrentGift(gift);
        updateHeaderAndEligibleCounts();
        renderGiftCarousel();
    }

    function buildGiftCardHtml(g) {
        const total = getGiftTotalQuota(g) || 1;
        const drawn = Array.isArray(g.winners) ? g.winners.length : (parseInt(g.drawn, 10) || 0);
        const remaining = Math.max(0, total - drawn);
        const isExhausted = remaining === 0;
        const isActive = currentGift && currentGift.id === g.id;

        const validSponsorPhoto = (g.sponsorPhoto && !String(g.sponsorPhoto).includes('person.png')) ? g.sponsorPhoto : '';
        const cardPhotoSrc = g.prizePhoto || validSponsorPhoto || '';

        const fallbackHtml = `<div class="gift-card-fallback-body">
                   <span class="gift-card-fallback-emoji">${g.icon || '🎀'}</span>
                   <span class="gift-card-fallback-title">${escapeHtml(g.title)}</span>
               </div>`;

        const visualHtml = cardPhotoSrc
            ? `<img src="${escapeHtml(cardPhotoSrc)}" alt="${escapeHtml(g.title)}" class="prize-card-avatar" loading="lazy" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='flex';"><div class="gift-card-fallback-body" style="display:none;"><span class="gift-card-fallback-emoji">${g.icon || '🎀'}</span><span class="gift-card-fallback-title">${escapeHtml(g.title)}</span></div>`
            : fallbackHtml;

        return `
            <div class="prize-card-item ${isActive ? 'active' : ''} ${isExhausted ? 'drawn' : ''}"
                 data-gift-id="${escapeHtml(g.id)}" title="${escapeHtml(g.title)} (คงเหลือ ${remaining}/${total})">
                <span class="prize-card-qty-badge available" style="${isExhausted ? 'display: none;' : ''}" title="คงเหลือ ${remaining} / ${total} รางวัล">${remaining}</span>
                ${visualHtml}
                <div class="prize-card-status-pill ${isExhausted ? 'drawn' : 'waiting'}">
                    ${isExhausted ? '✓ สุ่มแล้ว' : 'รอลุ้น'}
                </div>
            </div>
        `;
    }

    function bindGiftCardClicks(container) {
        if (!container) return;
        container.querySelectorAll('.prize-card-item').forEach(card => {
            card.addEventListener('click', () => {
                if (isSpinning) return;
                const gid = card.getAttribute('data-gift-id');
                const found = state.getGifts().find(g => g.id === gid);
                if (found) {
                    if (sound && !isMuted) sound.playClick();
                    loadGiftToStage(found);
                    openGiftDetailModal(found);
                }
            });
        });
    }

    function renderGiftCarousel() {
        if (!giftCardsLeftEl && !giftCardsRightEl) return;
        const gifts = getVisibleGifts();

        if (gifts.length === 0) {
            if (giftCardsLeftEl) giftCardsLeftEl.innerHTML = '';
            if (giftCardsRightEl) giftCardsRightEl.innerHTML = '';
            return;
        }

        const splitIdx = Math.ceil(gifts.length / 2);
        const leftGifts = gifts.slice(0, splitIdx);
        const rightGifts = gifts.slice(splitIdx);

        if (giftCardsLeftEl) {
            giftCardsLeftEl.innerHTML = leftGifts.map(buildGiftCardHtml).join('');
            bindGiftCardClicks(giftCardsLeftEl);
        }
        if (giftCardsRightEl) {
            giftCardsRightEl.innerHTML = rightGifts.map(buildGiftCardHtml).join('');
            bindGiftCardClicks(giftCardsRightEl);
        }
    }

    // ========================================================
    // TIER QUOTA DRAW ENGINE
    // ========================================================
    async function startGroup2TierDraw() {
        if (isSpinning || !currentGift) return;

        const latestGift = state.getGifts().find(g => g.id === currentGift.id);
        if (!latestGift) return;
        currentGift = latestGift;

        const tierObj = getTierObjByKey(activeGroup2TierKey);
        const groupedExisting = getGiftWinnersByTier(currentGift);
        const existing = groupedExisting[tierObj.key] || [];
        const quota = getGiftTierQuota(currentGift, tierObj);
        const need = Math.max(0, quota - existing.length);

        if (need <= 0) {
            showAlertModal(`ระดับ ${tierObj.key} สุ่มครบตามโควต้าทั้งหมดแล้ว`, { title: 'สุ่มครบแล้ว', icon: 'ℹ️' });
            return;
        }

        const { pools } = getTierEligiblePools();
        const tierPool = pools[tierObj.key] || [];
        const picked = shuffleArray(tierPool).slice(0, need);

        if (picked.length === 0) {
            showAlertModal(`ไม่พบผู้มีสิทธิ์ในตาราง oneretail_member ที่มี emp_reward = ${tierObj.key}`, {
                title: 'ไม่สามารถสุ่มรางวัลได้',
                icon: '⚠️'
            });
            return;
        }

        const shortageMsg = picked.length < need
            ? `${tierObj.key}: ต้องการ ${need} คน แต่มีผู้มีสิทธิ์เหลือ ${picked.length} คน`
            : '';

        // Lock UI
        isSpinning = true;
        if (spinActionBtnEl) spinActionBtnEl.disabled = true;
        group2TierBtns.forEach(b => { b.disabled = true; });
        if (btnTopRerollEl) btnTopRerollEl.style.display = 'none';
        if (btnCardRerollTopEl) btnCardRerollTopEl.style.display = 'none';
        if (spinBtnIconEl) spinBtnIconEl.textContent = '⏳';

        const nowIso = new Date().toISOString();
        const newWinnerRecords = [];
        const startSlotOffset = existing.length;
        const totalCount = picked.length;
        const rollMsPerSlot = (totalCount <= 5 ? 950 : (totalCount <= 12 ? 620 : 380)) + 1000;
        const pauseAfterRevealMs = totalCount <= 5 ? 300 : (totalCount <= 12 ? 200 : 120);

        // Group picked indices by box (10 per box)
        const boxGroups = new Map();
        for (let i = 0; i < totalCount; i++) {
            const globalSlotIdx = startSlotOffset + i;
            const boxIdx = Math.floor(globalSlotIdx / GROUP2_BOX_SIZE);
            if (!boxGroups.has(boxIdx)) boxGroups.set(boxIdx, []);
            boxGroups.get(boxIdx).push({ member: picked[i], slotIdx: globalSlotIdx, seq: i });
        }

        const boxIndices = Array.from(boxGroups.keys()).sort((a, b) => a - b);

        for (let bi = 0; bi < boxIndices.length; bi++) {
            const boxIdx = boxIndices[bi];
            const items = boxGroups.get(boxIdx);
            const colEl = randomGroup2GridEl ? randomGroup2GridEl.querySelector(`.random-tier-col[data-chunk-idx="${boxIdx}"]`) : null;
            const listEl = document.getElementById(`g2BoxList_${boxIdx}`);
            const quotaEl = document.getElementById(`g2BoxQuota_${boxIdx}`);
            const boxStart = boxIdx * GROUP2_BOX_SIZE;
            const boxCapacity = Math.min(GROUP2_BOX_SIZE, Math.max(quota, startSlotOffset + totalCount) - boxStart);

            if (colEl) colEl.classList.add('tier-col-drawing');

            for (let k = 0; k < items.length; k++) {
                const { member: m, slotIdx, seq } = items[k];

                if (spinBtnTextEl) {
                    spinBtnTextEl.textContent = `กำลังสุ่ม ${tierObj.key} (คนที่ ${slotIdx + 1}/${quota})...`;
                }

                if (listEl) {
                    const targetSlot = listEl.querySelector(`.tier-winner-slot[data-slot-idx="${slotIdx}"]`);
                    if (targetSlot) targetSlot.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }

                if (rollingTimer) {
                    clearInterval(rollingTimer);
                    rollingTimer = null;
                }
                let tickCount = 0;
                rollingTimer = setInterval(() => {
                    if (!listEl || tierPool.length === 0) return;
                    const slotEl = listEl.querySelector(`.tier-winner-slot[data-slot-idx="${slotIdx}"]`);
                    if (slotEl) {
                        const randMember = tierPool[Math.floor(Math.random() * tierPool.length)];
                        slotEl.outerHTML = buildSlotHtml(slotIdx, randMember, true);
                    }
                    tickCount++;
                    if (sound && !isMuted) {
                        if (typeof sound.playWheelClick === 'function') {
                            sound.playWheelClick(0.95 + (tickCount % 5) * 0.06);
                        } else if (typeof sound.playTick === 'function') {
                            sound.playTick(1.0);
                        }
                    }
                }, 95);

                await sleep(rollMsPerSlot);

                if (rollingTimer) {
                    clearInterval(rollingTimer);
                    rollingTimer = null;
                }

                const record = {
                    id: 'gw_' + Date.now() + '_g2_' + seq + '_' + Math.random().toString(36).substr(2, 4),
                    giftId: currentGift.id,
                    prizeId: currentGift.id,
                    prizeTitle: currentGift.title || 'Lucky Gift',
                    empId: String(m.EmployeeID || m.employee_id || m.id || '-').trim(),
                    empName: String(m.EmpName || m.emp_name || m.name || '-').trim(),
                    position: String(m.emp_position || m.EmpPosition || m.position || '-').trim(),
                    department: String(m.emp_rh || m.Group || m.department || '-').trim(),
                    branch: String(m.emp_branch || m.EmpBranch || m.branch || '-').trim(),
                    zone: String(m.emp_zone || m.EmpZone || m.zone || '-').trim(),
                    tier: tierObj.key,
                    wonAt: nowIso,
                    delivered: false
                };
                newWinnerRecords.push(record);

                if (listEl) {
                    const slotEl = listEl.querySelector(`.tier-winner-slot[data-slot-idx="${slotIdx}"]`);
                    if (slotEl) {
                        slotEl.outerHTML = buildSlotHtml(slotIdx, record, false);
                        const updatedEl = listEl.querySelector(`.tier-winner-slot[data-slot-idx="${slotIdx}"]`);
                        if (updatedEl) updatedEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    }
                }

                if (quotaEl) {
                    const drawnInBox = (slotIdx - boxStart) + 1;
                    quotaEl.textContent = `${drawnInBox} / ${boxCapacity} ชิ้น`;
                }

                if (sound && !isMuted) {
                    if (typeof sound.playDigitLock === 'function') sound.playDigitLock(k % 5);
                    else if (typeof sound.playDing === 'function') sound.playDing();
                }

                if (k < items.length - 1) {
                    await sleep(pauseAfterRevealMs);
                }
            }

            if (colEl) colEl.classList.remove('tier-col-drawing');

            // Mini firework after each completed box of 10 before next box
            if (bi < boxIndices.length - 1) {
                if (confetti && typeof confetti.burst === 'function') {
                    let burstX = window.innerWidth / 2;
                    let burstY = window.innerHeight * 0.35;
                    if (colEl) {
                        const rect = colEl.getBoundingClientRect();
                        burstX = rect.left + rect.width / 2;
                        burstY = rect.top + Math.min(120, rect.height * 0.35);
                    }
                    confetti.burst(burstX, burstY, 65);
                }
                if (sound && !isMuted && typeof sound.playFireworkBoom === 'function') {
                    sound.playFireworkBoom();
                }
                await sleep(900);
            }
        }

        // Save all new winners into oneretail_gift (sorted by empId ascending within this tier)
        const allGifts = state.getGifts();
        const targetGift = allGifts.find(g => g.id === currentGift.id);
        if (targetGift) {
            if (!Array.isArray(targetGift.winners)) targetGift.winners = [];
            const otherTierWinners = targetGift.winners.filter(w => normalizeRewardTier(w && (w.tier || w.emp_reward)) !== tierObj.key);
            const currentTierWinners = [
                ...targetGift.winners.filter(w => normalizeRewardTier(w && (w.tier || w.emp_reward)) === tierObj.key),
                ...newWinnerRecords
            ].sort((a, b) => String(a.empId || '').localeCompare(String(b.empId || ''), undefined, { numeric: true }));

            targetGift.winners = [...otherTierWinners, ...currentTierWinners];
            targetGift.drawn = targetGift.winners.length;
            state.saveGifts(allGifts, true);
            if (typeof FirebaseSync !== 'undefined' && typeof FirebaseSync.saveGift === 'function') {
                FirebaseSync.saveGift(targetGift).catch(err => console.warn('[Random] saveGift notice:', err));
            }
            currentGift = targetGift;
        }

        isSpinning = false;
        group2TierBtns.forEach(b => { b.disabled = false; });
        loadGiftToStage(currentGift);

        if (confetti && typeof confetti.fireworks === 'function') {
            confetti.fireworks(6000);
        }
        if (sound && !isMuted) {
            if (typeof sound.playWin === 'function') sound.playWin();
            if (typeof sound.playFireworksShow === 'function') sound.playFireworksShow(5500);
        }

        if (shortageMsg) {
            showAlertModal(
                `สุ่มผู้โชคดีระดับ ${tierObj.key} ครบเท่าที่มีสิทธิ์แล้ว (${newWinnerRecords.length} ท่าน)\nหมายเหตุ: ${shortageMsg}`,
                { title: 'สุ่มเสร็จสิ้น (ผู้มีสิทธิ์ไม่ครบโควต้า)', icon: 'ℹ️' }
            );
        }
    }

    async function startTieredDraw() {
        if (isSpinning || !currentGift) return;
        if (isGroup2Gift(currentGift)) {
            return startGroup2TierDraw();
        }

        // Refresh currentGift from latest state
        const latestGift = state.getGifts().find(g => g.id === currentGift.id);
        if (!latestGift) return;
        currentGift = latestGift;

        const groupedExisting = getGiftWinnersByTier(currentGift);
        const { pools } = getTierEligiblePools();

        // Build draw plan per tier
        const drawPlan = [];
        const shortages = [];
        let totalToDraw = 0;

        TIERS.forEach(t => {
            const quota = getGiftTierQuota(currentGift, t);
            const existing = groupedExisting[t.key] || [];
            const need = Math.max(0, quota - existing.length);
            if (need <= 0) return;

            const shuffledPool = shuffleArray(pools[t.key] || []);
            const picked = shuffledPool.slice(0, need);

            if (picked.length < need) {
                shortages.push(`${t.key}: ต้องการ ${need} คน แต่มีผู้มีสิทธิ์เหลือ ${picked.length} คน`);
            }

            if (picked.length > 0) {
                drawPlan.push({
                    tier: t,
                    startIndex: existing.length,
                    picked: picked,
                    pool: pools[t.key] || []
                });
                totalToDraw += picked.length;
            }
        });

        if (totalToDraw === 0) {
            const msg = shortages.length > 0
                ? `ไม่พบผู้มีสิทธิ์ในตาราง oneretail_member ที่ตรงตามเงื่อนไข emp_reward:\n• ${shortages.join('\n• ')}`
                : 'ของขวัญรายการนี้สุ่มครบตามโควต้าทั้งหมดแล้ว';
            showAlertModal(msg, { title: 'ไม่สามารถสุ่มรางวัลได้', icon: '⚠️' });
            return;
        }

        // Lock UI & Start Sequential Box-by-Box Draw
        isSpinning = true;
        if (spinActionBtnEl) spinActionBtnEl.disabled = true;
        if (btnTopRerollEl) btnTopRerollEl.style.display = 'none';
        if (btnCardRerollTopEl) btnCardRerollTopEl.style.display = 'none';
        if (spinBtnIconEl) spinBtnIconEl.textContent = '⏳';

        const nowIso = new Date().toISOString();
        const newWinnerRecords = [];

        for (let pIdx = 0; pIdx < drawPlan.length; pIdx++) {
            const plan = drawPlan[pIdx];
            const tier = plan.tier;
            const colEl = document.querySelector(`.random-tier-col[data-tier="${tier.key}"]`);
            const listEl = document.getElementById(tier.listId);
            const quotaEl = document.getElementById(tier.quotaId);
            const totalTierQuota = getGiftTierQuota(currentGift, tier);

            if (colEl) colEl.classList.add('tier-col-drawing');

            // Draw ONE winner slot at a time sequentially within this tier box
            const boxCount = plan.picked.length;
            const rollMsPerSlot = boxCount <= 3 ? 1300 : (boxCount <= 6 ? 950 : (boxCount <= 12 ? 650 : 380));
            const pauseAfterRevealMs = boxCount <= 3 ? 420 : (boxCount <= 6 ? 320 : (boxCount <= 12 ? 220 : 130));

            for (let i = 0; i < boxCount; i++) {
                const m = plan.picked[i];
                const slotIdx = plan.startIndex + i;

                if (spinBtnTextEl) {
                    spinBtnTextEl.textContent = `กำลังสุ่ม ${tier.key} (คนที่ ${slotIdx + 1}/${totalTierQuota})...`;
                }

                // Scroll target slot into view before rolling
                if (listEl) {
                    const targetSlot = listEl.querySelector(`.tier-winner-slot[data-slot-idx="${slotIdx}"]`);
                    if (targetSlot) {
                        targetSlot.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    }
                }

                // Roll ONLY this single slot (slightly slower pace + wheel tick sound)
                if (rollingTimer) {
                    clearInterval(rollingTimer);
                    rollingTimer = null;
                }
                let tickCount = 0;
                rollingTimer = setInterval(() => {
                    if (!listEl || plan.pool.length === 0) return;
                    const slotEl = listEl.querySelector(`.tier-winner-slot[data-slot-idx="${slotIdx}"]`);
                    if (slotEl) {
                        const randMember = plan.pool[Math.floor(Math.random() * plan.pool.length)];
                        slotEl.outerHTML = buildSlotHtml(slotIdx, randMember, true);
                    }
                    tickCount++;
                    if (sound && !isMuted) {
                        if (typeof sound.playWheelClick === 'function') {
                            sound.playWheelClick(0.95 + (tickCount % 5) * 0.06);
                        } else if (typeof sound.playTick === 'function') {
                            sound.playTick(1.0);
                        }
                    }
                }, 95);

                await sleep(rollMsPerSlot);

                if (rollingTimer) {
                    clearInterval(rollingTimer);
                    rollingTimer = null;
                }

                // Lock & reveal this winner
                const record = {
                    id: 'gw_' + Date.now() + '_' + pIdx + '_' + i + '_' + Math.random().toString(36).substr(2, 4),
                    giftId: currentGift.id,
                    prizeId: currentGift.id,
                    prizeTitle: currentGift.title || 'Lucky Gift',
                    empId: String(m.EmployeeID || m.employee_id || m.id || '-').trim(),
                    empName: String(m.EmpName || m.emp_name || m.name || '-').trim(),
                    position: String(m.emp_position || m.EmpPosition || m.position || '-').trim(),
                    department: String(m.emp_rh || m.Group || m.department || '-').trim(),
                    branch: String(m.emp_branch || m.EmpBranch || m.branch || '-').trim(),
                    zone: String(m.emp_zone || m.EmpZone || m.zone || '-').trim(),
                    tier: tier.key,
                    wonAt: nowIso,
                    delivered: false
                };
                newWinnerRecords.push(record);

                if (listEl) {
                    const slotEl = listEl.querySelector(`.tier-winner-slot[data-slot-idx="${slotIdx}"]`);
                    if (slotEl) {
                        slotEl.outerHTML = buildSlotHtml(slotIdx, record, false);
                        const updatedEl = listEl.querySelector(`.tier-winner-slot[data-slot-idx="${slotIdx}"]`);
                        if (updatedEl) {
                            updatedEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                        }
                    }
                }

                if (quotaEl) {
                    quotaEl.textContent = `${slotIdx + 1} / ${totalTierQuota} ชิ้น`;
                }

                if (sound && !isMuted) {
                    if (typeof sound.playDigitLock === 'function') {
                        sound.playDigitLock(i % 5);
                    } else if (typeof sound.playDing === 'function') {
                        sound.playDing();
                    }
                }

                if (i < boxCount - 1) {
                    await sleep(pauseAfterRevealMs);
                }
            }

            if (colEl) colEl.classList.remove('tier-col-drawing');

            // Fire mini firework burst over this completed box before moving to next box
            if (pIdx < drawPlan.length - 1) {
                if (confetti && typeof confetti.burst === 'function') {
                    let burstX = window.innerWidth / 2;
                    let burstY = window.innerHeight * 0.35;
                    if (colEl) {
                        const rect = colEl.getBoundingClientRect();
                        burstX = rect.left + rect.width / 2;
                        burstY = rect.top + Math.min(120, rect.height * 0.35);
                    }
                    confetti.burst(burstX, burstY, 65);
                }
                if (sound && !isMuted && typeof sound.playFireworkBoom === 'function') {
                    sound.playFireworkBoom();
                }
                await sleep(950);
            }
        }

        // Save all new winners into oneretail_gift in ONE single Firestore write
        const allGifts = state.getGifts();
        const targetGift = allGifts.find(g => g.id === currentGift.id);
        if (targetGift) {
            if (!Array.isArray(targetGift.winners)) targetGift.winners = [];
            targetGift.winners = [...targetGift.winners, ...newWinnerRecords];
            targetGift.drawn = targetGift.winners.length;
            state.saveGifts(allGifts, true);
            if (typeof FirebaseSync !== 'undefined' && typeof FirebaseSync.saveGift === 'function') {
                FirebaseSync.saveGift(targetGift).catch(err => console.warn('[Random] saveGift notice:', err));
            }
            currentGift = targetGift;
        }

        isSpinning = false;
        loadGiftToStage(currentGift);

        // Celebration Fireworks + Sound
        if (confetti && typeof confetti.fireworks === 'function') {
            confetti.fireworks(6000);
        }
        if (sound && !isMuted) {
            if (typeof sound.playWin === 'function') sound.playWin();
            if (typeof sound.playFireworksShow === 'function') sound.playFireworksShow(5500);
        }

        if (shortages.length > 0) {
            showAlertModal(
                `สุ่มผู้โชคดีครบเท่าที่มีสิทธิ์แล้ว (${newWinnerRecords.length} ท่าน)\nหมายเหตุ — บางระดับมีผู้มีสิทธิ์ไม่ครบตามโควต้า:\n• ${shortages.join('\n• ')}`,
                { title: 'สุ่มเสร็จสิ้น (โควต้าบางส่วนไม่ครบ)', icon: 'ℹ️' }
            );
        }
    }

    async function confirmRerollCurrentGift() {
        if (!currentGift || isSpinning) return;
        closeRerollModal();

        const allGifts = state.getGifts();
        const targetGift = allGifts.find(g => g.id === currentGift.id);
        if (!targetGift) return;

        targetGift.winners = [];
        targetGift.drawn = 0;
        state.saveGifts(allGifts, true);
        if (typeof FirebaseSync !== 'undefined' && typeof FirebaseSync.saveGift === 'function') {
            await FirebaseSync.saveGift(targetGift).catch(() => {});
        }
        currentGift = targetGift;
        loadGiftToStage(currentGift);

        // Automatically start fresh spin
        setTimeout(() => {
            startTieredDraw();
        }, 250);
    }

    // ========================================================
    // EVENT LISTENERS & INITIALIZATION
    // ========================================================
    if (spinActionBtnEl) {
        spinActionBtnEl.addEventListener('click', () => {
            startTieredDraw();
        });
    }

    group2TierBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            if (isSpinning || !currentGift || !isGroup2Gift(currentGift)) return;
            const tierKey = btn.getAttribute('data-tier');
            if (!tierKey) return;
            activeGroup2TierKey = tierKey;
            if (sound && !isMuted) sound.playClick();
            updateGroup2TierButtons(currentGift);
            renderGroup2Boxes(currentGift);
            updateSpinButtonForCurrentGift(currentGift);
        });
    });

    if (btnTopRerollEl) btnTopRerollEl.addEventListener('click', openRerollModal);
    if (btnCardRerollTopEl) btnCardRerollTopEl.addEventListener('click', openRerollModal);
    if (closeRerollModalBtnEl) closeRerollModalBtnEl.addEventListener('click', closeRerollModal);
    if (btnCancelRerollModalEl) btnCancelRerollModalEl.addEventListener('click', closeRerollModal);
    if (btnConfirmRerollModalEl) btnConfirmRerollModalEl.addEventListener('click', confirmRerollCurrentGift);

    if (closeAlertModalBtnEl) closeAlertModalBtnEl.addEventListener('click', closeAlertModal);
    if (btnConfirmAlertModalEl) btnConfirmAlertModalEl.addEventListener('click', closeAlertModal);

    if (closeGiftDetailModalBtnEl) closeGiftDetailModalBtnEl.addEventListener('click', closeGiftDetailModal);
    if (btnCloseGiftDetailFooterEl) btnCloseGiftDetailFooterEl.addEventListener('click', closeGiftDetailModal);
    if (giftDetailModalEl) {
        giftDetailModalEl.addEventListener('click', (e) => {
            if (e.target === giftDetailModalEl) closeGiftDetailModal();
        });
    }
    if (btnSpinFromGiftDetailEl) {
        btnSpinFromGiftDetailEl.addEventListener('click', () => {
            closeGiftDetailModal();
            startTieredDraw();
        });
    }

    if (soundToggleBtnEl) {
        soundToggleBtnEl.addEventListener('click', () => {
            isMuted = !isMuted;
            if (soundIconEl) soundIconEl.textContent = isMuted ? '🔇' : '🔊';
            if (sound && typeof sound.setMuted === 'function') sound.setMuted(isMuted);
        });
    }

    if (fullscreenToggleBtnEl) {
        fullscreenToggleBtnEl.addEventListener('click', () => {
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(() => {});
            } else {
                document.exitFullscreen().catch(() => {});
            }
        });
    }

    // Subscribe to realtime state updates from Firestore
    state.subscribe(event => {
        if (isSpinning) return;
        if (event.type === 'GIFTS_UPDATED' || event.type === 'MEMBERS_UPDATED' || event.type === 'STORAGE_UPDATED' || event.type === 'DRAW_ELIGIBILITY_UPDATED') {
            const gifts = getVisibleGifts();
            if (currentGift) {
                const updated = gifts.find(g => g.id === currentGift.id);
                loadGiftToStage(updated || gifts[0] || null);
            } else {
                loadGiftToStage(gifts[0] || null);
            }
        }
    });

    window.addEventListener('storage', e => {
        if (isSpinning) return;
        if (e.key === 'oneretail_gift' || e.key === 'oneretail_member' || e.key === 'oneretail_draw_eligibility_mode') {
            const gifts = getVisibleGifts();
            const updated = currentGift ? gifts.find(g => g.id === currentGift.id) : null;
            loadGiftToStage(updated || gifts[0] || null);
        }
    });

    // Initial Boot
    function initRandomStage() {
        const gifts = getVisibleGifts();
        loadGiftToStage(gifts[0] || null);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initRandomStage);
    } else {
        initRandomStage();
    }
})();
