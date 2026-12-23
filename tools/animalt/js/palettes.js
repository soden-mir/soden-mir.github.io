/* ============================================================
   ANIMALT — palette files（FILE モード）

   共通アセット /assets/palette/palette.js (window.SODENMIR_PALETTES)
   および /assets/palette/palette.json と連携し、全パレットを提供する。
   ユーザー投げ込み画像（loadFile）や path からのフォールバック時は
   自然サイズのまま走査して色を拾う（上限 16 色）。
   ============================================================ */
const PaletteFiles = (() => {

  const MAX_COLORS = 16;
  const PALETTE_JSON_URL = '/assets/palette/palette.json';

  const LIST = [];

  function toEntry(p) {
    return {
      id: p.id,
      name: p.name,
      category: p.category,
      path: p.file,
      colors: Array.isArray(p.colors) ? p.colors.slice() : null,
    };
  }

  function syncFromGlobal() {
    if (LIST.length > 0) return true;
    const globalPal = typeof window !== 'undefined' ? window.SODENMIR_PALETTES : null;
    if (!globalPal || typeof globalPal.list !== 'function') return false;
    const items = globalPal.list();
    if (!Array.isArray(items) || items.length === 0) return false;
    for (const p of items) LIST.push(toEntry(p));
    return true;
  }

  syncFromGlobal();

  function hexToRgbObj(hex) {
    const clean = String(hex || '').replace(/^#/, '');
    if (clean.length !== 6) return null;
    const n = parseInt(clean, 16);
    if (Number.isNaN(n)) return null;
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, n: 1, share: 0 };
  }

  const cvs = document.createElement('canvas');
  const ctx = cvs.getContext('2d', { willReadFrequently: true });

  /** 画像を自然サイズのまま走査し、出てきた順に色を拾う（重複は落とす） */
  function readColors(img) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    cvs.width = w; cvs.height = h;
    ctx.imageSmoothingEnabled = false;   // 拡縮しないので効かないが、意図として明示
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0);

    const d = ctx.getImageData(0, 0, w, h).data;
    const seen = new Set();
    const colors = [];
    for (let i = 0; i < d.length && colors.length < MAX_COLORS; i += 4) {
      if (d[i + 3] < 8) continue;        // 透明部分は色として数えない
      const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
      if (seen.has(key)) continue;
      seen.add(key);
      colors.push({ r: d[i], g: d[i + 1], b: d[i + 2], n: 1, share: 0 });
    }
    for (const c of colors) c.share = 1 / colors.length;
    return colors;
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`palette not found: ${src}`));
      img.src = src;
    });
  }

  /** 同梱パレットを1枚読む */
  async function load(entry) {
    if (Array.isArray(entry.colors) && entry.colors.length > 0) {
      const colors = entry.colors.slice(0, MAX_COLORS).map(hexToRgbObj).filter(Boolean);
      if (colors.length > 0) {
        for (const c of colors) c.share = 1 / colors.length;
        return colors;
      }
    }
    const img = await loadImage(entry.path);
    return readColors(img);
  }

  /** ユーザーが投げ込んだ画像ファイルを読む */
  async function loadFile(file) {
    const url = URL.createObjectURL(file);
    try {
      return readColors(await loadImage(url));
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /** 一覧表示用に全部読む。失敗したものは落とす */
  async function loadAll() {
    if (!syncFromGlobal()) {
      try {
        const res = await fetch(PALETTE_JSON_URL);
        if (res.ok) {
          const data = await res.json();
          const items = Array.isArray(data.palettes) ? data.palettes : [];
          for (const p of items) LIST.push(toEntry(p));
        }
      } catch (e) {
        console.warn('[ANIMALT]', e.message);
      }
    }

    const out = [];
    for (const entry of LIST) {
      try {
        out.push({ name: entry.name, path: entry.path, colors: await load(entry) });
      } catch (e) {
        console.warn('[ANIMALT]', e.message);
      }
    }
    return out;
  }

  return { LIST, MAX_COLORS, load, loadFile, loadAll };
})();
