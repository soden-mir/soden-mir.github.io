/* ============================================================
   COMMON READER ENGINE (POEM / THOUGHTS 共通)
   #reader-app（または body）の data-src, data-list-key, data-storage-key で切り替える。
   ============================================================ */
(function (root) {
    'use strict';

    const TEXT_SIZES = { s: 15, m: 18, l: 22 };
    const DEFAULT_SIZE = 'm';
    const WRAP_WIDTHS = { '20': '20em', '60': '60em', 'full': '100%' };
    const DEFAULT_WRAP = '60';
    const FOLDER_ICON = '/assets/image/icon/folder.png';

    function makeError(message) {
        const p = document.createElement('p');
        p.className = 'placeholder';
        p.textContent = message;
        return p;
    }

    async function initReaderApp() {
        const appEl = document.getElementById('reader-app') || document.body;
        const dataSrc = appEl.dataset.src || 'poems.json';
        const listKey = appEl.dataset.listKey || 'poems';
        const storageKey = appEl.dataset.storageKey || 'sodenmir.poem.textSize';
        const wrapStorageKey = appEl.dataset.wrapStorageKey || (storageKey.replace(/\.textSize$/, '') + '.wrap');

        const els = {
            index: document.getElementById('poem-index'),
            side: document.getElementById('poem-content-side'),
            display: document.getElementById('poem-display'),
            scroll: document.getElementById('poem-scroll'),
            titleJa: document.querySelector('#poem-heading .t-ja'),
            titleEn: document.querySelector('#poem-heading .t-en'),
            swatchLg: document.querySelector('#poem-heading .swatch-lg'),
        };

        if (!els.index || !els.side || !els.display || !els.scroll) return;

        let items = [];
        let currentId = null;

        function setupSizeButtons() {
            const buttons = document.querySelectorAll('.size-btn[data-size]');
            let saved = null;
            try { saved = localStorage.getItem(storageKey); } catch (e) { /* プライベートモード等 */ }
            const initial = TEXT_SIZES[saved] ? saved : DEFAULT_SIZE;

            const apply = (key) => {
                document.documentElement.style.setProperty('--poem-fs', TEXT_SIZES[key] + 'px');
                buttons.forEach((b) => b.classList.toggle('active', b.dataset.size === key));
                try { localStorage.setItem(storageKey, key); } catch (e) { /* 保存不可でも表示は続行 */ }
            };

            buttons.forEach((b) => b.addEventListener('click', () => apply(b.dataset.size)));
            apply(initial);
        }

        function setupWrapButtons() {
            const buttons = document.querySelectorAll('.wrap-btn[data-wrap]');
            let saved = null;
            try { saved = localStorage.getItem(wrapStorageKey); } catch (e) { /* プライベートモード等 */ }
            const initial = WRAP_WIDTHS[saved] ? saved : DEFAULT_WRAP;

            const apply = (key) => {
                document.documentElement.style.setProperty('--poem-wrap', WRAP_WIDTHS[key]);
                buttons.forEach((b) => b.classList.toggle('active', b.dataset.wrap === key));
                try { localStorage.setItem(wrapStorageKey, key); } catch (e) { /* 保存不可でも表示は続行 */ }
            };

            buttons.forEach((b) => b.addEventListener('click', () => apply(b.dataset.wrap)));
            apply(initial);
        }

        function makeLink(entry) {
            const a = document.createElement('a');
            a.className = 'poem-link';
            a.href = '#' + entry.id;
            a.dataset.id = entry.id;
            a.style.setProperty('--theme', entry.color || 'var(--border)');

            const swatch = document.createElement('span');
            swatch.className = 'swatch';
            a.appendChild(swatch);

            const label = document.createElement('span');
            label.className = 'poem-label';
            label.textContent = entry.titleJa;
            a.appendChild(label);

            a.addEventListener('click', (e) => {
                e.preventDefault();
                history.replaceState(null, '', '#' + entry.id);
                selectEntry(entry.id);
            });
            return a;
        }

        function buildIndex(categories, list) {
            els.index.innerHTML = '';

            const groups = categories.map((cat) => ({
                cat,
                items: list.filter((p) => p.category === cat.key),
            }));
            const orphans = list.filter((p) => !categories.some((c) => c.key === p.category));
            if (orphans.length) {
                groups.push({ cat: { key: '_other', ja: 'その他', en: 'OTHER' }, items: orphans });
            }

            groups.forEach((group) => {
                if (!group.items.length) return;

                const details = document.createElement('details');
                details.className = 'cat';
                details.open = true;

                const summary = document.createElement('summary');
                summary.className = 'cat-summary';

                const folder = document.createElement('img');
                folder.className = 'cat-folder';
                folder.src = FOLDER_ICON;
                folder.alt = '';

                const ja = document.createElement('span');
                ja.className = 'cat-ja';
                ja.textContent = group.cat.ja;

                const en = document.createElement('span');
                en.className = 'cat-en';
                en.textContent = group.cat.en;

                const count = document.createElement('span');
                count.className = 'cat-count';
                count.textContent = String(group.items.length);

                summary.append(folder, ja, en, count);
                details.appendChild(summary);

                const body = document.createElement('div');
                body.className = 'cat-body';
                group.items.forEach((entry) => body.appendChild(makeLink(entry)));
                details.appendChild(body);

                els.index.appendChild(details);
            });
        }

        async function selectEntry(id) {
            const entry = items.find((p) => p.id === id);
            if (!entry) return;
            currentId = id;

            els.index.querySelectorAll('.poem-link').forEach((a) => {
                a.classList.toggle('active', a.dataset.id === id);
            });

            const color = entry.color || 'var(--border)';
            els.side.style.setProperty('--c', color);
            if (els.swatchLg) els.swatchLg.hidden = false;
            if (els.titleJa) els.titleJa.textContent = entry.titleJa;
            if (els.titleEn) els.titleEn.textContent = entry.titleEn || '';

            els.display.textContent = '';
            els.scroll.scrollTop = 0;

            try {
                const res = await fetch(entry.file);
                if (currentId !== id) return;
                if (!res.ok) throw new Error(res.status + ' ' + res.statusText);
                const text = await res.text();
                if (currentId !== id) return;
                els.display.textContent = text.replace(/\r\n?/g, '\n').replace(/\s+$/, '');
            } catch (err) {
                if (currentId !== id) return;
                els.display.appendChild(makeError('Failed to load — ' + err.message));
            }
        }

        setupSizeButtons();
        setupWrapButtons();

        let data;
        try {
            const res = await fetch(dataSrc);
            if (!res.ok) throw new Error(res.status + ' ' + res.statusText);
            data = await res.json();
        } catch (err) {
            els.display.innerHTML = '';
            els.display.appendChild(makeError('Failed to load ' + dataSrc + ' — ' + err.message));
            return;
        }

        items = data[listKey] || [];
        buildIndex(data.categories || [], items);

        const fromHash = items.find((p) => p.id === location.hash.replace(/^#/, ''));
        if (fromHash) selectEntry(fromHash.id);

        root.addEventListener('hashchange', () => {
            const id = location.hash.replace(/^#/, '');
            if (id && id !== currentId && items.some((p) => p.id === id)) {
                selectEntry(id);
            }
        });
    }

    root.initReaderApp = initReaderApp;
    document.addEventListener('DOMContentLoaded', initReaderApp);
})(window);
