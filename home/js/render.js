/**
 * HOME DOM 描画モジュール（バッジ数字SVG・カード・説明カード・ガイド一覧）
 */
import { clamp } from './geometry.js';
import { applyTextOrObf, OBF_LEAD_MASK, OBF_TEXT_MASK } from './obfuscation.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const BADGE_NUM_5X6 = {
    '0': ['.111.', '11.11', '11.11', '11.11', '11.11', '.111.'],
    '1': ['..11.', '.111.', '..11.', '..11.', '..11.', '.1111'],
    '2': ['.111.', '11.11', '...11', '..11.', '.11..', '11111'],
    '3': ['1111.', '...11', '.111.', '...11', '11.11', '.111.'],
    '4': ['..11.', '.111.', '11.11', '11111', '...11', '...11'],
    '5': ['11111', '11...', '1111.', '...11', '11.11', '.111.'],
    '6': ['.111.', '11...', '1111.', '11.11', '11.11', '.111.'],
    '7': ['11111', '11.11', '...11', '..11.', '..11.', '..11.'],
    '8': ['.111.', '11.11', '.111.', '11.11', '11.11', '.111.'],
    '9': ['.111.', '11.11', '.1111', '...11', '...11', '.111.']
};

/** 5x6 ピクセル数字2桁をアンチエイリアス無しの SVG で生成する */
export function createBadgeNumSvg(digits) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'card-num');
    svg.setAttribute('width', '12');
    svg.setAttribute('height', '6');
    svg.setAttribute('viewBox', '0 0 12 6');
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('aria-hidden', 'true');

    const text = String(digits || '').padStart(2, '0').slice(-2);
    for (let d = 0; d < 2; d++) {
        const glyph = BADGE_NUM_5X6[text[d]];
        if (!glyph) continue;
        const ox = d === 0 ? 0 : 7;
        for (let y = 0; y < glyph.length; y++) {
            const row = glyph[y];
            for (let x = 0; x < row.length; x++) {
                if (row[x] === '1') {
                    const rect = document.createElementNS(SVG_NS, 'rect');
                    rect.setAttribute('x', String(ox + x));
                    rect.setAttribute('y', String(y));
                    rect.setAttribute('width', '1');
                    rect.setAttribute('height', '1');
                    rect.setAttribute('fill', '#111133');
                    svg.appendChild(rect);
                }
            }
        }
    }
    return svg;
}

export function createCardElement(item, { getHref, onCardClick }) {
    const a = document.createElement('a');
    a.className = 'ring-card';
    a.setAttribute('data-card', item.category);
    a.href = getHref(item);
    if (item.status === 'wip') {
        a.classList.add('is-wip');
    }

    const icon = document.createElement('img');
    icon.className = 'card-icon';
    icon.src = item.icon;
    icon.width = 32;
    icon.height = 32;
    icon.alt = '';

    const digits = (String(item.code || '').split('-')[1] || '').trim();
    const numSvg = createBadgeNumSvg(digits);

    const jp = document.createElement('span');
    jp.className = 'card-jp';
    jp.textContent = item.jp;

    const en = document.createElement('span');
    en.className = 'card-en';
    en.textContent = item.en;

    a.appendChild(icon);
    a.appendChild(numSvg);
    a.appendChild(jp);
    a.appendChild(en);

    if (item.status === 'wip') {
        const wip = document.createElement('span');
        wip.className = 'card-wip-badge';
        wip.textContent = 'WIP';
        wip.setAttribute('aria-label', '準備中');
        a.appendChild(wip);
    }

    a.addEventListener('click', (e) => onCardClick(e, item));
    return a;
}

export function applyEntryVisual(entry, x, y, opacity, sat, bri, zIndex, isBack, isActive, fitScale) {
    entry.curX = x;
    entry.curY = y;
    entry.curOpacity = opacity;
    entry.curSat = sat;
    entry.curBri = bri;
    entry.curScale = fitScale;

    const card = entry.el;
    card.classList.toggle('is-active', isActive);
    card.classList.toggle('is-back', isBack);

    if (isBack || entry.exiting) {
        card.tabIndex = -1;
        card.setAttribute('aria-hidden', 'true');
    } else {
        card.removeAttribute('tabindex');
        card.removeAttribute('aria-hidden');
    }

    const tx = fitScale === 1 ? Math.round(x) : Number(x.toFixed(1));
    const ty = fitScale === 1 ? Math.round(y) : Number(y.toFixed(1));

    card.style.opacity = clamp(opacity, 0, 1).toFixed(3);
    card.style.zIndex = String(zIndex);
    card.style.setProperty('--card-sat', sat.toFixed(3));
    card.style.setProperty('--card-bri', bri.toFixed(3));
    card.style.transform = fitScale === 1
        ? `translate3d(${tx}px, ${ty}px, 0)`
        : `translate3d(${tx}px, ${ty}px, 0) scale(${fitScale.toFixed(4)})`;
}

export function createDescRenderer({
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
    onRendered
}) {
    let displayedCode = null;

    function getDisplayedCode() {
        return displayedCode;
    }

    function renderDescCard(item, animate = true) {
        if (!item) return;
        const changed = displayedCode !== null && displayedCode !== item.code;
        displayedCode = item.code;

        const isObf = Boolean(item.obfuscated);
        const isWip = item.status === 'wip';

        if (descCard) {
            descCard.setAttribute('data-card', item.category);
            descCard.classList.toggle('is-wip', isWip);
        }
        if (descIcon) descIcon.src = item.icon;
        if (descJp) descJp.textContent = item.jp;
        if (descEn) descEn.textContent = item.en;
        if (descWipBadge) descWipBadge.hidden = !isWip;

        applyTextOrObf(descLead, item.desc || item.jp, isObf, OBF_LEAD_MASK);
        applyTextOrObf(descText, item.guide || '', isObf, OBF_TEXT_MASK);
        if (descOpenBtn) descOpenBtn.href = getHref(item);

        if (animate && changed && descCardInner) {
            descCardInner.classList.remove('is-updating');
            void descCardInner.offsetWidth;
            descCardInner.classList.add('is-updating');
        }
        if (onRendered) onRendered();
    }

    return { renderDescCard, getDisplayedCode };
}

export function renderGuidesView(guidesView, pages, { getHref, syncObfuscation, withSplat = true }) {
    if (!guidesView) return;
    guidesView.innerHTML = '';

    pages.forEach((item, k) => {
        const delay = Math.min(160, k * 14);
        const isWip = item.status === 'wip';
        const card = document.createElement('a');
        card.className = 'desc-card guide-grid-card';
        if (isWip) card.classList.add('is-wip');
        card.setAttribute('data-card', item.category);
        card.href = getHref(item);
        card.style.setProperty('--splat-delay', `${delay}ms`);

        const inner = document.createElement('div');
        inner.className = 'desc-card-inner';

        const header = document.createElement('header');
        header.className = 'desc-header';

        const icon = document.createElement('img');
        icon.className = 'desc-icon';
        icon.src = item.icon;
        icon.width = 32;
        icon.height = 32;
        icon.alt = '';

        const titles = document.createElement('div');
        titles.className = 'desc-titles';

        const jp = document.createElement('h2');
        jp.className = 'desc-jp';
        jp.textContent = item.jp;

        const en = document.createElement('p');
        en.className = 'desc-en';
        en.textContent = item.en;

        titles.appendChild(jp);
        titles.appendChild(en);
        header.appendChild(icon);
        header.appendChild(titles);

        if (isWip) {
            const wip = document.createElement('span');
            wip.className = 'desc-wip-badge';
            wip.textContent = 'WIP';
            wip.setAttribute('aria-label', '準備中');
            header.appendChild(wip);
        }

        const body = document.createElement('div');
        body.className = 'desc-body';

        const lead = document.createElement('p');
        lead.className = 'desc-lead';

        const text = document.createElement('p');
        text.className = 'desc-text';

        const isObf = Boolean(item.obfuscated);
        applyTextOrObf(lead, item.desc || item.jp, isObf, OBF_LEAD_MASK);
        applyTextOrObf(text, item.guide || '', isObf, OBF_TEXT_MASK);

        body.appendChild(lead);
        body.appendChild(text);

        const hint = document.createElement('span');
        hint.className = 'guide-card-hint';
        hint.setAttribute('aria-hidden', 'true');
        hint.textContent = '→';

        const openBar = document.createElement('div');
        openBar.className = 'guide-open-bar';
        openBar.setAttribute('aria-hidden', 'true');

        const label = document.createElement('span');
        label.textContent = 'このページを開く';

        const arrow = document.createElement('span');
        arrow.className = 'desc-open-arrow';
        arrow.textContent = '→';

        openBar.appendChild(label);
        openBar.appendChild(arrow);

        inner.appendChild(header);
        inner.appendChild(body);
        card.appendChild(inner);
        card.appendChild(hint);
        card.appendChild(openBar);
        guidesView.appendChild(card);
    });

    guidesView.classList.remove('is-exiting', 'is-entering');
    if (withSplat) {
        void guidesView.offsetWidth;
        guidesView.classList.add('is-entering');
    }
    if (syncObfuscation) syncObfuscation();
}
