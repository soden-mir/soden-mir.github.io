/**
 * てのくんアバター（ALL時のみ説明カード上に表示・クリックでﾌﾟﾋﾟ＋ハート）
 */

export function createMascotController(descMascot) {
    let currentFilter = 'all';

    function syncVisibility(activeFilter) {
        currentFilter = activeFilter;
        if (!descMascot) return;
        const hide = activeFilter !== 'all';
        descMascot.classList.toggle('is-hidden', hide);
        descMascot.setAttribute('aria-hidden', hide ? 'true' : 'false');
        descMascot.tabIndex = hide ? -1 : 0;
    }

    function init() {
        if (!descMascot) return;
        const pupi = new Audio('/assets/sound/pupi.mp3');
        const HEART_TYPES = [
            { src: '/assets/image/particle/heart_l.png', w: 11, h: 10 },
            { src: '/assets/image/particle/heart_m.png', w: 7, h: 6 },
            { src: '/assets/image/particle/heart_s.png', w: 5, h: 4 }
        ];

        let heartLayer = null;
        let hearts = [];
        let heartsRunning = false;
        let lastHeart = 0;

        function stepHearts(now) {
            const dt = Math.min(0.05, (now - lastHeart) / 1000);
            lastHeart = now;
            hearts = hearts.filter((p) => {
                p.age += dt;
                if (p.age >= p.life) {
                    p.el.remove();
                    return false;
                }
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                const t = p.age / p.life;
                const alpha = t < 0.25 ? 1 : Math.max(0, 1 - (t - 0.25) / 0.75);
                p.el.style.opacity = alpha.toFixed(3);
                p.el.style.transform = `translate3d(${Math.round(p.x)}px, ${Math.round(p.y)}px, 0)`;
                return true;
            });
            if (hearts.length) {
                requestAnimationFrame(stepHearts);
            } else {
                heartsRunning = false;
            }
        }

        function burstHearts() {
            if (!heartLayer) {
                heartLayer = document.createElement('div');
                heartLayer.id = 'home-hearts';
                document.body.appendChild(heartLayer);
            }
            const r = descMascot.getBoundingClientRect();
            const ox = r.left + 46;
            const oy = r.top + 14;
            const count = 2 + Math.floor(Math.random() * 3);

            for (let i = 0; i < count; i++) {
                const kind = HEART_TYPES[Math.floor(Math.random() * HEART_TYPES.length)];
                const el = new Image(kind.w, kind.h);
                el.src = kind.src;
                el.alt = '';
                heartLayer.appendChild(el);
                hearts.push({
                    el,
                    x: ox - kind.w / 2 + (Math.random() * 26 - 13),
                    y: oy - kind.h / 2 + (Math.random() * 8 - 4),
                    vx: Math.random() * 56 - 28,
                    vy: -(55 + Math.random() * 40),
                    age: 0,
                    life: 0.65 + Math.random() * 0.20
                });
            }

            if (!heartsRunning) {
                heartsRunning = true;
                lastHeart = performance.now();
                requestAnimationFrame(stepHearts);
            }
        }

        descMascot.addEventListener('click', () => {
            if (currentFilter !== 'all') return;
            try {
                pupi.currentTime = 0;
                pupi.play().catch(() => {});
            } catch (_) {}
            descMascot.classList.remove('is-boing');
            void descMascot.offsetWidth;
            descMascot.classList.add('is-boing');
            burstHearts();
        });
    }

    return { syncVisibility, init };
}
