import { setStatus, showError } from './ui.js';

const PALETTE_JSON_URL = '/assets/palette/palette.json';

// 読み込み済みパレット一覧メタデータ（後方互換用）
export const PALETTE_FILES = [];

// 読み込み済みパレット({名前: [[r,g,b], ...]})と、現在選択中の状態
const loadedPalettes = {};
let currentPaletteName = null;
let currentPalette = [];
let enabledColors = [];

export function getCurrentPalette() { return currentPalette; }
export function getEnabledColors() { return enabledColors; }
export function getCurrentPaletteName() { return currentPaletteName; }

// 読み込み済み全パレットを{名前, colors}の配列として返す(参照用ライブラリパネル向け)
export function getAllPalettes() {
  return Object.entries(loadedPalettes).map(([name, colors]) => ({ name, colors }));
}

function hexToRgb(hex) {
  const clean = String(hex || '').replace(/^#/, '');
  if (clean.length !== 6) return null;
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// パレット画像を自然サイズのままサンプリングし、RGB配列として取り込む
export function loadPaletteFromPath(name, path) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const tmp = document.createElement('canvas');
      tmp.width = w; tmp.height = h;
      const ctx = tmp.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, w, h).data;
      const seen = new Set();
      const colors = [];
      for (let i = 0; i < d.length && colors.length < 16; i += 4) {
        if (d[i + 3] < 8) continue;
        const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
        if (seen.has(key)) continue;
        seen.add(key);
        colors.push([d[i], d[i + 1], d[i + 2]]);
      }
      if (colors.length > 0) {
        loadedPalettes[name] = colors;
        resolve(true);
      } else {
        showError(`Palette is empty: ${path}`);
        resolve(false);
      }
    };
    img.onerror = () => { showError(`Palette not found: ${path}`); resolve(false); };
    img.src = path;
  });
}

// /assets/palette/palette.json を読み込み、全滅時はビルトインCGAパレットにフォールバック
export async function loadAllPalettes() {
  let loadedAny = false;
  try {
    const res = await fetch(PALETTE_JSON_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const catMap = new Map(
      (data.categories || []).map(c => [c.id, c.name])
    );
    const palettes = Array.isArray(data.palettes) ? data.palettes : [];
    PALETTE_FILES.length = 0;

    const tasks = palettes.map(async (p) => {
      const catLabel = catMap.get(p.category) || p.category || 'Other';
      const displayName = `${catLabel}: ${p.name}`;
      PALETTE_FILES.push({ id: p.id, name: displayName, category: p.category, path: p.file });

      if (Array.isArray(p.colors) && p.colors.length > 0) {
        const rgbs = p.colors.map(hexToRgb).filter(Boolean);
        if (rgbs.length > 0) {
          loadedPalettes[displayName] = rgbs;
          return true;
        }
      }
      if (p.file) {
        return loadPaletteFromPath(displayName, p.file);
      }
      return false;
    });

    const results = await Promise.all(tasks);
    loadedAny = results.some(Boolean);
  } catch (err) {
    showError(`Failed to load palette catalog: ${err.message}`);
  }

  if (!loadedAny) {
    loadedPalettes['CGA (built-in)'] = [
      [0,0,0],[170,0,0],[0,170,0],[170,170,0],
      [0,0,170],[170,0,170],[0,170,170],[170,170,170],
      [85,85,85],[255,85,85],[85,255,85],[255,255,85],
      [85,85,255],[255,85,255],[85,255,255],[255,255,255]
    ];
  }
  rebuildPaletteSelect();
  setActivePalette(document.getElementById('paletteSelect').options[0].value);
  const n = Object.keys(loadedPalettes).length;
  setStatus('paletteStatus', `${n} palette${n>1?'s':''} loaded`, 'ok');
}

// パレット選択<select>の中身を読み込み済みパレット名で再構築。
// 読み込み完了順(非同期・不定)ではなく、表示名の五十音/アルファベット順に並べる
export function rebuildPaletteSelect() {
  const sel = document.getElementById('paletteSelect');
  sel.innerHTML = '';
  const names = Object.keys(loadedPalettes).sort((a, b) => a.localeCompare(b));
  for (const name of names) {
    const opt = document.createElement('option');
    opt.value = name; opt.textContent = name;
    sel.appendChild(opt);
  }
}

// 使用パレットを切り替え、全色を有効化した状態でスウォッチ表示を作り直す
export function setActivePalette(name) {
  if (!loadedPalettes[name]) return;
  currentPaletteName = name;
  currentPalette = loadedPalettes[name].map(c => [...c]);
  enabledColors  = new Array(currentPalette.length).fill(true);
  document.getElementById('paletteSelect').value = name;
  buildPaletteGrid();
}

// 現在のパレットのスウォッチグリッドを描画し、クリックで色の有効/無効を切り替え可能にする
export function buildPaletteGrid() {
  const grid = document.getElementById('paletteGrid');
  grid.innerHTML = '';
  currentPalette.forEach((rgb, i) => {
    const sw = document.createElement('div');
    sw.className = 'pal-swatch' + (enabledColors[i] ? '' : ' off');
    sw.style.background = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
    sw.title = `#${i}: rgb(${rgb.join(',')})`;
    sw.onclick = () => {
      enabledColors[i] = !enabledColors[i];
      sw.classList.toggle('off', !enabledColors[i]);
    };
    grid.appendChild(sw);
  });
}
