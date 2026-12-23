/**
 * 送電世界 共通ナビシェル（core/shell.js）
 * window.SODENMIR_SITE を参照し、上部ナビ・モバイルメニュー・BGM・季節タイル・ファビコンを構築する。
 */
(function () {
    'use strict';

    function init() {
        const SITE = window.SODENMIR_SITE;
        if (!SITE) return;

        const currentPath = location.pathname.toLowerCase();
        const isActive = (item) => {
            const url = item.url.toLowerCase();
            if (item.exact) {
                return currentPath === url || currentPath === url + 'index.html';
            }
            return currentPath.startsWith(url);
        };
        const inSandbox = currentPath.startsWith('/sandbox/');
        const groupIsActive = (group) => group.items.some(isActive) || (group.id === 'sandbox' && inSandbox);

        function makeLink(item, { row } = {}) {
            const link = document.createElement('a');
            link.className = row ? 'sodenmir-row-item' : 'sodenmir-top-item';
            link.href = SITE.getHref(item);
            if (isActive(item)) link.classList.add('active');
            if (item.status === 'wip') link.classList.add('is-wip');

            const img = document.createElement('img');
            img.src = item.icon;
            img.alt = '';
            img.className = row ? 'sodenmir-row-icon' : 'sodenmir-top-icon';

            const span = document.createElement('span');
            span.textContent = item.navLabel || item.en;
            span.className = row ? 'sodenmir-row-text' : 'sodenmir-top-text';

            link.appendChild(img);
            link.appendChild(span);

            if (item.status === 'wip') {
                const badge = document.createElement('span');
                badge.className = 'sodenmir-wip-badge';
                badge.textContent = 'WIP';
                badge.setAttribute('aria-label', '準備中');
                link.appendChild(badge);
            }

            return link;
        }

        function makeGroup(group) {
            const details = document.createElement('details');
            details.className = 'sodenmir-group';
            if (groupIsActive(group)) details.open = true;

            const summary = document.createElement('summary');
            summary.className = 'sodenmir-group-summary';

            const img = document.createElement('img');
            img.src = group.icon;
            img.alt = '';
            img.className = 'sodenmir-top-icon';

            const span = document.createElement('span');
            span.textContent = group.label;
            span.className = 'sodenmir-top-text';

            const caret = document.createElement('span');
            caret.className = 'sodenmir-caret';
            caret.setAttribute('aria-hidden', 'true');

            summary.appendChild(img);
            summary.appendChild(span);
            summary.appendChild(caret);
            details.appendChild(summary);

            const panel = document.createElement('div');
            panel.className = 'sodenmir-group-panel';
            group.items.forEach((item) => panel.appendChild(makeLink(item, { row: true })));
            details.appendChild(panel);

            return details;
        }

        const topbar = document.createElement('header');
        topbar.id = 'sodenmir-topbar';
        const now = new Date();
        // SANDBOX 以下は専用タイル、通常日は 10/31 のみハロウィンタイル
        if (inSandbox) {
            topbar.classList.add('sodenmir-sandbox');
        } else if (now.getMonth() === 9 && now.getDate() === 31) {
            topbar.classList.add('sodenmir-halloween');
        }

        const branding = document.createElement('a');
        branding.className = 'sodenmir-branding';
        branding.href = '/';
        branding.innerHTML =
            '<img src="/assets/image/avatar/tenokun_icon.gif" alt="送電世界" class="sodenmir-brand-icon">' +
            '<img src="/assets/image/brand/banner.png" alt="送電世界 そーでんみーる//Soden-mir" class="sodenmir-brand-banner">';
        topbar.appendChild(branding);

        const nav = document.createElement('nav');
        nav.id = 'sodenmir-nav';
        SITE.TOP_ITEMS.forEach((item) => nav.appendChild(makeLink(item)));
        SITE.GROUPS.forEach((group) => nav.appendChild(makeGroup(group)));
        topbar.appendChild(nav);

        const mobileToggle = document.createElement('button');
        mobileToggle.id = 'sodenmir-mobile-toggle';
        mobileToggle.type = 'button';
        mobileToggle.textContent = 'MENU';
        topbar.appendChild(mobileToggle);

        // BGM 再生ボタン（初回クリック時に Audio 生成）
        const bgmButton = document.createElement('button');
        bgmButton.id = 'sodenmir-bgm';
        bgmButton.type = 'button';
        const bgmImg = document.createElement('img');
        bgmImg.width = 16;
        bgmImg.height = 16;
        bgmImg.alt = '';
        bgmButton.appendChild(bgmImg);

        let bgmAudio = null;
        const setBgm = (playing) => {
            bgmImg.src = playing
                ? '/assets/image/button/button_stop.png'
                : '/assets/image/button/button_play.png';
            const label = playing ? 'Stop' : 'Play';
            bgmButton.setAttribute('aria-label', label);
            bgmButton.title = label;
        };
        setBgm(false);

        bgmButton.addEventListener('click', () => {
            if (!bgmAudio) {
                bgmAudio = new Audio('/assets/sound/good_morning_humankind.mp3');
                bgmAudio.addEventListener('ended', () => setBgm(false));
            }
            if (!bgmAudio.paused) {
                bgmAudio.pause();
                bgmAudio.currentTime = 0;
                setBgm(false);
                return;
            }
            setBgm(true);
            const p = bgmAudio.play();
            if (p && p.catch) p.catch(() => setBgm(false));
        });

        const mobileMq = matchMedia('(max-width: 720px)');
        const placeBgm = () => {
            if (mobileMq.matches) topbar.insertBefore(bgmButton, mobileToggle);
            else nav.insertBefore(bgmButton, nav.firstChild);
        };
        placeBgm();
        mobileMq.addEventListener('change', placeBgm);

        document.body.insertBefore(topbar, document.body.firstChild);
        document.body.classList.add('sodenmir-has-topbar');

        const mobileNav = document.createElement('nav');
        mobileNav.id = 'sodenmir-mobile-nav';
        SITE.TOP_ITEMS.forEach((item) => mobileNav.appendChild(makeLink(item, { row: true })));
        SITE.GROUPS.forEach((group) => mobileNav.appendChild(makeGroup(group)));
        document.body.insertBefore(mobileNav, topbar.nextSibling);

        // 上部ナビの実測高さを --sodenmir-topbar-h へ同期
        const syncTopbarHeight = () => {
            document.documentElement.style.setProperty('--sodenmir-topbar-h', topbar.offsetHeight + 'px');
        };
        syncTopbarHeight();
        addEventListener('resize', syncTopbarHeight);
        topbar.querySelectorAll('img').forEach((img) => img.addEventListener('load', syncTopbarHeight));

        mobileToggle.addEventListener('click', () => {
            const open = mobileNav.classList.toggle('open');
            mobileToggle.classList.toggle('open', open);
        });

        // 動的ファビコン設定（一致する項目が無ければ /favicon.ico）
        const currentItem = SITE.ITEMS.find(isActive);
        if (currentItem) {
            document.querySelectorAll('link[rel~="icon"]').forEach((l) => l.remove());
        }
        if (!document.querySelector('link[rel~="icon"]')) {
            const favicon = document.createElement('link');
            favicon.rel = 'icon';
            if (currentItem) {
                favicon.type = 'image/png';
                favicon.sizes = '16x16';
                favicon.href = currentItem.icon;
            } else {
                favicon.href = '/favicon.ico';
            }
            document.head.appendChild(favicon);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
