/* ============================================================
   FONT DISTRIBUTION - coverage viewer

   各フォントの cmap を実行時に読み、収録文字を 256文字単位の
   「ページ」に区切って一覧表示する。
   ============================================================ */

import { loadCoverage } from './cmapReader.js';

const ROWHEAD_W = 36;
const CELL_PAD_X = 6;
const CELL_PAD_Y = 8;
const MAX_GLYPH_H = 64;
const MIN_GLYPH_H = 16;
const MIN_CELL_W = 22;

const BIG_BOX = 240;
const STRIP_BOX = 52;

const FALLBACK_STACK = '"Yu Gothic", "Hiragino Sans", Meiryo, system-ui, sans-serif';

const state = {
    fonts: [],          // /assets/font/font.json
    blocks: [],         // ./unicodeBlocks.json
    cov: new Map(),     // family -> Set<codepoint>
    font: null,
    page: 0,
    cp: 0x41,
    mode: 'page'
};

const el = {};

const measureCtx = document.createElement('canvas').getContext('2d');

function advanceOf(family, sizePx, ch) {
    measureCtx.font = `${sizePx}px "${family}"`;
    return measureCtx.measureText(ch).width;
}

let tofuWidth = null;
function fallbackCanRender(ch) {
    measureCtx.font = `32px ${FALLBACK_STACK}`;
    if (tofuWidth === null) tofuWidth = measureCtx.measureText('\uFFFD').width;
    const w = measureCtx.measureText(ch).width;
    return w > 0 && Math.abs(w - tofuWidth) > 0.01;
}

function isVoidCodepoint(cp) {
    if (cp < 0x20) return true;
    if (cp >= 0x7F && cp <= 0x9F) return true;
    if (cp >= 0xD800 && cp <= 0xDFFF) return true;
    if ((cp & 0xFFFE) === 0xFFFE) return true;
    if (cp >= 0xFDD0 && cp <= 0xFDEF) return true;
    return false;
}

function pagesOf(cps) {
    const counts = new Map();
    for (const cp of cps) {
        const base = cp & ~0xFF;
        counts.set(base, (counts.get(base) || 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => a[0] - b[0]);
}

function pageHex(base) {
    return (base >> 8).toString(16).toUpperCase().padStart(2, '0') + 'xx';
}

function codeHex(cp) {
    return 'U+' + cp.toString(16).toUpperCase().padStart(4, '0');
}

function blockLabel(base, cps) {
    const names = [];
    for (const [start, end, name] of state.blocks) {
        if (end < base || start > base + 0xFF) continue;
        const from = Math.max(start, base);
        const to = Math.min(end, base + 0xFF);
        for (let cp = from; cp <= to; cp++) {
            if (cps.has(cp)) { names.push(name); break; }
        }
    }
    return names.length ? names.join(' + ') : 'Unassigned';
}

function pixelScale(font, boxW, boxH, maxAdvance) {
    if (!font.pixelGrid) return 1;
    const byWidth = Math.floor(boxW / Math.max(1, Math.ceil(maxAdvance)));
    const byHeight = Math.floor(boxH / font.emPx);
    return Math.max(1, Math.min(byWidth, byHeight));
}

init();

async function init() {
    cacheElements();

    const [fonts, blocks] = await Promise.all([
        fetch('/assets/font/font.json').then(r => r.json()),
        fetch('./unicodeBlocks.json').then(r => r.json())
    ]);
    state.fonts = fonts;
    state.blocks = blocks;

    el.chartStatus.textContent = 'READING FONT TABLES...';

    await Promise.all(state.fonts.map(async font => {
        try {
            const [info] = await Promise.all([
                loadCoverage(font.file),
                document.fonts.load(`${font.emPx}px "${font.family}"`)
            ]);
            const printable = new Set();
            for (const cp of info.codepoints) {
                if (!isVoidCodepoint(cp)) printable.add(cp);
            }
            state.cov.set(font.family, printable);
        } catch (err) {
            console.error(`[FONT] ${font.family}:`, err);
            state.cov.set(font.family, new Set());
        }
    }));

    buildFontSelector();
    bindEvents();

    selectFont(state.fonts[0]);
}

function cacheElements() {
    el.fontSelector = document.getElementById('font-selector');
    el.fontMeta = document.getElementById('font-meta');
    el.downloadBtn = document.getElementById('download-button');
    el.glyphStage = document.getElementById('glyph-stage');
    el.glyphBig = document.getElementById('glyph-big');
    el.glyphCode = document.getElementById('glyph-code');
    el.fontStrip = document.getElementById('font-strip');
    el.input = document.getElementById('preview-input');
    el.inputPreview = document.getElementById('input-preview');
    el.missingReport = document.getElementById('missing-report');
    el.pageSelector = document.getElementById('page-selector');
    el.chartScroll = document.getElementById('chart-scroll');
    el.charGrid = document.getElementById('char-grid');
    el.compareView = document.getElementById('compare-view');
    el.chartStatus = document.getElementById('chart-status');
    el.modeButtons = [...document.querySelectorAll('.mode-toggle button')];
}

function buildFontSelector() {
    el.fontSelector.innerHTML = '';
    for (const font of state.fonts) {
        const opt = document.createElement('option');
        opt.value = font.family;
        opt.textContent = font.note ? `${font.label} (${font.note})` : font.label;
        el.fontSelector.appendChild(opt);
    }
}

function bindEvents() {
    el.fontSelector.addEventListener('change', () => {
        const font = state.fonts.find(f => f.family === el.fontSelector.value);
        if (font) selectFont(font);
    });

    el.pageSelector.addEventListener('change', () => {
        state.page = Number(el.pageSelector.value);
        renderGrid();
    });

    el.downloadBtn.addEventListener('click', () => {
        if (state.font?.download) window.open(state.font.download, '_blank');
    });

    el.input.addEventListener('input', renderInputPreview);

    for (const btn of el.modeButtons) {
        btn.addEventListener('click', () => setMode(btn.dataset.mode));
    }

    el.charGrid.addEventListener('keydown', onGridKeydown);

    let resizeTimer = null;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            if (state.mode === 'page' && state.font) renderGrid();
        }, 150);
    });
}

function selectFont(font) {
    state.font = font;
    el.fontSelector.value = font.family;

    const cps = state.cov.get(font.family);
    const pages = pagesOf(cps);

    if (!pages.some(([base]) => base === state.page)) {
        state.page = pages.length ? pages[0][0] : 0;
    }

    renderFontMeta();
    renderPageSelector();
    renderGrid();
    renderBigGlyph();
    renderInputPreview();
    if (state.mode === 'compare') renderCompare();
}

function renderFontMeta() {
    const font = state.font;
    const cps = state.cov.get(font.family);
    const pages = pagesOf(cps);
    el.fontMeta.innerHTML = `
        <div><span class="k">GLYPHS</span><span class="v">${cps.size}</span></div>
        <div><span class="k">PAGES</span><span class="v">${pages.length}</span></div>
        <div><span class="k">GRID</span><span class="v">${font.pixelGrid ? font.emPx + 'px em' : 'non-grid'}</span></div>
    `;
}

function renderPageSelector() {
    const cps = state.cov.get(state.font.family);
    const pages = pagesOf(cps);

    el.pageSelector.innerHTML = '';
    for (const [base, count] of pages) {
        const opt = document.createElement('option');
        opt.value = String(base);
        opt.textContent = `${pageHex(base)}  ${blockLabel(base, cps)}  (${count}/256)`;
        el.pageSelector.appendChild(opt);
    }
    el.pageSelector.value = String(state.page);

    const total = cps.size;
    el.chartStatus.textContent =
        `${state.font.label} — ${total} glyphs across ${pages.length} page${pages.length === 1 ? '' : 's'}`;
}

function renderGrid() {
    const font = state.font;
    const cps = state.cov.get(font.family);
    const base = state.page;

    let maxAdvance = 1;
    const advances = new Map();
    for (let i = 0; i < 256; i++) {
        const cp = base + i;
        if (!cps.has(cp)) continue;
        const adv = advanceOf(font.family, font.emPx, String.fromCodePoint(cp));
        advances.set(cp, adv);
        if (adv > maxAdvance) maxAdvance = adv;
    }

    const available = el.chartScroll.clientWidth - 12;
    const perColumn = Math.floor((available - ROWHEAD_W) / 16);

    const byWidth = Math.floor((perColumn - CELL_PAD_X) / Math.ceil(maxAdvance));
    const byHeight = Math.max(1, Math.floor(MAX_GLYPH_H / font.emPx));
    const minScale = Math.ceil(MIN_GLYPH_H / font.emPx);
    const scale = font.pixelGrid
        ? Math.max(1, Math.min(Math.max(byWidth, minScale), byHeight))
        : 1;

    const fontSize = font.pixelGrid ? font.emPx * scale : font.emPx;
    const cellW = font.pixelGrid
        ? Math.max(MIN_CELL_W, Math.ceil(maxAdvance) * scale + CELL_PAD_X)
        : Math.max(MIN_CELL_W, Math.min(perColumn, fontSize * 2));
    const cellH = font.pixelGrid ? fontSize + CELL_PAD_Y : fontSize * 2;
    const lineHeight = font.pixelGrid ? fontSize : cellH;
    const padTop = font.pixelGrid ? Math.floor((cellH - lineHeight) / 2) : 0;

    state.cell = { w: cellW, h: cellH };

    el.charGrid.style.setProperty('--cell-w', `${cellW}px`);
    el.charGrid.style.setProperty('--cell-h', `${cellH}px`);
    el.charGrid.style.setProperty('--missing-size', `${Math.min(24, Math.max(11, Math.floor(cellH * 0.45)))}px`);

    const frag = document.createDocumentFragment();

    frag.appendChild(makeCell('grid-corner', ''));
    for (let col = 0; col < 16; col++) {
        frag.appendChild(makeCell('grid-colhead', col.toString(16).toUpperCase()));
    }

    for (let row = 0; row < 16; row++) {
        const rowBase = base + row * 16;
        frag.appendChild(makeCell(
            'grid-rowhead',
            (rowBase >> 4).toString(16).toUpperCase().padStart(3, '0') + 'x'
        ));

        for (let col = 0; col < 16; col++) {
            const cp = rowBase + col;
            frag.appendChild(makeTile(cp, cps, font, fontSize, lineHeight, padTop, scale, advances, cellW));
        }
    }

    el.charGrid.style.gridTemplateColumns = `${ROWHEAD_W}px repeat(16, ${cellW}px)`;
    el.charGrid.replaceChildren(frag);
    el.charGrid.tabIndex = 0;
}

function makeCell(className, text) {
    const div = document.createElement('div');
    div.className = className;
    div.textContent = text;
    return div;
}

function makeTile(cp, cps, font, fontSize, lineHeight, padTop, scale, advances, cellW) {
    const tile = document.createElement('div');
    tile.dataset.cp = String(cp);
    tile.title = codeHex(cp);

    const covered = cps.has(cp);
    const ch = String.fromCodePoint(cp);

    if (covered) {
        tile.className = 'tile covered';
        tile.textContent = ch;
        tile.style.fontFamily = `"${font.family}"`;
        tile.style.fontSize = `${fontSize}px`;
        tile.style.lineHeight = `${lineHeight}px`;
        tile.style.paddingTop = `${padTop}px`;
        if (font.pixelGrid) {
            const width = Math.round((advances.get(cp) || 0) * scale);
            tile.style.paddingLeft = `${Math.max(0, Math.floor((cellW - width) / 2))}px`;
        } else {
            tile.style.textAlign = 'center';
        }
    } else if (isVoidCodepoint(cp) || !fallbackCanRender(ch)) {
        tile.className = 'tile void';
    } else {
        tile.className = 'tile missing';
        tile.textContent = ch;
    }

    if (cp === state.cp) tile.classList.add('sel');
    tile.addEventListener('click', () => selectCodepoint(cp));
    return tile;
}

function onGridKeydown(ev) {
    const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -16, ArrowDown: 16 };
    const delta = moves[ev.key];
    if (delta === undefined) return;
    ev.preventDefault();

    const next = state.cp + delta;
    if (next < state.page || next > state.page + 0xFF) return;
    selectCodepoint(next);
}

function selectCodepoint(cp) {
    const prev = el.charGrid.querySelector('.tile.sel');
    if (prev) prev.classList.remove('sel');

    state.cp = cp;

    const next = el.charGrid.querySelector(`.tile[data-cp="${cp}"]`);
    if (next) next.classList.add('sel');

    renderBigGlyph();
}

function renderBigGlyph() {
    const font = state.font;
    const cp = state.cp;
    const ch = String.fromCodePoint(cp);
    const covered = state.cov.get(font.family).has(cp);

    const box = el.glyphBig;
    box.className = '';
    box.removeAttribute('style');

    if (covered) {
        const adv = advanceOf(font.family, font.emPx, ch);
        const scale = pixelScale(font, BIG_BOX, BIG_BOX, adv);
        const fontSize = font.pixelGrid ? font.emPx * scale : Math.floor(BIG_BOX * 0.6);
        box.textContent = ch;
        box.style.fontFamily = `"${font.family}"`;
        box.style.fontSize = `${fontSize}px`;
        if (font.pixelGrid) {
            box.style.lineHeight = `${fontSize}px`;
            box.style.paddingTop = `${Math.floor((BIG_BOX - fontSize) / 2)}px`;
            box.style.paddingLeft =
                `${Math.max(0, Math.floor((BIG_BOX - Math.round(adv * scale)) / 2))}px`;
        } else {
            box.style.lineHeight = `${BIG_BOX}px`;
            box.style.width = `${BIG_BOX}px`;
            box.style.textAlign = 'center';
        }
    } else if (isVoidCodepoint(cp) || !fallbackCanRender(ch)) {
        box.className = 'void';
        box.textContent = '';
    } else {
        box.className = 'missing';
        box.textContent = ch;
    }

    el.glyphCode.innerHTML = covered
        ? `${codeHex(cp)} <em>:</em> <span class="ok">${escapeHtml(ch)}</span>`
        : `${codeHex(cp)} <em>:</em> <span class="ng">NOT IN THIS FONT</span>`;

    renderFontStrip();
}

function renderFontStrip() {
    const cp = state.cp;
    const ch = String.fromCodePoint(cp);
    const frag = document.createDocumentFragment();

    for (const font of state.fonts) {
        const covered = state.cov.get(font.family).has(cp);

        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'strip-item' + (covered ? '' : ' off')
            + (font.family === state.font.family ? ' current' : '');
        item.title = `${font.label}${covered ? '' : ' — not covered'}`;

        const cell = document.createElement('span');
        cell.className = 'strip-glyph';
        if (covered) {
            const adv = advanceOf(font.family, font.emPx, ch);
            const scale = pixelScale(font, STRIP_BOX, STRIP_BOX, adv);
            const fontSize = font.pixelGrid ? font.emPx * scale : font.emPx;
            cell.textContent = ch;
            cell.style.fontFamily = `"${font.family}"`;
            cell.style.fontSize = `${fontSize}px`;
            cell.style.lineHeight = `${font.pixelGrid ? fontSize : STRIP_BOX}px`;
            if (font.pixelGrid) {
                cell.style.paddingTop = `${Math.floor((STRIP_BOX - fontSize) / 2)}px`;
                cell.style.paddingLeft =
                    `${Math.max(0, Math.floor((STRIP_BOX - Math.round(adv * scale)) / 2))}px`;
            }
        }

        const tag = document.createElement('span');
        tag.className = 'strip-label';
        tag.textContent = font.label.replace(/^Teno(Text|Glyph)\s*/, '');

        item.append(cell, tag);
        item.addEventListener('click', () => selectFont(font));
        frag.appendChild(item);
    }

    el.fontStrip.replaceChildren(frag);
}

function renderInputPreview() {
    const font = state.font;
    const cps = state.cov.get(font.family);
    const text = el.input.value;

    if (!text) {
        el.inputPreview.replaceChildren();
        el.inputPreview.textContent = '';
        el.missingReport.textContent = '';
        return;
    }

    const frag = document.createDocumentFragment();
    const missing = new Map();

    for (const ch of text) {
        const cp = ch.codePointAt(0);
        const span = document.createElement('span');
        span.textContent = ch;
        if (cps.has(cp)) {
            span.className = 'in-ok';
            span.style.fontFamily = `"${font.family}"`;
        } else {
            span.className = 'in-ng';
            span.title = `${codeHex(cp)} not covered`;
            if (!/\s/.test(ch)) missing.set(ch, cp);
        }
        frag.appendChild(span);
    }

    el.inputPreview.replaceChildren(frag);
    const previewPx = Math.max(16, font.pixelGrid ? font.emPx * 2 : 20);
    el.inputPreview.style.fontSize = `${previewPx}px`;
    el.inputPreview.style.lineHeight = `${Math.round(previewPx * 1.5)}px`;

    if (missing.size === 0) {
        el.missingReport.innerHTML = `<span class="all-ok">ALL COVERED</span>`;
    } else {
        const list = [...missing.entries()]
            .map(([ch, cp]) => `<span class="miss-chip" title="${codeHex(cp)}">${escapeHtml(ch)}</span>`)
            .join('');
        el.missingReport.innerHTML =
            `<span class="miss-head">MISSING ${missing.size}</span>${list}`;
    }
}

function setMode(mode) {
    state.mode = mode;
    for (const btn of el.modeButtons) {
        btn.classList.toggle('active', btn.dataset.mode === mode);
    }
    const isPage = mode === 'page';
    el.charGrid.hidden = !isPage;
    el.compareView.hidden = isPage;
    el.pageSelector.disabled = !isPage;
    if (!isPage) renderCompare();
}

function renderCompare() {
    const allPages = new Set();
    for (const font of state.fonts) {
        for (const [base] of pagesOf(state.cov.get(font.family))) allPages.add(base);
    }
    const columns = [...allPages].sort((a, b) => a - b);

    const table = document.createElement('table');
    table.className = 'compare-table';

    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    headRow.appendChild(makeEl('th', 'FONT', 'c-fontname'));
    for (const base of columns) {
        const th = makeEl('th', pageHex(base));
        th.title = blockLabel(base, unionCoverage());
        headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (const font of state.fonts) {
        const cps = state.cov.get(font.family);
        const tr = document.createElement('tr');
        if (font.family === state.font.family) tr.className = 'current';

        const name = makeEl('th', font.label, 'c-fontname');
        name.addEventListener('click', () => selectFont(font));
        tr.appendChild(name);

        for (const base of columns) {
            let count = 0;
            for (let i = 0; i < 256; i++) if (cps.has(base + i)) count++;

            const td = document.createElement('td');
            if (count === 0) {
                td.className = 'c-empty';
            } else {
                td.className = 'c-has';
                td.textContent = String(count);
                td.style.background =
                    `color-mix(in srgb, var(--accent) ${Math.round(12 + (count / 256) * 78)}%, transparent)`;
                td.title = `${font.label} / ${pageHex(base)} — ${count}/256`;
                td.addEventListener('click', () => {
                    state.page = base;
                    setMode('page');
                    selectFont(font);
                });
            }
            tr.appendChild(td);
        }
        tbody.appendChild(tr);
    }
    table.appendChild(tbody);

    el.compareView.replaceChildren(table);
}

let _union = null;
function unionCoverage() {
    if (_union) return _union;
    _union = new Set();
    for (const set of state.cov.values()) for (const cp of set) _union.add(cp);
    return _union;
}

function makeEl(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
}

function escapeHtml(str) {
    return str.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
