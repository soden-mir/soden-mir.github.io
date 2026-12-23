/* ============================================================
   COMMON GALLERY ENGINE (GALLERY / ASSETS 共通)
   HTML 側の #gallery-app[data-src] または window.initGalleryApp(config) で設定可能。
   ============================================================ */
(function (root) {
    'use strict';

    let initialized = false;

    function encodePath(filePath) {
        return String(filePath)
            .split('/')
            .map((seg) => (seg ? encodeURIComponent(seg) : ''))
            .join('/');
    }

    function titleFromFile(filePath) {
        const base = String(filePath).split('/').pop() || '';
        return base.replace(/\.[^.]+$/, '');
    }

    function extOf(filename) {
        const parts = String(filename).split('.');
        return parts.length > 1 ? parts.pop().toUpperCase() : '';
    }

    function integerDeviceScale(naturalW, naturalH, boxW, boxH) {
        const dpr = root.devicePixelRatio || 1;
        const fit = Math.min((boxW * dpr) / naturalW, (boxH * dpr) / naturalH);
        const deviceScale = fit >= 1 ? Math.floor(fit) : 1 / Math.ceil(1 / fit);
        return {
            deviceScale,
            cssW: (naturalW * deviceScale) / dpr,
            cssH: (naturalH * deviceScale) / dpr,
        };
    }

    function initGalleryApp(userConfig) {
        const appEl = document.getElementById('gallery-app');
        const grid = document.getElementById('galleryGrid');
        const categoryList = document.getElementById('categoryList');
        const currentCategoryLabel = document.getElementById('currentCategoryLabel');
        const sizeGroup = document.getElementById('sizeGroup');
        const overlay = document.getElementById('modalOverlay');

        if (!grid || !categoryList || !currentCategoryLabel || !sizeGroup || !overlay) {
            return null;
        }
        if (initialized && !userConfig) return null;
        initialized = true;

        const cfg = Object.assign(
            {
                src: (appEl && appEl.dataset.src) || 'works.json',
                imgBase: (appEl && appEl.dataset.imgBase) || '/assets/image/',
                defaultThumbHeight: Number(appEl && appEl.dataset.thumbSize) || 112,
            },
            userConfig || {}
        );

        const IMG_BASE = cfg.imgBase.endsWith('/') ? cfg.imgBase : cfg.imgBase + '/';
        const BTN_BASE = IMG_BASE + 'button/';
        const FOLDER_ICON = IMG_BASE + 'icon/folder.png';
        const EXT_BADGE = {
            PNG: BTN_BASE + 'button_extension_png.png',
            GIF: BTN_BASE + 'button_extension_gif.png',
        };

        function buttonAssetSrc(asset, isActive) {
            return BTN_BASE + 'button_' + asset + (isActive ? '_on.png' : '_off.png');
        }

        const modalTitleJa = document.getElementById('modalTitleJa');
        const modalTitleEn = document.getElementById('modalTitleEn');
        const modalDescBlock = document.querySelector('.modal-desc-block');
        const modalDescJa = document.getElementById('modalDescJa');
        const modalDescEn = document.getElementById('modalDescEn');
        const zoomStage = document.getElementById('zoomStage');
        const zoomImage = document.getElementById('zoomImage');
        const metaCategory = document.getElementById('metaCategory');
        const metaExt = document.getElementById('metaExt');
        const metaSize = document.getElementById('metaSize');
        const metaDisplay = document.getElementById('metaDisplay');
        const scaleGroup = document.getElementById('scaleGroup');
        const downloadBtn = document.getElementById('downloadBtn');
        const downloadBtnImg = downloadBtn ? downloadBtn.querySelector('img') : null;
        const modalClose = document.getElementById('modalClose');

        let CATEGORIES = [];
        let ITEMS = [];
        let activeCategory = 'all';
        let thumbHeight = cfg.defaultThumbHeight;
        let currentScale = 1;
        let currentNaturalW = 0;
        let currentNaturalH = 0;
        let currentItem = null;

        function categoryLabel(key) {
            if (key === 'all') return { ja: 'すべて', en: 'All', kana: 'すべて' };
            const c = CATEGORIES.find((cat) => cat.key === key);
            return c ? { ja: c.ja, en: c.en, kana: c.kana || c.ja } : { ja: key, en: key, kana: key };
        }

        function thumbBoxWidth() {
            return Math.min(318, Math.max(48, grid.clientWidth - 24));
        }

        function applyThumbSize(img) {
            if (!img.naturalWidth) return;
            const frame = img.closest('.thumb-frame');
            const boxH = (frame && frame.clientHeight) || (thumbHeight - 2);
            const { cssW, cssH } = integerDeviceScale(
                img.naturalWidth,
                img.naturalHeight,
                thumbBoxWidth(),
                boxH
            );
            img.style.width = cssW + 'px';
            img.style.height = cssH + 'px';
        }

        function applyAllThumbSizes() {
            grid.querySelectorAll('.thumb-frame img').forEach(applyThumbSize);
        }

        function buildSidebar() {
            categoryList.innerHTML = '';

            const counts = { all: ITEMS.length };
            CATEGORIES.forEach((c) => {
                counts[c.key] = ITEMS.filter((i) => i.category === c.key).length;
            });

            const entries = [{ key: 'all', ja: 'すべて', en: 'All' }, ...CATEGORIES];

            entries.forEach((c) => {
                const row = document.createElement('div');
                row.className = 'category-item' + (c.key === activeCategory ? ' active' : '');

                const icon = document.createElement('img');
                icon.className = 'category-icon';
                icon.src = FOLDER_ICON;
                icon.alt = '';

                const labels = document.createElement('div');
                labels.className = 'category-labels';
                const ja = document.createElement('span');
                ja.className = 'category-ja';
                ja.textContent = c.ja;
                const en = document.createElement('span');
                en.className = 'category-en';
                en.textContent = c.en;
                labels.appendChild(ja);
                labels.appendChild(en);

                const count = document.createElement('span');
                count.className = 'category-count';
                count.textContent = counts[c.key] ?? 0;

                row.appendChild(icon);
                row.appendChild(labels);
                row.appendChild(count);

                row.addEventListener('click', () => {
                    activeCategory = c.key;
                    buildSidebar();
                    renderGrid();
                    const lbl = categoryLabel(activeCategory);
                    currentCategoryLabel.textContent = lbl.en + ' / ' + lbl.kana;
                });

                categoryList.appendChild(row);
            });
        }

        function buildCard(item) {
            const card = document.createElement('div');
            card.className = 'gallery-card';

            const frame = document.createElement('div');
            frame.className = 'thumb-frame';
            frame.style.setProperty('--thumb-h', thumbHeight + 'px');

            const displayTitle = item.titleJa || titleFromFile(item.file);

            const img = document.createElement('img');
            img.src = encodePath(item.file);
            img.alt = displayTitle;
            img.loading = 'lazy';
            frame.appendChild(img);

            const titles = document.createElement('div');
            titles.className = 'card-titles';
            const titleJa = document.createElement('div');
            titleJa.className = 'card-title-ja';
            titleJa.textContent = displayTitle;
            titles.appendChild(titleJa);
            if (item.titleEn) {
                const titleEn = document.createElement('div');
                titleEn.className = 'card-title-en';
                titleEn.textContent = item.titleEn;
                titles.appendChild(titleEn);
            }

            const meta = document.createElement('div');
            meta.className = 'card-meta';
            const ext = extOf(item.file);
            if (EXT_BADGE[ext]) {
                const badge = document.createElement('img');
                badge.className = 'ext-badge';
                badge.src = EXT_BADGE[ext];
                badge.alt = ext;
                meta.appendChild(badge);
            }
            const dims = document.createElement('span');
            dims.className = 'dims';
            meta.appendChild(dims);

            img.addEventListener('load', () => {
                dims.textContent = img.naturalWidth + '×' + img.naturalHeight;
                applyThumbSize(img);
            });

            card.appendChild(frame);
            card.appendChild(titles);
            card.appendChild(meta);

            card.addEventListener('click', () => openModal(item));

            return card;
        }

        function renderGrid() {
            grid.innerHTML = '';
            const items = activeCategory === 'all'
                ? ITEMS
                : ITEMS.filter((i) => i.category === activeCategory);
            items.forEach((item) => grid.appendChild(buildCard(item)));
        }

        function setActiveSizeButton(sizePx) {
            sizeGroup.querySelectorAll('.size-btn').forEach((btn) => {
                const img = btn.querySelector('img');
                if (img && img.dataset.asset) {
                    img.src = buttonAssetSrc(img.dataset.asset, Number(btn.dataset.size) === sizePx);
                }
            });
        }

        function applyScale() {
            const dpr = root.devicePixelRatio || 1;
            const w = currentNaturalW * currentScale;
            const h = currentNaturalH * currentScale;
            zoomImage.style.width = (w / dpr) + 'px';
            zoomImage.style.height = (h / dpr) + 'px';
            if (metaDisplay) {
                metaDisplay.textContent = 'display: ' + w + '×' + h + ' (' + currentScale + '×)';
            }
        }

        function setActiveScaleButton(scale) {
            if (!scaleGroup) return;
            scaleGroup.querySelectorAll('.scale-btn').forEach((btn) => {
                const img = btn.querySelector('img');
                if (img && img.dataset.asset) {
                    img.src = buttonAssetSrc(img.dataset.asset, Number(btn.dataset.scale) === scale);
                }
            });
        }

        function openModal(item) {
            currentItem = item;
            if (modalTitleJa) modalTitleJa.textContent = item.titleJa || titleFromFile(item.file);
            if (modalTitleEn) {
                modalTitleEn.textContent = item.titleEn || '';
                modalTitleEn.style.display = item.titleEn ? '' : 'none';
            }
            if (modalDescJa) {
                modalDescJa.textContent = item.descriptionJa || '';
                modalDescJa.style.display = item.descriptionJa ? '' : 'none';
            }
            if (modalDescEn) {
                modalDescEn.textContent = item.descriptionEn || '';
                modalDescEn.style.display = item.descriptionEn ? '' : 'none';
            }
            if (modalDescBlock) {
                modalDescBlock.style.display = (item.descriptionJa || item.descriptionEn) ? '' : 'none';
            }
            const lbl = categoryLabel(item.category);
            if (metaCategory) metaCategory.textContent = lbl.ja;

            const ext = extOf(item.file);
            if (metaExt) {
                if (EXT_BADGE[ext]) {
                    metaExt.src = EXT_BADGE[ext];
                    metaExt.alt = ext;
                    metaExt.style.display = '';
                } else {
                    metaExt.removeAttribute('src');
                    metaExt.alt = '';
                    metaExt.style.display = 'none';
                }
            }

            currentScale = 1;
            setActiveScaleButton(1);
            if (metaSize) metaSize.textContent = '-';
            if (metaDisplay) metaDisplay.textContent = '-';
            if (downloadBtnImg) downloadBtnImg.src = buttonAssetSrc('download', false);

            zoomImage.onload = () => {
                currentNaturalW = zoomImage.naturalWidth;
                currentNaturalH = zoomImage.naturalHeight;
                if (metaSize) metaSize.textContent = currentNaturalW + '×' + currentNaturalH + ' px (native)';
                applyScale();
                if (downloadBtnImg) downloadBtnImg.src = buttonAssetSrc('download', true);
            };
            zoomImage.src = encodePath(item.file);

            overlay.classList.add('open');
        }

        function closeModal() {
            overlay.classList.remove('open');
            zoomImage.removeAttribute('src');
        }

        sizeGroup.addEventListener('click', (e) => {
            const btn = e.target.closest('.size-btn');
            if (!btn) return;
            thumbHeight = Number(btn.dataset.size);
            setActiveSizeButton(thumbHeight);
            grid.querySelectorAll('.thumb-frame').forEach((f) => {
                f.style.setProperty('--thumb-h', thumbHeight + 'px');
            });
            applyAllThumbSizes();
        });

        let resizeTimer = null;
        root.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(applyAllThumbSizes, 150);
        });

        if (scaleGroup) {
            scaleGroup.addEventListener('click', (e) => {
                const btn = e.target.closest('.scale-btn');
                if (!btn) return;
                currentScale = Number(btn.dataset.scale);
                setActiveScaleButton(currentScale);
                applyScale();
            });
        }

        if (downloadBtn) {
            downloadBtn.addEventListener('click', () => {
                if (!currentItem) return;
                const a = document.createElement('a');
                a.href = encodePath(currentItem.file);
                a.download = currentItem.file.split('/').pop();
                document.body.appendChild(a);
                a.click();
                a.remove();
            });
        }

        if (zoomStage) {
            let isPanning = false;
            let panStartX = 0;
            let panStartY = 0;
            let panScrollLeft = 0;
            let panScrollTop = 0;

            zoomStage.addEventListener('mousedown', (e) => {
                isPanning = true;
                panStartX = e.clientX;
                panStartY = e.clientY;
                panScrollLeft = zoomStage.scrollLeft;
                panScrollTop = zoomStage.scrollTop;
                zoomStage.classList.add('panning');
                e.preventDefault();
            });

            root.addEventListener('mousemove', (e) => {
                if (!isPanning) return;
                zoomStage.scrollLeft = panScrollLeft - (e.clientX - panStartX);
                zoomStage.scrollTop = panScrollTop - (e.clientY - panStartY);
            });

            root.addEventListener('mouseup', () => {
                isPanning = false;
                zoomStage.classList.remove('panning');
            });
        }

        if (modalClose) {
            modalClose.addEventListener('click', closeModal);
        }
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && overlay.classList.contains('open')) closeModal();
        });

        setActiveSizeButton(thumbHeight);
        setActiveScaleButton(1);
        if (downloadBtnImg) downloadBtnImg.src = buttonAssetSrc('download', false);

        fetch(cfg.src)
            .then((res) => {
                if (!res.ok) throw new Error('HTTP ' + res.status);
                return res.json();
            })
            .then((data) => {
                CATEGORIES = data.categories || [];
                ITEMS = data.items || [];
                buildSidebar();
                renderGrid();
            })
            .catch((err) => {
                grid.textContent =
                    cfg.src +
                    ' の読み込みに失敗しました（ローカルサーバー経由で開いてください。file:// では fetch がブロックされます）: ' +
                    err.message;
            });

        return {
            refreshLayout: applyAllThumbSizes,
        };
    }

    root.initGalleryApp = initGalleryApp;

    document.addEventListener('DOMContentLoaded', () => {
        if (document.getElementById('gallery-app')) {
            initGalleryApp();
        }
    });
})(window);
