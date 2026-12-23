/**
 * §k 風リアルタイム文字化けモジュール
 */

const OBF_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()-_=+[]{}|;:,./<>?~';

export const OBF_LEAD_MASK = 'XXXXXXXXXX XXXXXXXX';
export const OBF_TEXT_MASK = 'XXXXXXXXXXXX XXXXXXXXXX XXXXXX\nXXXXXXXXX XXXXXXXXXXXXX XXXX';

export function fillObfuscated(mask) {
    let out = '';
    for (let i = 0; i < mask.length; i++) {
        const ch = mask[i];
        if (ch === ' ' || ch === '\n') {
            out += ch;
        } else {
            out += OBF_CHARS[Math.floor(Math.random() * OBF_CHARS.length)];
        }
    }
    return out;
}

export function applyTextOrObf(el, text, isObf, obfMask) {
    if (!el) return;
    if (isObf) {
        el.classList.add('is-obfuscated');
        el.setAttribute('data-obf-mask', obfMask);
        el.textContent = fillObfuscated(obfMask);
    } else {
        el.classList.remove('is-obfuscated');
        el.removeAttribute('data-obf-mask');
        el.textContent = text;
    }
}

export function createObfuscationController(getActiveObfTargets) {
    let timerId = null;

    function tick() {
        const targets = getActiveObfTargets();
        if (targets.length === 0) {
            clearInterval(timerId);
            timerId = null;
            return;
        }
        for (const el of targets) {
            const mask = el.getAttribute('data-obf-mask');
            if (mask) el.textContent = fillObfuscated(mask);
        }
    }

    function sync() {
        const targets = getActiveObfTargets();
        if (targets.length > 0) {
            if (!timerId) {
                timerId = setInterval(tick, 50);
            }
        } else if (timerId) {
            clearInterval(timerId);
            timerId = null;
        }
    }

    return { sync };
}
