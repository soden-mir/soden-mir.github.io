// SODENMIR_SITE.GROUPS の sandbox グループからカードを生成（SANDBOX_HOME 自身は除く）
(function () {
    function build() {
        const grid = document.getElementById('sandbox-cards');
        const site = window.SODENMIR_SITE;
        if (!grid || !site) return;

        const group = site.GROUPS.find((g) => g.id === 'sandbox');
        const items = group
            ? group.items.filter((i) => i.id !== 'sandbox' && i.navLabel !== 'SANDBOX_HOME')
            : [];

        if (!items.length) {
            const p = document.createElement('p');
            p.className = 'home-lead';
            p.textContent = 'No items yet.';
            grid.replaceWith(p);
            return;
        }

        items.forEach((item) => {
            const a = document.createElement('a');
            a.className = 'home-card' + (item.status === 'wip' ? ' is-wip' : '');
            a.dataset.card = 'sandbox';
            a.href = site.getHref(item);

            const img = document.createElement('img');
            img.className = 'home-card-icon';
            img.src = item.icon;
            img.alt = '';

            const jp = document.createElement('span');
            jp.className = 'home-card-jp';
            jp.textContent = item.jp || '';

            const titleText = item.en || item.label || '';
            const label = document.createElement('span');
            label.className = 'home-card-label';
            if (titleText.length > 8) label.classList.add('is-long');
            label.textContent = titleText;

            a.append(img, jp, label);

            if (item.desc) {
                const d = document.createElement('span');
                d.className = 'home-card-desc';
                d.textContent = item.desc;
                a.appendChild(d);
            }

            if (item.status === 'wip') {
                const wip = document.createElement('span');
                wip.className = 'home-card-wip';
                wip.textContent = 'WIP';
                a.appendChild(wip);
            }

            grid.appendChild(a);
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', build);
    } else {
        build();
    }
})();
