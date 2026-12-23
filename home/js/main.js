/**
 * HOME メインコントローラー（3モード切替・カテゴリフィルタ・アニメループ・操作イベント）
 */
import { createObfuscationController } from './obfuscation.js';
import {
    mod,
    clamp,
    lerp,
    wrapDelta,
    easeInQuart,
    easeOutQuint,
    easeOutBackSoft,
    computeStaggerDelay,
    getRingMetrics,
    getGridMetrics,
    computeGridTarget,
    computeCardTarget,
    updateConnectorLines as drawConnectorLines
} from './geometry.js';
import {
    createCardElement,
    applyEntryVisual,
    createDescRenderer,
    renderGuidesView
} from './render.js';
import { createMascotController } from './mascot.js';

function initDirectory() {
    const SITE = window.SODENMIR_SITE;
    if (!SITE || !Array.isArray(SITE.HOME_PAGES)) return;

    const PAGES = SITE.HOME_PAGES;
    const getHref = SITE.getHref;

    const selectorMain = document.getElementById('selector-main');
    const ringStage = document.getElementById('ring-stage');
    const ringLayer = document.getElementById('ring-cards-layer');
    const connectorLines = document.getElementById('connector-lines');
    const connLineTop = document.getElementById('conn-line-top');
    const connLineBottom = document.getElementById('conn-line-bottom');
    const guidesView = document.getElementById('guides-view');
    const descMascot = document.getElementById('desc-mascot');

    const descCard = document.getElementById('desc-card');
    const descCardInner = document.getElementById('desc-card-inner');
    const descIcon = document.getElementById('desc-icon');
    const descJp = document.getElementById('desc-jp');
    const descEn = document.getElementById('desc-en');
    const descLead = document.getElementById('desc-lead');
    const descText = document.getElementById('desc-text');
    const descOpenBtn = document.getElementById('desc-open-btn');
    const descWipBadge = document.getElementById('desc-wip-badge');

    const modeBtns = [...document.querySelectorAll('.mode-tab[data-view-mode]')];
    const filterBtns = [...document.querySelectorAll('.cat-tab')];

    // カテゴリータブ件数を PAGES から自動同期
    filterBtns.forEach((btn) => {
        const f = btn.getAttribute('data-filter');
        const countEl = btn.querySelector('.cat-count');
        if (!countEl) return;
        const count = f === 'all' ? PAGES.length : PAGES.filter((p) => p.category === f).length;
        countEl.textContent = String(count);
    });

    let viewMode = 'ring'; // 'ring' | 'cards' | 'guides'
    let activeFilter = 'all';
    let filteredPages = PAGES.slice();

    const obfController = createObfuscationController(() => {
        if (viewMode === 'ring' && selectorMain && !selectorMain.hidden) {
            const list = [];
            if (descLead && descLead.hasAttribute('data-obf-mask')) list.push(descLead);
            if (descText && descText.hasAttribute('data-obf-mask')) list.push(descText);
            return list;
        }
        if (viewMode === 'guides' && guidesView && !guidesView.hidden) {
            return [...guidesView.querySelectorAll('[data-obf-mask]')];
        }
        return [];
    });

    function refreshConnector() {
        drawConnectorLines({
            selectorMain,
            connectorLines,
            ringStage,
            descCard,
            connLineTop,
            connLineBottom,
            viewMode,
            filteredCount: filteredPages.length
        });
    }

    const { renderDescCard, getDisplayedCode } = createDescRenderer({
        descCard,
        descCardInner,
        descIcon,
        descJp,
        descEn,
        descLead,
        descText,
        descOpenBtn,
        descWipBadge,
        getHref,
        onRendered: () => {
            obfController.sync();
            refreshConnector();
        }
    });

    const mascot = createMascotController(descMascot);

    let targetPos = 0;
    let scrollPos = 0;
    let activeIdx = 0;

    let activeEntries = [];
    let exitingEntries = [];
    let transitionEndTime = 0;
    let dealCtx = null;
    let collectCtx = null;

    let snapTimer = null;
    let wheelAccum = 0;
    let isWheeling = false;
    let wheelIdleTimer = null;
    let isKeying = false;
    let keyIdleTimer = null;
    let descUpdateTimer = null;
    let modeTimers = [];

    const DRAG_THRESHOLD = 5;
    let dragging = false;
    let dragStartY = 0;
    let dragStartPos = 0;
    let dragMoved = 0;
    let suppressClick = false;
    let dragPointerId = null;
    let capturedPointer = false;

    function addModeTimer(fn, ms) {
        const id = setTimeout(() => {
            modeTimers = modeTimers.filter((t) => t !== id);
            fn();
        }, ms);
        modeTimers.push(id);
        return id;
    }

    function clearModeTimers() {
        modeTimers.forEach((id) => clearTimeout(id));
        modeTimers = [];
    }

    function makeCard(item) {
        return createCardElement(item, {
            getHref,
            onCardClick: (e, clickedItem) => {
                // カード一覧モードでは常に1クリックで直接リンク遷移
                if (viewMode === 'cards') return;
                if (viewMode !== 'ring') {
                    e.preventDefault();
                    return;
                }
                if (suppressClick) {
                    e.preventDefault();
                    return;
                }
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                const idx = filteredPages.findIndex((p) => p.code === clickedItem.code);
                if (idx < 0) {
                    e.preventDefault();
                    return;
                }
                if (idx !== activeIdx) {
                    e.preventDefault();
                    rotateToIndex(idx);
                }
            }
        });
    }

    // =====================================================================
    // 停止判定 ＆ 停止後 100ms 遅延更新（リングモード専用）
    // =====================================================================
    function isRingSettled() {
        if (viewMode !== 'ring') return false;
        if (dragging || isWheeling || isKeying) return false;
        if (Math.abs(targetPos - scrollPos) > 0.035) return false;
        if (transitionEndTime > 0 || exitingEntries.length > 0 || dealCtx !== null || collectCtx !== null) return false;
        if (activeEntries.some((e) => e.anim !== null)) return false;
        return true;
    }

    function cancelDescPending() {
        if (descUpdateTimer !== null) {
            clearTimeout(descUpdateTimer);
            descUpdateTimer = null;
        }
    }

    function scheduleDescUpdate() {
        if (!isRingSettled()) {
            cancelDescPending();
            return;
        }
        const item = filteredPages[activeIdx];
        if (!item || item.code === getDisplayedCode()) {
            cancelDescPending();
            return;
        }
        if (descUpdateTimer !== null) return;

        descUpdateTimer = setTimeout(() => {
            descUpdateTimer = null;
            if (!isRingSettled()) return;
            const current = filteredPages[activeIdx];
            if (current && current.code !== getDisplayedCode()) {
                renderDescCard(current, true);
            }
        }, 100);
    }

    function syncSelectionUI(idx) {
        const N = filteredPages.length;
        if (!N) return;
        activeIdx = mod(idx, N);
        const item = filteredPages[activeIdx];
        if (connectorLines) connectorLines.setAttribute('data-card', item.category);

        if (!isRingSettled()) {
            cancelDescPending();
        } else {
            scheduleDescUpdate();
        }
    }

    function layoutRing(now = performance.now()) {
        const N = filteredPages.length;
        const isCardsMode = viewMode === 'cards';
        const ringMetrics = isCardsMode ? null : getRingMetrics(ringStage);
        const gridMetrics = isCardsMode ? getGridMetrics(ringStage, N) : null;
        const actualStageH = isCardsMode ? (ringStage.clientHeight || gridMetrics.stageH) : 0;

        if (!isCardsMode && viewMode === 'ring' && N > 0 && !dealCtx && !collectCtx) {
            const currentNearest = mod(Math.round(scrollPos), N);
            if (currentNearest !== activeIdx) {
                syncSelectionUI(currentNearest);
            }
        }

        let stillAnimating = false;

        // 1. 退出中カード（easeInQuart で左方向 -300px へ抜き取り）
        if (exitingEntries.length > 0) {
            const remainingExit = [];
            for (const entry of exitingEntries) {
                const anim = entry.anim;
                const rawT = (now - anim.startTime - anim.delay) / anim.duration;
                const t = clamp(rawT, 0, 1);
                const e = easeInQuart(t);
                const x = anim.fromX - 300 * e;
                const y = anim.fromY;
                const opacity = anim.fromOpacity * (1 - e);

                applyEntryVisual(
                    entry,
                    x, y, opacity,
                    anim.fromSat, anim.fromBri,
                    anim.zIndex,
                    true, false, anim.scale || 1
                );

                if (t < 1) {
                    stillAnimating = true;
                    remainingExit.push(entry);
                } else {
                    entry.el.remove();
                }
            }
            exitingEntries = remainingExit;
        }

        // 2. アクティブリスト内カード
        const dealProgressScroll = dealCtx
            ? dealCtx.startPos + (dealCtx.stepMs > 0 ? clamp((now - dealCtx.startTime) / dealCtx.stepMs, 0, Math.max(0, N - 1)) : 0)
            : 0;
        const curCollectPos = collectCtx
            ? collectCtx.startPos - (collectCtx.stepMs > 0 ? clamp((now - collectCtx.startTime) / collectCtx.stepMs, 0, Math.max(0, N - 1)) : 0)
            : 0;

        for (let i = 0; i < activeEntries.length; i++) {
            const entry = activeEntries[i];
            const target = isCardsMode
                ? computeGridTarget(i, gridMetrics, actualStageH)
                : computeCardTarget(i, scrollPos, N, ringMetrics);
            const targetScale = isCardsMode ? gridMetrics.fitScale : ringMetrics.fitScale;
            const anim = entry.anim;

            if (!anim) {
                applyEntryVisual(
                    entry,
                    target.x, target.y, target.opacity,
                    target.sat, target.bri,
                    target.zIndex, target.isBack, target.isActive, targetScale
                );
                continue;
            }

            if (anim.mode === 'deal') {
                if (now < anim.dealTime) {
                    const rt = computeCardTarget(i, dealProgressScroll, N, dealCtx.metrics);
                    applyEntryVisual(
                        entry,
                        rt.x + dealCtx.offsetX,
                        rt.y + dealCtx.offsetY,
                        rt.opacity, rt.sat, rt.bri,
                        rt.zIndex, rt.isBack, rt.isActive,
                        dealCtx.metrics.fitScale
                    );
                    stillAnimating = true;
                    continue;
                }

                if (!anim.launched) {
                    anim.launched = true;
                    anim.fromX = entry.curX;
                    anim.fromY = entry.curY;
                    anim.fromOpacity = entry.curOpacity;
                    anim.fromSat = entry.curSat;
                    anim.fromBri = entry.curBri;
                    anim.fromScale = entry.curScale || dealCtx.metrics.fitScale;
                }

                const t = clamp((now - anim.dealTime) / anim.duration, 0, 1);
                const e = easeOutQuint(t);
                const x = lerp(anim.fromX, target.x, e);
                const y = lerp(anim.fromY, target.y, e);
                const opacity = lerp(anim.fromOpacity, 1, e);
                const sat = lerp(anim.fromSat, 1, e);
                const bri = lerp(anim.fromBri, 1, e);
                const scale = lerp(anim.fromScale, targetScale, e);

                applyEntryVisual(
                    entry,
                    x, y, opacity, sat, bri,
                    t < 1 ? 260 + i : target.zIndex,
                    false, false, scale
                );

                if (t < 1) {
                    stillAnimating = true;
                } else {
                    entry.anim = null;
                }
                continue;
            }

            if (anim.mode === 'collect') {
                if (now < anim.collectTime) {
                    applyEntryVisual(
                        entry,
                        anim.fromX, anim.fromY, 1, 1, 1,
                        220 + i,
                        false, false, anim.fromScale
                    );
                    stillAnimating = true;
                    continue;
                }

                const rt = computeCardTarget(i, curCollectPos, N, collectCtx.metrics);
                const elapsed = now - anim.collectTime;
                if (elapsed < anim.duration) {
                    const p = easeOutQuint(clamp(elapsed / anim.duration, 0, 1));
                    const x = lerp(anim.fromX, rt.x, p);
                    const y = lerp(anim.fromY, rt.y, p);
                    const opacity = lerp(1, rt.opacity, p);
                    const sat = lerp(1, rt.sat, p);
                    const bri = lerp(1, rt.bri, p);
                    const scale = lerp(anim.fromScale, collectCtx.metrics.fitScale, p);
                    const zIndex = Math.round(lerp(220 + i, rt.zIndex, p));

                    applyEntryVisual(entry, x, y, opacity, sat, bri, zIndex, rt.isBack, false, scale);
                    stillAnimating = true;
                } else {
                    applyEntryVisual(
                        entry,
                        rt.x, rt.y, rt.opacity, rt.sat, rt.bri,
                        rt.zIndex, rt.isBack, rt.isActive,
                        collectCtx.metrics.fitScale
                    );
                    if (now < transitionEndTime) {
                        stillAnimating = true;
                    } else {
                        entry.anim = null;
                    }
                }
                continue;
            }

            const rawT = (now - anim.startTime - anim.delay) / anim.duration;
            const t = clamp(rawT, 0, 1);

            if (anim.mode === 'stay') {
                const e = easeOutQuint(t);
                const x = lerp(anim.fromX, target.x, e);
                const y = lerp(anim.fromY, target.y, e);
                const opacity = lerp(anim.fromOpacity, target.opacity, e);
                const sat = lerp(anim.fromSat, target.sat, e);
                const bri = lerp(anim.fromBri, target.bri, e);
                const scale = lerp(anim.fromScale || targetScale, targetScale, e);

                applyEntryVisual(
                    entry,
                    x, y, opacity, sat, bri,
                    target.zIndex, target.isBack, target.isActive, scale
                );
            } else if (anim.mode === 'enter') {
                const ePos = easeOutBackSoft(t);
                const eAlpha = easeOutQuint(t);
                const startX = target.x - 300;
                const x = lerp(startX, target.x, ePos);
                const y = target.y;
                const opacity = target.opacity * eAlpha;

                applyEntryVisual(
                    entry,
                    x, y, opacity, target.sat, target.bri,
                    target.zIndex, target.isBack, target.isActive, targetScale
                );
            }

            if (t < 1) {
                stillAnimating = true;
            } else {
                entry.anim = null;
            }
        }

        if (!stillAnimating && now >= transitionEndTime) {
            transitionEndTime = 0;
            dealCtx = null;
            if (collectCtx) {
                scrollPos = activeIdx;
                targetPos = activeIdx;
                collectCtx = null;
                document.body.classList.remove('is-collecting');
                layoutRing(now);
            }
        }
    }

    // 現在表示中カードのドキュメント座標を保存（モード/高さ変更間のFLIP用）
    function snapshotScreenCoords() {
        const stageRect = ringStage.getBoundingClientRect();
        const scrollY = window.scrollY;
        const scrollX = window.scrollX;
        const stageDocCenterY = stageRect.top + scrollY + stageRect.height / 2;
        const stageDocLeft = stageRect.left + scrollX;
        const map = new Map();
        activeEntries.forEach((entry) => {
            map.set(entry.item.code, {
                docX: stageDocLeft + entry.curX,
                docY: stageDocCenterY + entry.curY,
                opacity: entry.curOpacity,
                sat: entry.curSat,
                bri: entry.curBri,
                scale: entry.curScale || 1
            });
        });
        return { stageRect, stageDocLeft, stageDocCenterY, map };
    }

    function getStageDocOrigin() {
        const r = ringStage.getBoundingClientRect();
        return {
            docLeft: r.left + window.scrollX,
            docCenterY: r.top + window.scrollY + r.height / 2
        };
    }

    // =====================================================================
    // カテゴリーフィルター切替（全3モード対応）
    // =====================================================================
    function switchCategoryFilter(nextFilter, preserveCode) {
        const now = performance.now();

        if (activeEntries.length > 0 && viewMode !== 'guides') {
            layoutRing(now);
        }
        if (exitingEntries.length > 0) {
            exitingEntries.forEach((e) => e.el.remove());
            exitingEntries = [];
        }

        const prevFilter = activeFilter;
        activeFilter = nextFilter;
        mascot.syncVisibility(activeFilter);
        filteredPages = activeFilter === 'all'
            ? PAGES.slice()
            : PAGES.filter((p) => p.category === activeFilter);

        const N = filteredPages.length;
        let startIdx = 0;
        if (preserveCode) {
            const found = filteredPages.findIndex((p) => p.code === preserveCode);
            if (found >= 0) startIdx = found;
        }
        targetPos = startIdx;
        scrollPos = startIdx;
        activeIdx = startIdx;

        if (viewMode === 'guides') {
            if (prevFilter !== nextFilter) {
                renderGuidesView(guidesView, filteredPages, {
                    getHref,
                    syncObfuscation: obfController.sync,
                    withSplat: true
                });
            }
            return;
        }

        const prevEntries = activeEntries;
        const prevMap = new Map();
        prevEntries.forEach((entry) => prevMap.set(entry.item.code, entry));

        // 初回生成時
        if (prevEntries.length === 0) {
            ringLayer.innerHTML = '';
            activeEntries = filteredPages.map((item) => {
                const el = makeCard(item);
                ringLayer.appendChild(el);
                return {
                    item, el,
                    curX: 0, curY: 0, curOpacity: 1, curSat: 1, curBri: 1, curScale: 1,
                    exiting: false, anim: null
                };
            });
            syncSelectionUI(startIdx);
            layoutRing(now);
            if (viewMode === 'ring') {
                renderDescCard(filteredPages[startIdx], false);
            }
            return;
        }

        cancelDescPending();
        dealCtx = null;
        collectCtx = null;
        document.body.classList.remove('is-collecting');

        let snap = null;
        let newOrigin = null;
        if (viewMode === 'cards') {
            snap = snapshotScreenCoords();
            const gm = getGridMetrics(ringStage, N);
            ringStage.style.height = `${gm.stageH}px`;
            newOrigin = getStageDocOrigin();
        }

        const nextCodeSet = new Set(filteredPages.map((p) => p.code));
        const stayList = [];
        const enterList = [];
        const exitList = [];
        const isCards = viewMode === 'cards';
        const ringM = isCards ? null : getRingMetrics(ringStage);
        const gridM = isCards ? getGridMetrics(ringStage, N) : null;
        const stageH = isCards ? (ringStage.clientHeight || gridM.stageH) : 0;

        const nextEntries = filteredPages.map((item, i) => {
            const existing = prevMap.get(item.code);
            const target = isCards
                ? computeGridTarget(i, gridM, stageH)
                : computeCardTarget(i, scrollPos, N, ringM);

            if (existing) {
                existing.exiting = false;
                let fromX = existing.curX;
                let fromY = existing.curY;
                let fromScale = existing.curScale || 1;
                if (snap && newOrigin) {
                    const s = snap.map.get(item.code);
                    if (s) {
                        fromX = s.docX - newOrigin.docLeft;
                        fromY = s.docY - newOrigin.docCenterY;
                        fromScale = s.scale;
                    }
                }
                const entry = {
                    item,
                    el: existing.el,
                    curX: fromX,
                    curY: fromY,
                    curOpacity: existing.curOpacity,
                    curSat: existing.curSat,
                    curBri: existing.curBri,
                    curScale: fromScale,
                    exiting: false,
                    anim: null,
                    _targetY: target.y
                };
                stayList.push(entry);
                return entry;
            }

            const el = makeCard(item);
            el.style.opacity = '0';
            ringLayer.appendChild(el);
            const entry = {
                item, el,
                curX: target.x - 300,
                curY: target.y,
                curOpacity: 0,
                curSat: target.sat,
                curBri: target.bri,
                curScale: isCards ? gridM.fitScale : ringM.fitScale,
                exiting: false,
                anim: null,
                _targetY: target.y
            };
            enterList.push(entry);
            return entry;
        });

        prevEntries.forEach((entry) => {
            if (!nextCodeSet.has(entry.item.code)) {
                entry.exiting = true;
                entry.el.style.pointerEvents = 'none';
                if (snap && newOrigin) {
                    const s = snap.map.get(entry.item.code);
                    if (s) {
                        entry.curX = s.docX - newOrigin.docLeft;
                        entry.curY = s.docY - newOrigin.docCenterY;
                        entry.curScale = s.scale;
                    }
                }
                exitList.push(entry);
            }
        });

        exitList.sort((a, b) => a.curY - b.curY);
        enterList.sort((a, b) => a._targetY - b._targetY);

        const pattern = stayList.length === 0
            ? 'replace'
            : (exitList.length > 0 ? 'narrow' : 'expand');

        let maxEnd = now;

        if (pattern === 'narrow') {
            exitList.forEach((entry, k) => {
                const delay = computeStaggerDelay(k, exitList.length, 24, 30, 220);
                const duration = 340;
                entry.anim = {
                    mode: 'exit',
                    startTime: now,
                    delay,
                    duration,
                    fromX: entry.curX,
                    fromY: entry.curY,
                    fromOpacity: entry.curOpacity,
                    fromSat: entry.curSat,
                    fromBri: entry.curBri,
                    scale: entry.curScale || 1,
                    zIndex: Number(entry.el.style.zIndex || 50)
                };
                maxEnd = Math.max(maxEnd, now + delay + duration);
            });
            stayList.forEach((entry) => {
                const delay = 280;
                const duration = 420;
                entry.anim = {
                    mode: 'stay',
                    startTime: now,
                    delay,
                    duration,
                    fromX: entry.curX,
                    fromY: entry.curY,
                    fromOpacity: entry.curOpacity,
                    fromSat: entry.curSat,
                    fromBri: entry.curBri,
                    fromScale: entry.curScale || 1
                };
                maxEnd = Math.max(maxEnd, now + delay + duration);
            });
        } else if (pattern === 'expand') {
            stayList.forEach((entry) => {
                const delay = 0;
                const duration = 380;
                entry.anim = {
                    mode: 'stay',
                    startTime: now,
                    delay,
                    duration,
                    fromX: entry.curX,
                    fromY: entry.curY,
                    fromOpacity: entry.curOpacity,
                    fromSat: entry.curSat,
                    fromBri: entry.curBri,
                    fromScale: entry.curScale || 1
                };
                maxEnd = Math.max(maxEnd, now + delay + duration);
            });
            enterList.forEach((entry, k) => {
                const delay = 180 + computeStaggerDelay(k, enterList.length, 24, 30, 260);
                const duration = 420;
                entry.anim = {
                    mode: 'enter',
                    startTime: now,
                    delay,
                    duration
                };
                maxEnd = Math.max(maxEnd, now + delay + duration);
            });
        } else {
            let maxExitOffset = 0;
            exitList.forEach((entry, k) => {
                const delay = computeStaggerDelay(k, exitList.length, 24, 30, 220);
                const duration = 340;
                maxExitOffset = Math.max(maxExitOffset, delay + duration);
                entry.anim = {
                    mode: 'exit',
                    startTime: now,
                    delay,
                    duration,
                    fromX: entry.curX,
                    fromY: entry.curY,
                    fromOpacity: entry.curOpacity,
                    fromSat: entry.curSat,
                    fromBri: entry.curBri,
                    scale: entry.curScale || 1,
                    zIndex: Number(entry.el.style.zIndex || 50)
                };
                maxEnd = Math.max(maxEnd, now + delay + duration);
            });
            const enterStartOffset = maxExitOffset + 70;
            enterList.forEach((entry, k) => {
                const delay = enterStartOffset + computeStaggerDelay(k, enterList.length, 26, 32, 260);
                const duration = 420;
                entry.anim = {
                    mode: 'enter',
                    startTime: now,
                    delay,
                    duration
                };
                maxEnd = Math.max(maxEnd, now + delay + duration);
            });
        }

        activeEntries = nextEntries;
        exitingEntries = exitList;
        transitionEndTime = maxEnd + 20;

        syncSelectionUI(startIdx);
        layoutRing(now);
    }

    // =====================================================================
    // 3モード切替（全6通りの遷移を滑らかに制御）
    // =====================================================================
    function syncModeTabButtons(mode) {
        modeBtns.forEach((btn) => {
            const isActive = btn.getAttribute('data-view-mode') === mode;
            btn.classList.toggle('is-active', isActive);
            btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });
    }

    function setSidePanelsHidden(hidden) {
        if (connectorLines) connectorLines.classList.toggle('is-panel-hidden', hidden);
        if (descCard) descCard.classList.toggle('is-panel-hidden', hidden);
    }

    function rebuildEntriesForCurrentFilter() {
        ringLayer.innerHTML = '';
        exitingEntries = [];
        activeEntries = filteredPages.map((item) => {
            const el = makeCard(item);
            el.style.opacity = '0';
            ringLayer.appendChild(el);
            return {
                item, el,
                curX: -300, curY: 0, curOpacity: 0, curSat: 1, curBri: 1, curScale: 1,
                exiting: false, anim: null
            };
        });
    }

    function switchViewMode(nextMode) {
        if (nextMode === viewMode) return;

        const prevMode = viewMode;
        const now = performance.now();

        clearModeTimers();
        cancelDescPending();
        dragging = false;
        ringStage.classList.remove('is-dragging');
        isWheeling = false;
        isKeying = false;

        if (prevMode !== 'guides' && activeEntries.length > 0) {
            layoutRing(now);
        }
        if (exitingEntries.length > 0) {
            exitingEntries.forEach((e) => e.el.remove());
            exitingEntries = [];
        }
        dealCtx = null;
        collectCtx = null;
        document.body.classList.remove('is-collecting');

        viewMode = nextMode;
        syncModeTabButtons(nextMode);
        obfController.sync();

        const N = filteredPages.length;

        // 1. ring -> cards
        if (prevMode === 'ring' && nextMode === 'cards') {
            setSidePanelsHidden(true);

            addModeTimer(() => {
                const tNow = performance.now();
                if (activeEntries.length > 0) layoutRing(tNow);

                const prevMetrics = getRingMetrics(ringStage);
                const prevSnap = snapshotScreenCoords();
                const dealStartIdx = activeIdx;

                document.body.setAttribute('data-view-mode', 'cards');
                selectorMain.hidden = false;
                guidesView.hidden = true;
                setSidePanelsHidden(false);

                const gm = getGridMetrics(ringStage, N);
                ringStage.style.height = `${gm.stageH}px`;
                const nextOrigin = getStageDocOrigin();

                const offsetX = prevSnap.stageDocLeft - nextOrigin.docLeft;
                const offsetY = prevSnap.stageDocCenterY - nextOrigin.docCenterY;

                const stepMs = N <= 6 ? 50 : Math.max(24, Math.min(34, Math.round(620 / N)));
                const duration = 300;
                const orderIdxByItem = new Map();
                for (let k = 0; k < N; k++) {
                    orderIdxByItem.set(mod(dealStartIdx + k, N), k);
                }

                dealCtx = {
                    startTime: tNow,
                    startPos: scrollPos,
                    stepMs,
                    metrics: prevMetrics,
                    offsetX,
                    offsetY,
                    N
                };

                let maxEnd = tNow;
                activeEntries.forEach((entry, i) => {
                    const k = orderIdxByItem.get(i) ?? i;
                    const dealTime = tNow + (N <= 1 ? 0 : k * stepMs);
                    const s = prevSnap.map.get(entry.item.code);
                    if (s) {
                        entry.curX = s.docX - nextOrigin.docLeft;
                        entry.curY = s.docY - nextOrigin.docCenterY;
                    }
                    entry.anim = {
                        mode: 'deal',
                        dealTime,
                        duration,
                        launched: false
                    };
                    maxEnd = Math.max(maxEnd, dealTime + duration);
                });

                transitionEndTime = maxEnd + 20;
                layoutRing(tNow);
            }, 160);
            return;
        }

        // 2. cards -> ring
        if (prevMode === 'cards' && nextMode === 'ring') {
            const snap = snapshotScreenCoords();

            if (window.scrollY > 0) {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }

            document.body.setAttribute('data-view-mode', 'ring');
            document.body.classList.add('is-collecting');
            selectorMain.hidden = false;
            guidesView.hidden = true;
            ringStage.style.height = '';
            setSidePanelsHidden(true);

            targetPos = activeIdx;
            scrollPos = activeIdx;
            const currentItem = filteredPages[activeIdx];
            if (currentItem) {
                renderDescCard(currentItem, false);
                if (connectorLines) connectorLines.setAttribute('data-card', currentItem.category);
            }
            obfController.sync();

            const rm = getRingMetrics(ringStage);
            const stepMs = N <= 6 ? 50 : Math.max(24, Math.min(34, Math.round(620 / N)));
            const duration = 300;
            const collectOrderByIdx = new Map();
            for (let r = 0; r < N; r++) {
                collectOrderByIdx.set(mod(activeIdx + (N - 1 - r), N), r);
            }

            collectCtx = {
                startTime: now,
                startPos: activeIdx + Math.max(0, N - 1),
                stepMs,
                metrics: rm,
                N
            };

            const nextOrigin = getStageDocOrigin();
            let maxEnd = now;

            activeEntries.forEach((entry, i) => {
                const s = snap.map.get(entry.item.code);
                if (s) {
                    entry.curX = s.docX - nextOrigin.docLeft;
                    entry.curY = s.docY - nextOrigin.docCenterY;
                    entry.curOpacity = s.opacity;
                    entry.curSat = s.sat;
                    entry.curBri = s.bri;
                    entry.curScale = s.scale;
                }
                const r = collectOrderByIdx.get(i) ?? 0;
                const collectTime = now + (N <= 1 ? 0 : r * stepMs);
                entry.anim = {
                    mode: 'collect',
                    collectTime,
                    duration,
                    fromX: entry.curX,
                    fromY: entry.curY,
                    fromScale: entry.curScale || 1
                };
                maxEnd = Math.max(maxEnd, collectTime + duration);
            });

            transitionEndTime = maxEnd;
            layoutRing(now);

            const panelShowDelay = Math.max(180, Math.max(0, N - 1) * stepMs + 140);
            addModeTimer(() => {
                setSidePanelsHidden(false);
                refreshConnector();
            }, panelShowDelay);
            return;
        }

        // 3. ring -> guides
        if (prevMode === 'ring' && nextMode === 'guides') {
            setSidePanelsHidden(true);

            const sorted = activeEntries.slice().sort((a, b) => a.curY - b.curY);
            let maxExitOffset = 0;
            sorted.forEach((entry, k) => {
                const delay = computeStaggerDelay(k, sorted.length, 18, 22, 180);
                const duration = 280;
                maxExitOffset = Math.max(maxExitOffset, delay + duration);
                entry.exiting = true;
                entry.el.style.pointerEvents = 'none';
                entry.anim = {
                    mode: 'exit',
                    startTime: now,
                    delay,
                    duration,
                    fromX: entry.curX,
                    fromY: entry.curY,
                    fromOpacity: entry.curOpacity,
                    fromSat: entry.curSat,
                    fromBri: entry.curBri,
                    scale: entry.curScale || 1,
                    zIndex: Number(entry.el.style.zIndex || 50)
                };
            });

            exitingEntries = sorted;
            activeEntries = [];
            transitionEndTime = now + maxExitOffset + 20;
            layoutRing(now);

            addModeTimer(() => {
                if (exitingEntries.length > 0) {
                    exitingEntries.forEach((e) => e.el.remove());
                    exitingEntries = [];
                }
                document.body.setAttribute('data-view-mode', 'guides');
                selectorMain.hidden = true;
                setSidePanelsHidden(false);
                guidesView.hidden = false;
                renderGuidesView(guidesView, filteredPages, {
                    getHref,
                    syncObfuscation: obfController.sync,
                    withSplat: true
                });
            }, maxExitOffset + 50);
            return;
        }

        // 4. cards -> guides
        if (prevMode === 'cards' && nextMode === 'guides') {
            const sorted = activeEntries.slice().sort((a, b) => a.curY - b.curY);
            let maxExitOffset = 0;
            sorted.forEach((entry, k) => {
                const delay = computeStaggerDelay(k, sorted.length, 16, 20, 180);
                const duration = 260;
                maxExitOffset = Math.max(maxExitOffset, delay + duration);
                entry.exiting = true;
                entry.el.style.pointerEvents = 'none';
                entry.anim = {
                    mode: 'exit',
                    startTime: now,
                    delay,
                    duration,
                    fromX: entry.curX,
                    fromY: entry.curY,
                    fromOpacity: entry.curOpacity,
                    fromSat: entry.curSat,
                    fromBri: entry.curBri,
                    scale: entry.curScale || 1,
                    zIndex: Number(entry.el.style.zIndex || 20)
                };
            });

            exitingEntries = sorted;
            activeEntries = [];
            transitionEndTime = now + maxExitOffset + 20;
            layoutRing(now);

            addModeTimer(() => {
                if (exitingEntries.length > 0) {
                    exitingEntries.forEach((e) => e.el.remove());
                    exitingEntries = [];
                }
                if (window.scrollY > 0) {
                    window.scrollTo({ top: 0, behavior: 'auto' });
                }
                document.body.setAttribute('data-view-mode', 'guides');
                selectorMain.hidden = true;
                ringStage.style.height = '';
                guidesView.hidden = false;
                renderGuidesView(guidesView, filteredPages, {
                    getHref,
                    syncObfuscation: obfController.sync,
                    withSplat: true
                });
            }, maxExitOffset + 50);
            return;
        }

        // 5. guides -> ring
        if (prevMode === 'guides' && nextMode === 'ring') {
            guidesView.classList.remove('is-entering');
            guidesView.classList.add('is-exiting');

            addModeTimer(() => {
                const tNow = performance.now();
                if (window.scrollY > 0) {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                }

                guidesView.hidden = true;
                guidesView.classList.remove('is-exiting');

                document.body.setAttribute('data-view-mode', 'ring');
                selectorMain.hidden = false;
                ringStage.style.height = '';
                setSidePanelsHidden(true);

                targetPos = activeIdx;
                scrollPos = activeIdx;
                const currentItem = filteredPages[activeIdx];
                if (currentItem) {
                    renderDescCard(currentItem, false);
                    if (connectorLines) connectorLines.setAttribute('data-card', currentItem.category);
                }
                obfController.sync();

                rebuildEntriesForCurrentFilter();
                const rm = getRingMetrics(ringStage);
                const targets = activeEntries.map((entry, i) => ({
                    entry,
                    target: computeCardTarget(i, scrollPos, N, rm)
                }));
                const sortedTargets = targets.slice().sort((a, b) => a.target.y - b.target.y);

                let maxEnterOffset = 0;
                sortedTargets.forEach(({ entry }, k) => {
                    const delay = computeStaggerDelay(k, sortedTargets.length, 24, 30, 240);
                    const duration = 400;
                    maxEnterOffset = Math.max(maxEnterOffset, delay + duration);
                    entry.anim = {
                        mode: 'enter',
                        startTime: tNow,
                        delay,
                        duration
                    };
                });

                transitionEndTime = tNow + maxEnterOffset + 20;
                layoutRing(tNow);

                addModeTimer(() => {
                    setSidePanelsHidden(false);
                    refreshConnector();
                }, Math.max(120, maxEnterOffset - 120));
            }, 160);
            return;
        }

        // 6. guides -> cards
        if (prevMode === 'guides' && nextMode === 'cards') {
            guidesView.classList.remove('is-entering');
            guidesView.classList.add('is-exiting');

            addModeTimer(() => {
                const tNow = performance.now();
                if (window.scrollY > 0) {
                    window.scrollTo({ top: 0, behavior: 'auto' });
                }

                guidesView.hidden = true;
                guidesView.classList.remove('is-exiting');

                document.body.setAttribute('data-view-mode', 'cards');
                selectorMain.hidden = false;
                setSidePanelsHidden(false);

                const gm = getGridMetrics(ringStage, N);
                ringStage.style.height = `${gm.stageH}px`;

                rebuildEntriesForCurrentFilter();
                const stageH = ringStage.clientHeight || gm.stageH;
                const targets = activeEntries.map((entry, i) => ({
                    entry,
                    target: computeGridTarget(i, gm, stageH)
                }));
                const sortedTargets = targets.slice().sort((a, b) => a.target.y - b.target.y);

                let maxEnterOffset = 0;
                sortedTargets.forEach(({ entry }, k) => {
                    const delay = computeStaggerDelay(k, sortedTargets.length, 16, 22, 220);
                    const duration = 360;
                    maxEnterOffset = Math.max(maxEnterOffset, delay + duration);
                    entry.anim = {
                        mode: 'enter',
                        startTime: tNow,
                        delay,
                        duration
                    };
                });

                transitionEndTime = tNow + maxEnterOffset + 20;
                layoutRing(tNow);
            }, 160);
        }
    }

    // =====================================================================
    // リング回転・rAF ループ・入力イベント
    // =====================================================================
    function rotateBy(step) {
        const N = filteredPages.length;
        if (viewMode !== 'ring' || N <= 1) return;
        cancelDescPending();
        targetPos = Math.round(targetPos) + step;
        syncSelectionUI(Math.round(targetPos));
    }

    function rotateToIndex(idx) {
        const N = filteredPages.length;
        if (viewMode !== 'ring' || N <= 1) return;
        cancelDescPending();
        const currentInt = Math.round(scrollPos);
        const delta = wrapDelta(idx - currentInt, N);
        targetPos = currentInt + delta;
        syncSelectionUI(idx);
    }

    function tickRing(now) {
        let needsLayout = transitionEndTime > 0 || exitingEntries.length > 0 || dealCtx !== null || collectCtx !== null;

        if (viewMode === 'ring' && !dragging) {
            const diff = targetPos - scrollPos;
            if (Math.abs(diff) > 0.001) {
                scrollPos += diff * 0.18;
                if (Math.abs(targetPos - scrollPos) < 0.0015) {
                    scrollPos = targetPos;
                }
                needsLayout = true;
            }
        }

        if (needsLayout) {
            layoutRing(now);
        }

        if (isRingSettled()) {
            scheduleDescUpdate();
        } else {
            cancelDescPending();
        }

        requestAnimationFrame(tickRing);
    }
    requestAnimationFrame(tickRing);

    // ホイール操作
    ringStage.addEventListener('wheel', (e) => {
        if (viewMode !== 'ring') return;
        e.preventDefault();
        const N = filteredPages.length;
        if (N <= 1) return;

        isWheeling = true;
        cancelDescPending();
        clearTimeout(wheelIdleTimer);
        wheelIdleTimer = setTimeout(() => {
            isWheeling = false;
            scheduleDescUpdate();
        }, 90);

        if (Math.abs(e.deltaY) >= 45 && Math.abs(wheelAccum) < 10) {
            rotateBy(e.deltaY > 0 ? 1 : -1);
            wheelAccum = 0;
        } else {
            wheelAccum += e.deltaY;
            const stepThreshold = 48;
            while (Math.abs(wheelAccum) >= stepThreshold) {
                const dir = wheelAccum > 0 ? 1 : -1;
                rotateBy(dir);
                wheelAccum -= dir * stepThreshold;
            }
        }

        clearTimeout(snapTimer);
        snapTimer = setTimeout(() => {
            wheelAccum = 0;
            targetPos = Math.round(targetPos);
        }, 120);
    }, { passive: false });

    // ドラッグ／タッチスワイプ操作
    ringStage.addEventListener('pointerdown', (e) => {
        if (viewMode !== 'ring' || e.button !== 0 || filteredPages.length <= 1) return;
        dragging = true;
        cancelDescPending();
        dragPointerId = e.pointerId;
        capturedPointer = false;
        dragStartY = e.clientY;
        dragStartPos = scrollPos;
        dragMoved = 0;
        suppressClick = false;
        ringStage.classList.add('is-dragging');
    });

    ringStage.addEventListener('pointermove', (e) => {
        if (!dragging || e.pointerId !== dragPointerId) return;
        const dy = e.clientY - dragStartY;
        dragMoved = Math.max(dragMoved, Math.abs(dy));
        if (dragMoved > DRAG_THRESHOLD) {
            if (!capturedPointer) {
                capturedPointer = true;
                try { ringStage.setPointerCapture(e.pointerId); } catch (_) {}
            }
            cancelDescPending();
            const nextPos = dragStartPos - dy / 58;
            scrollPos = nextPos;
            targetPos = nextPos;
            layoutRing(performance.now());
        }
    });

    function endDrag(e) {
        if (!dragging) return;
        dragging = false;
        ringStage.classList.remove('is-dragging');
        if (dragMoved > DRAG_THRESHOLD) {
            suppressClick = true;
            setTimeout(() => { suppressClick = false; }, 60);
            targetPos = Math.round(scrollPos);
            syncSelectionUI(Math.round(targetPos));
        }
        if (capturedPointer && e && ringStage.hasPointerCapture(e.pointerId)) {
            try { ringStage.releasePointerCapture(e.pointerId); } catch (_) {}
        }
        capturedPointer = false;
        dragPointerId = null;
        scheduleDescUpdate();
    }
    ringStage.addEventListener('pointerup', endDrag);
    ringStage.addEventListener('pointercancel', endDrag);
    ringStage.addEventListener('dragstart', (e) => e.preventDefault());

    // キーボード操作（↑↓ / Enter）
    document.addEventListener('keydown', (e) => {
        if (viewMode !== 'ring') return;
        const tag = document.activeElement ? document.activeElement.tagName : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            isKeying = true;
            cancelDescPending();
            clearTimeout(keyIdleTimer);
            keyIdleTimer = setTimeout(() => {
                isKeying = false;
                scheduleDescUpdate();
            }, 80);
            rotateBy(e.key === 'ArrowUp' ? -1 : 1);
        } else if (e.key === 'Enter') {
            const activeEl = document.activeElement;
            if (activeEl && activeEl.classList.contains('ring-card')) {
                e.preventDefault();
                const focusedEntry = activeEntries.find((entry) => entry.el === activeEl);
                const focusedIdx = focusedEntry ? activeEntries.indexOf(focusedEntry) : -1;
                if (focusedIdx >= 0 && focusedIdx !== activeIdx) {
                    rotateToIndex(focusedIdx);
                    return;
                }
                const item = filteredPages[activeIdx];
                if (item) window.location.href = getHref(item);
                return;
            }
            if (activeEl && (activeEl.tagName === 'BUTTON' || activeEl.tagName === 'A' || activeEl.tagName === 'SUMMARY')) {
                if (activeEl !== ringStage) return;
            }
            e.preventDefault();
            const item = filteredPages[activeIdx];
            if (item) window.location.href = getHref(item);
        }
    });

    // 3モード切替タブ
    modeBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            const nextMode = btn.getAttribute('data-view-mode');
            if (!nextMode || nextMode === viewMode) return;
            switchViewMode(nextMode);
        });
    });

    // カテゴリータブ切替
    filterBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            const nextFilter = btn.getAttribute('data-filter');
            if (nextFilter === activeFilter) return;
            const currentCode = filteredPages[activeIdx] ? filteredPages[activeIdx].code : null;
            filterBtns.forEach((b) => {
                const isActive = b === btn;
                b.classList.toggle('is-active', isActive);
                b.setAttribute('aria-selected', isActive ? 'true' : 'false');
            });
            switchCategoryFilter(nextFilter, currentCode);
        });
    });

    if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(() => {
            if (viewMode === 'ring') {
                refreshConnector();
            } else if (viewMode === 'cards' && transitionEndTime === 0) {
                const gm = getGridMetrics(ringStage, filteredPages.length);
                ringStage.style.height = `${gm.stageH}px`;
                layoutRing(performance.now());
            }
        });
        if (ringStage) ro.observe(ringStage);
        if (descCard) ro.observe(descCard);
    }

    addEventListener('resize', () => {
        if (viewMode === 'cards' && transitionEndTime === 0) {
            const gm = getGridMetrics(ringStage, filteredPages.length);
            ringStage.style.height = `${gm.stageH}px`;
        }
        if (viewMode !== 'guides') {
            layoutRing(performance.now());
        }
        if (viewMode === 'ring') {
            refreshConnector();
        }
    });

    mascot.init();
    mascot.syncVisibility('all');
    switchCategoryFilter('all', null);
    refreshConnector();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDirectory);
} else {
    initDirectory();
}
