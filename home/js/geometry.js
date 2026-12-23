/**
 * HOME リング軌道・グリッド座標・SVG展開線計算モジュール
 */

export const mod = (n, m) => ((n % m) + m) % m;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapDelta = (d, n) => {
    let r = mod(d, n);
    if (r > n / 2) r -= n;
    return r;
};

export const easeInQuart = (t) => t * t * t * t;
export const easeOutQuint = (t) => 1 - Math.pow(1 - t, 5);
export const easeOutBackSoft = (t) => {
    const c1 = 0.85;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

export function computeStaggerDelay(k, count, minStep, maxStep, maxDelay) {
    if (count <= 1) return 0;
    const step = Math.min(maxStep, Math.max(minStep, Math.floor(maxDelay / (count - 1))));
    return Math.min(maxDelay, k * step);
}

export function getRingMetrics(ringStage) {
    const stageW = ringStage.clientWidth || 680;
    const stageH = ringStage.clientHeight || 520;
    const CARD_W = 448;
    const halfCardH = 32;
    const fitScale = stageW < 580 ? Math.min(1, Math.max(0.48, (stageW - 110) / CARD_W)) : 1;
    const renderedW = CARD_W * fitScale;
    const leftPad = Math.max(6, Math.round(8 * fitScale));
    const rightPad = Math.max(10, Math.round(14 * fitScale));
    const availSpan = Math.max(48, stageW - renderedW - leftPad - rightPad);
    const activePop = Math.min(16, Math.max(6, Math.round(availSpan * 0.08)));
    const Rx = Math.min(110, Math.max(24, Math.floor((availSpan - activePop) * 0.5)));
    const centerX = leftPad + Rx;
    const Ry = Math.max(125, Math.min(176, Math.round(stageH * 0.34)));
    return { fitScale, centerX, Rx, activePop, Ry, halfCardH };
}

export function getGridMetrics(ringStage, N) {
    const stageW = ringStage.clientWidth || 1132;
    const CARD_W = 448;
    const CARD_H = 64;
    const colGap = 12;
    const rowGap = 10;
    const topPad = 12;
    const cols = stageW >= 900 ? 3 : (stageW >= 600 ? 2 : 1);
    const maxCardW = (stageW - (cols - 1) * colGap - (cols === 1 ? 12 : 0)) / cols;
    const fitScale = Math.min(1, Math.max(0.5, maxCardW / CARD_W));
    const renderedW = CARD_W * fitScale;
    const renderedH = CARD_H * fitScale;
    const totalGridW = cols * renderedW + (cols - 1) * colGap;
    const startX = Math.max(0, Math.round((stageW - totalGridW) * 0.5));
    const rows = Math.max(1, Math.ceil(N / cols));
    const stageH = Math.max(240, Math.round(topPad * 2 + rows * renderedH + Math.max(0, rows - 1) * rowGap));
    return { stageW, stageH, cols, colGap, rowGap, topPad, fitScale, renderedW, renderedH, startX, CARD_H };
}

export function computeGridTarget(i, gm, actualStageH) {
    const row = Math.floor(i / gm.cols);
    const col = i % gm.cols;
    const x = gm.startX + col * (gm.renderedW + gm.colGap);
    const topFromStageTop = gm.topPad + row * (gm.renderedH + gm.rowGap);
    const y = topFromStageTop - actualStageH / 2 - (gm.CARD_H / 2) * (1 - gm.fitScale);
    return {
        x,
        y,
        opacity: 1,
        sat: 1,
        bri: 1,
        zIndex: 20 + i,
        isBack: false,
        isActive: false
    };
}

export function computeCardTarget(i, pos, N, m) {
    const nearestIdx = mod(Math.round(pos), N);

    if (N === 1) {
        return {
            x: m.centerX + m.Rx + m.activePop,
            y: -m.halfCardH,
            opacity: 1,
            sat: 1,
            bri: 1,
            zIndex: 215,
            isBack: false,
            isActive: true
        };
    }

    const hasBackSide = N >= 6;
    const angleStep = (Math.PI * 2) / N;
    const d = wrapDelta(i - pos, N);
    const theta = d * angleStep;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const activeFactor = Math.max(0, 1 - Math.abs(d));

    let x, y, opacity, sat, bri, isBack = false;

    if (!hasBackSide) {
        const frontness = (cosT + 1) * 0.5;
        x = m.centerX + cosT * m.Rx + activeFactor * m.activePop;
        y = sinT * m.Ry - m.halfCardH;
        opacity = 0.56 + 0.44 * frontness;
        sat = 0.42 + 0.58 * frontness;
        bri = 0.86 + 0.14 * frontness;
    } else if (cosT >= 0) {
        x = m.centerX + cosT * m.Rx + activeFactor * m.activePop;
        y = sinT * m.Ry - m.halfCardH;
        opacity = 0.46 + 0.54 * Math.pow(cosT, 0.85);
        sat = 0.35 + 0.65 * cosT;
        bri = 0.86 + 0.14 * cosT;
    } else {
        isBack = true;
        const backDepth = -cosT;
        x = m.centerX + cosT * m.Rx;
        y = sinT * m.Ry * (1 - 0.04 * backDepth) - m.halfCardH;
        opacity = 0.16 + 0.32 * (1 + cosT);
        sat = 0.25;
        bri = 0.80 + 0.08 * (1 + cosT);
    }

    const isActive = (i === nearestIdx) && !isBack;
    const zIndex = Math.round((cosT + 1) * 100) + (isActive ? 15 : 0);
    return { x, y, opacity, sat, bri, zIndex, isBack, isActive };
}

function setLineCoords(line, x1, y1, x2, y2) {
    if (!line) return;
    line.setAttribute('x1', x1.toFixed(1));
    line.setAttribute('y1', y1.toFixed(1));
    line.setAttribute('x2', x2.toFixed(1));
    line.setAttribute('y2', y2.toFixed(1));
}

export function updateConnectorLines({
    selectorMain,
    connectorLines,
    ringStage,
    descCard,
    connLineTop,
    connLineBottom,
    viewMode,
    filteredCount
}) {
    if (!selectorMain || !connectorLines || !ringStage || !descCard) return;
    if (viewMode !== 'ring' || filteredCount === 0) {
        connectorLines.style.opacity = '0';
        return;
    }
    connectorLines.style.opacity = '';

    const mainRect = selectorMain.getBoundingClientRect();
    const ringRect = ringStage.getBoundingClientRect();
    const descRect = descCard.getBoundingClientRect();
    if (ringRect.width === 0 || descRect.width === 0) return;

    const m = getRingMetrics(ringStage);
    const isHorizontal = descRect.left >= ringRect.right - 10;

    if (isHorizontal) {
        const x1 = (ringRect.left - mainRect.left) + (m.centerX + m.Rx + m.activePop + 448 * m.fitScale) - 1;
        const y1Top = (ringRect.top - mainRect.top) + ringRect.height / 2 - 31 * m.fitScale;
        const y1Bot = (ringRect.top - mainRect.top) + ringRect.height / 2 + 31 * m.fitScale;
        const x2 = (descRect.left - mainRect.left) + 1;
        const y2Top = (descRect.top - mainRect.top) + 1;
        const y2Bot = (descRect.bottom - mainRect.top) - 1;

        setLineCoords(connLineTop, x1, y1Top, x2, y2Top);
        setLineCoords(connLineBottom, x1, y1Bot, x2, y2Bot);
    } else {
        const x1Left = (ringRect.left - mainRect.left) + (m.centerX + m.Rx + m.activePop) + 16 * m.fitScale;
        const x1Right = (ringRect.left - mainRect.left) + (m.centerX + m.Rx + m.activePop + 448 * m.fitScale) - 16 * m.fitScale;
        const y1 = (ringRect.top - mainRect.top) + ringRect.height / 2 + 31 * m.fitScale;
        const x2Left = (descRect.left - mainRect.left) + 1;
        const x2Right = (descRect.right - mainRect.left) - 1;
        const y2 = (descRect.top - mainRect.top) + 1;

        setLineCoords(connLineTop, x1Left, y1, x2Left, y2);
        setLineCoords(connLineBottom, x1Right, y1, x2Right, y2);
    }
}
