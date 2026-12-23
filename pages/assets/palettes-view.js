/* ============================================================
   ASSETS — PALETTES VIEW (全パレット色番号見本帳)
   /assets/palette/palette.json を読み込み、0始まりの色番号付き
   スウォッチ一覧と --pal-<id>-<n> / #rrggbb ワンクリックコピーを提供。
   ============================================================ */
(function (root) {
    'use strict';

    let copyMode = 'css-var'; // 'css-var' | 'var-fn' | 'hex'
    let activeCategory = 'all';
    let paletteData = null;
    let toastTimer = null;

    function isLightHex(hex) {
        const clean = String(hex).replace('#', '');
        if (clean.length !== 6) return false;
        const r = parseInt(clean.slice(0, 2), 16);
        const g = parseInt(clean.slice(2, 4), 16);
        const b = parseInt(clean.slice(4, 6), 16);
        const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        return luma > 0.56;
    }

    function formatCopyText(paletteId, index, hex) {
        if (copyMode === 'hex') return hex;
        const varName = `--pal-${paletteId}-${index}`;
        return copyMode === 'var-fn' ? `var(${varName})` : varName;
    }

    async function copyToClipboard(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            try {
                await navigator.clipboard.writeText(text);
                return true;
            } catch (e) { /* fallback below */ }
        }
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        ta.remove();
        return ok;
    }

    function setupTabs() {
        const tabButtons = document.querySelectorAll('.assets-tab');
        const panels = {
            images: document.getElementById('tab-images'),
            palettes: document.getElementById('tab-palettes'),
        };

        function activateTab(name, updateHash) {
            const target = panels[name] ? name : 'images';
            tabButtons.forEach((btn) => {
                const isActive = btn.dataset.tab === target;
                btn.classList.toggle('active', isActive);
                btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
            });
            Object.entries(panels).forEach(([key, el]) => {
                if (el) el.hidden = key !== target;
            });

            if (target === 'images') {
                root.dispatchEvent(new Event('resize'));
            }
            if (updateHash) {
                const nextHash = target === 'palettes' ? '#palettes' : '';
                if (location.hash !== nextHash) {
                    history.replaceState(null, '', nextHash || location.pathname + location.search);
                }
            }
        }

        tabButtons.forEach((btn) => {
            btn.addEventListener('click', () => activateTab(btn.dataset.tab, true));
        });

        root.addEventListener('hashchange', () => {
            activateTab(location.hash === '#palettes' ? 'palettes' : 'images', false);
        });

        if (location.hash === '#palettes') {
            activateTab('palettes', false);
        }
    }

    function initPalettesView() {
        setupTabs();

        const appEl = document.getElementById('palettes-app');
        const listEl = document.getElementById('palettesList');
        const summaryEl = document.getElementById('palettes-summary');
        const pillsEl = document.getElementById('paletteCategoryPills');
        const copyGroup = document.getElementById('copyModeGroup');
        const hoverInfo = document.getElementById('paletteHoverInfo');

        if (!appEl || !listEl || !pillsEl || !copyGroup || !hoverInfo) return;

        const src = appEl.dataset.src || '/assets/palette/palette.json';

        function showStatus(text, isCopied) {
            clearTimeout(toastTimer);
            hoverInfo.textContent = text;
            hoverInfo.classList.toggle('copied', Boolean(isCopied));
            if (isCopied) {
                toastTimer = setTimeout(() => {
                    hoverInfo.classList.remove('copied');
                }, 1400);
            }
        }

        function renderCategoryPills() {
            const categories = (paletteData && paletteData.categories) || [];
            const palettes = (paletteData && paletteData.palettes) || [];

            pillsEl.innerHTML = '';
            const entries = [
                { id: 'all', name: `All (${palettes.length})` },
                ...categories.map((cat) => {
                    const cnt = palettes.filter((p) => p.category === cat.id).length;
                    return { id: cat.id, name: `${cat.name} (${cnt})` };
                }),
            ];

            entries.forEach((entry) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'pal-cat-pill' + (entry.id === activeCategory ? ' active' : '');
                btn.textContent = entry.name;
                btn.addEventListener('click', () => {
                    activeCategory = entry.id;
                    renderCategoryPills();
                    renderPalettes();
                });
                pillsEl.appendChild(btn);
            });
        }

        function renderPalettes() {
            const palettes = (paletteData && paletteData.palettes) || [];
            const catMap = new Map(((paletteData && paletteData.categories) || []).map((c) => [c.id, c.name]));

            const filtered = activeCategory === 'all'
                ? palettes
                : palettes.filter((p) => p.category === activeCategory);

            listEl.innerHTML = '';

            filtered.forEach((pal) => {
                const card = document.createElement('article');
                card.className = 'palette-card panel';

                const head = document.createElement('div');
                head.className = 'palette-card-head';

                const titleWrap = document.createElement('div');
                titleWrap.className = 'palette-card-title-wrap';
                const nameEl = document.createElement('span');
                nameEl.className = 'palette-card-name';
                nameEl.textContent = pal.name;
                const idEl = document.createElement('span');
                idEl.className = 'palette-card-id';
                idEl.textContent = `--pal-${pal.id}-*`;
                titleWrap.append(nameEl, idEl);

                const meta = document.createElement('div');
                meta.className = 'palette-card-meta';
                if (pal.file) {
                    const preview = document.createElement('img');
                    preview.className = 'palette-src-preview';
                    preview.src = pal.file;
                    preview.alt = pal.name;
                    preview.title = `${pal.width}×${pal.height} PNG`;
                    meta.appendChild(preview);
                }
                const catTag = document.createElement('span');
                catTag.className = 'tag';
                catTag.textContent = catMap.get(pal.category) || pal.category;
                const countTag = document.createElement('span');
                countTag.className = 'tag';
                countTag.textContent = `${pal.count}c`;
                meta.append(catTag, countTag);

                head.append(titleWrap, meta);

                const body = document.createElement('div');
                body.className = 'palette-card-body';

                const grid = document.createElement('div');
                grid.className = 'palette-swatches';

                (pal.colors || []).forEach((hex, idx) => {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'palette-swatch ' + (isLightHex(hex) ? 'is-light' : 'is-dark');
                    btn.style.backgroundColor = hex;
                    const varName = `--pal-${pal.id}-${idx}`;
                    btn.title = `#${idx}  ${varName}  (${hex})`;

                    const idxSpan = document.createElement('span');
                    idxSpan.className = 'swatch-index';
                    idxSpan.textContent = String(idx);

                    const hexSpan = document.createElement('span');
                    hexSpan.className = 'swatch-hex';
                    hexSpan.textContent = hex;

                    btn.append(idxSpan, hexSpan);

                    btn.addEventListener('mouseenter', () => {
                        showStatus(`#${idx}: ${varName} / ${hex}`, false);
                    });

                    btn.addEventListener('click', async () => {
                        const text = formatCopyText(pal.id, idx, hex);
                        await copyToClipboard(text);
                        btn.classList.remove('just-copied');
                        void btn.offsetWidth;
                        btn.classList.add('just-copied');
                        setTimeout(() => btn.classList.remove('just-copied'), 650);
                        showStatus(`COPIED: ${text}`, true);
                    });

                    grid.appendChild(btn);
                });

                body.appendChild(grid);
                card.append(head, body);
                listEl.appendChild(card);
            });
        }

        copyGroup.addEventListener('click', (e) => {
            const btn = e.target.closest('.pal-mode-btn');
            if (!btn) return;
            copyMode = btn.dataset.copyMode;
            copyGroup.querySelectorAll('.pal-mode-btn').forEach((b) => {
                b.classList.toggle('active', b === btn);
            });
        });

        fetch(src)
            .then((res) => {
                if (!res.ok) throw new Error('HTTP ' + res.status);
                return res.json();
            })
            .then((data) => {
                paletteData = data;
                const totalPalettes = (data.palettes || []).length;
                const totalColors = (data.palettes || []).reduce((sum, p) => sum + (p.count || 0), 0);
                if (summaryEl) {
                    summaryEl.textContent = `${totalPalettes} palettes / ${totalColors} colors (0-indexed)`;
                }
                renderCategoryPills();
                renderPalettes();
            })
            .catch((err) => {
                if (summaryEl) summaryEl.textContent = 'Failed to load palette.json';
                listEl.textContent = 'palette.json の読み込みに失敗しました: ' + err.message;
            });
    }

    document.addEventListener('DOMContentLoaded', initPalettesView);
})(window);
