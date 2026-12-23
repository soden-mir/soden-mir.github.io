/**
 * 送電世界（SODENMIR_novo）唯一のサイト台帳
 * 全ページのメタデータ、URL、移行ステータス（ready / wip）、レガシーパス解決を提供する。
 */
(function (global) {
    'use strict';

    const ITEMS = [
        // ── PROFILE ──────────────────────────────────────────────
        {
            id: 'profile',
            code: 'P-01',
            group: 'PROFILE',
            category: 'profiles',
            en: 'PROFILE',
            jp: 'プロフィール',
            desc: 'てのくんについて',
            guide: '管理人「てのくん（一微餅ての）」の自己紹介ページです。',
            obfuscated: false,
            icon: '/assets/image/icon/profile.png',
            url: '/pages/profile/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/PROFILE/', '/contents/PROFILE/index.html']
        },

        // ── TOOLS ────────────────────────────────────────────────
        {
            id: 'glyphalt',
            code: 'T-01',
            group: 'TOOLS',
            category: 'tools',
            en: 'GLYPHALT',
            jp: 'グリファルト',
            desc: '画像をMSX風アートに変換',
            guide: '画像をレトロPC「MSX」風の色付き2レイヤードットタイル・文字グリフへ変換します。',
            obfuscated: false,
            icon: '/assets/image/icon/tools.png',
            url: '/tools/glyphalt/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/GLYPHALT/', '/contents/GLYPHALT/index.html']
        },
        {
            id: 'textalt',
            code: 'T-02',
            group: 'TOOLS',
            category: 'tools',
            en: 'TEXTALT',
            jp: 'テキスタルト',
            desc: '画像をアスキーアートに変換',
            guide: '画像をアスキーアート（AA）に変換します。単純な明暗での変換をせず、輪郭表現を精細に行えます。',
            obfuscated: false,
            icon: '/assets/image/icon/tools.png',
            url: '/tools/textalt/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/TEXTALT/', '/contents/TEXTALT/index.html']
        },
        {
            id: 'tenomoji',
            code: 'T-03',
            group: 'TOOLS',
            category: 'tools',
            en: 'TENOMOJI',
            jp: 'てのもじ',
            desc: 'ての文字でアンチ検閲',
            guide: '入力した文章・単語を、視認性を維持したまま、字形の類似する特殊文字に変換します。',
            obfuscated: false,
            icon: '/assets/image/icon/tenomoji.png',
            url: '/tools/tenomoji/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/TENOMOJI/', '/contents/TENOMOJI/index.html']
        },
        {
            id: 'paletalt',
            code: 'T-04',
            group: 'TOOLS',
            category: 'tools',
            en: 'PALETALT',
            jp: 'パレタルト',
            desc: '画像からカラーパレットを抽出',
            guide: '画像を配色パレットに変換します。ドット絵制作・配色の参考に活用してください。',
            obfuscated: false,
            icon: '/assets/image/icon/paletalt.png',
            url: '/tools/paletalt/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/PALETALT/', '/contents/PALETALT/index.html']
        },
        {
            id: 'animalt',
            code: 'T-05',
            group: 'TOOLS',
            category: 'tools',
            en: 'ANIMALT',
            jp: 'アニマルト',
            desc: '画像・動画を色付きASCII/ANSIアートに変換',
            guide: '画像・動画を色付きASCII/ANSI風アートに変換します。GLYPHALTとTEXTALTの技術を盛り込んだ集大成です。',
            obfuscated: false,
            icon: '/assets/image/icon/animalt.png',
            url: '/tools/animalt/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/ANIMALT/', '/contents/ANIMALT/index.html']
        },
        {
            id: 'prismalt',
            code: 'T-06',
            group: 'TOOLS',
            category: 'tools',
            en: 'PRISMALT',
            jp: 'プリズマルト',
            desc: '光とガラスで壁紙をつくる分光レンダラ',
            guide: '光の屈折・分光表現のシミュレーターです、そのまま画像・動画として書き出せます。',
            obfuscated: false,
            icon: '/assets/image/icon/prismalt.png',
            url: '/tools/prismalt/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/PRISMALT/', '/contents/PRISMALT/index.html']
        },
        {
            id: 'konvert',
            code: 'T-07',
            group: 'TOOLS',
            category: 'tools',
            en: 'KONVERT',
            jp: 'コンバート',
            desc: '画像にスポイラーを被せ差分を格納するツール',
            guide: '見た目は伏せ画像（スポイラー）のまま、PNGファイル内部に元の差分画像を格納・復元できるツールです。復号キーも設定できます。',
            obfuscated: false,
            icon: '/assets/image/icon/konvert.png',
            url: '/tools/konvert/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/KONVERT/', '/contents/KONVERT/index.html']
        },

        // ── GAMES ────────────────────────────────────────────────
        {
            id: 'flakalt',
            code: 'G-01',
            group: 'GAMES',
            category: 'games',
            en: 'FLAKALT',
            jp: 'フラカルト',
            desc: 'ワイヤーフレームの地対空射撃シミュレーター',
            guide: 'MS-DOSゲーム風の3D地対空射撃ゲームです。',
            obfuscated: false,
            icon: '/assets/image/icon/flight.png',
            url: '/games/flakalt/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/FLAKALT/', '/contents/FLAKALT/index.html']
        },
        {
            id: 'logicalt',
            code: 'G-02',
            group: 'GAMES',
            category: 'games',
            en: 'LOGICALT',
            jp: 'ロジカルト',
            desc: 'ドットで描く論理回路シミュレーター',
            guide: 'ピクセルで動かす論理回路シミュレーターです。粉遊びからモロに影響を受けて作りました。',
            obfuscated: false,
            icon: '/assets/image/icon/logic.png',
            url: '/games/logicalt/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/LOGICALT/', '/contents/LOGICALT/index.html']
        },
        {
            id: 'payphone',
            code: 'G-03',
            group: 'GAMES',
            category: 'games',
            en: 'PAYPHONE',
            jp: '公衆電話',
            desc: '',
            guide: '',
            obfuscated: true,
            icon: '/assets/image/icon/games.png',
            url: '/games/payphone/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/PAYPHONE/', '/contents/PAYPHONE/index.html']
        },

        // ── SANDBOX ──────────────────────────────────────────────
        {
            id: 'sandbox',
            code: 'S-01',
            group: 'SANDBOX',
            category: 'sandbox',
            en: 'SANDBOX',
            navLabel: 'SANDBOX_HOME',
            jp: 'サンドボックス',
            desc: '試作置き場',
            guide: '実験・試作品が置いてあります。開くと専用ホームに飛びます。',
            obfuscated: false,
            icon: '/assets/image/icon/sandbox.png',
            url: '/sandbox/',
            status: 'ready',
            exact: true,
            legacyPaths: ['/contents/SANDBOX/', '/contents/SANDBOX/index.html']
        },
        {
            id: 't2sound',
            code: null,
            group: 'SANDBOX',
            category: 'sandbox',
            en: 'T2Sound',
            jp: 'ティーツーサウンド',
            desc: '音でテキストをやり取りする実験',
            guide: '音声信号でテキストを送受信する実験ページです。',
            obfuscated: false,
            icon: '/assets/image/icon/sandbox.png',
            url: '/sandbox/t2sound/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/SANDBOX/SONIC_ASCII/', '/contents/SANDBOX/SONIC_ASCII/index.html']
        },
        {
            id: 'crt-eff',
            code: null,
            group: 'SANDBOX',
            category: 'sandbox',
            en: 'CRT-EFF',
            jp: 'ｼｰｱｰﾙﾃｨ-ｴﾌ',
            desc: 'ブラウン管風エフェクトの実験',
            guide: 'ブラウン管（CRT）表示風のエフェクト実験ページです。',
            obfuscated: false,
            icon: '/assets/image/icon/sandbox.png',
            url: '/sandbox/crt-eff/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/SANDBOX/CRT_EFF/', '/contents/SANDBOX/CRT_EFF/index.html']
        },

        // ── WORKS ────────────────────────────────────────────────
        {
            id: 'gallery',
            code: 'W-01',
            group: 'WORKS',
            category: 'works',
            en: 'GALLERY',
            jp: 'ギャラリー',
            desc: 'てのくんのドット絵作品ギャラリー',
            guide: '僕のドット絵を並べてあります、DLもできます。',
            obfuscated: false,
            icon: '/assets/image/icon/gallery.png',
            url: '/pages/gallery/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/GALLERY/', '/contents/GALLERY/index.html']
        },
        {
            id: 'assets',
            code: 'W-02',
            group: 'WORKS',
            category: 'works',
            en: 'ASSETS',
            jp: 'アセット',
            desc: 'サーバーで使ってる画像ギャラリー',
            guide: 'このサイトで使われている画像のギャラリーです。もう使われていない画像もあります。',
            obfuscated: false,
            icon: '/assets/image/icon/folders.png',
            url: '/pages/assets/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/ASSETS/', '/contents/ASSETS/index.html']
        },
        {
            id: 'software',
            code: 'W-03',
            group: 'WORKS',
            category: 'works',
            en: 'SOFTWARE',
            jp: 'ソフトウェア',
            desc: 'てのくんのソフトウェア配布',
            guide: 'Windows向けに制作したフリーソフトの配布ページです。すべてMITライセンスです。',
            obfuscated: false,
            icon: '/assets/image/icon/software.png',
            url: '/pages/software/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/SOFTWARE/', '/contents/SOFTWARE/index.html']
        },
        {
            id: 'poem',
            code: 'W-04',
            group: 'WORKS',
            category: 'works',
            en: 'POEM',
            jp: 'ポエム',
            desc: '眠い時に書いた文章/ポエム',
            guide: '自動筆記のアーカイブです。',
            obfuscated: false,
            icon: '/assets/image/icon/folder.png',
            url: '/pages/poem/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/POEM/', '/contents/POEM/index.html']
        },
        {
            id: 'thoughts',
            code: 'W-05',
            group: 'WORKS',
            category: 'works',
            en: 'THOUGHTS',
            jp: 'かんがえごと',
            desc: '考えたこと・呟き',
            guide: 'X(Twitter)の呟きには入り切らない言葉のアーカイブです。',
            obfuscated: false,
            icon: '/assets/image/icon/folder.png',
            url: '/pages/thoughts/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/THOUGHTS/', '/contents/THOUGHTS/index.html']
        },
        {
            id: 'font',
            code: 'W-06',
            group: 'WORKS',
            category: 'works',
            en: 'FONT',
            jp: 'フォント',
            desc: 'てのくん自作フォントの配布',
            guide: '僕の自作フォントの配布ページです。試し打ちプレビューもあります。',
            obfuscated: false,
            icon: '/assets/image/icon/fonts.png',
            url: '/pages/font/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/FONT/', '/contents/FONT/index.html']
        },

        // ── OTHER ────────────────────────────────────────────────
        {
            id: 'links',
            code: 'O-01',
            group: 'OTHER',
            category: 'others',
            en: 'LINK',
            jp: 'リンク',
            desc: 'その他リンク',
            guide: 'XやYouTube、pixiv、VRChatなど僕が活動している外部アカウントやSNSへのリンク集です。',
            obfuscated: false,
            icon: '/assets/image/icon/link.png',
            url: '/pages/links/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/LINKS/', '/contents/LINKS/index.html']
        },
        {
            id: 'policy',
            code: 'O-02',
            group: 'OTHER',
            category: 'others',
            en: 'POLICY',
            jp: '規約',
            desc: '規約:僕の作ったツール・ドット絵などを利用したい時に',
            guide: 'サイト内のツール生成物、ドット絵、フォントやソフトウェアを利用する際の利用条件・ガイドラインをまとめています。',
            obfuscated: false,
            icon: '/assets/image/icon/policy.png',
            url: '/pages/policy/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/POLICY/', '/contents/POLICY/index.html']
        },
        {
            id: 'update',
            code: 'O-03',
            group: 'OTHER',
            category: 'others',
            en: 'UPDATE',
            jp: '更新履歴',
            desc: '更新履歴。',
            guide: 'サイトのアップデートログです。⋯⋯読むの？イースターエッグも無いよ？',
            obfuscated: false,
            icon: '/assets/image/icon/update.png',
            url: '/pages/update/',
            status: 'ready',
            exact: false,
            legacyPaths: ['/contents/UPDATE/', '/contents/UPDATE/index.html']
        }
    ];

    const ITEM_MAP = new Map(ITEMS.map((item) => [item.id, item]));

    const GROUP_DEFS = [
        { id: 'tools',   label: 'TOOLS',   icon: '/assets/image/icon/tools.png' },
        { id: 'games',   label: 'GAMES',   icon: '/assets/image/icon/games.png' },
        { id: 'sandbox', label: 'SANDBOX', icon: '/assets/image/icon/sandbox.png' },
        { id: 'works',   label: 'WORKS',   icon: '/assets/image/icon/folder.png' },
        { id: 'other',   label: 'OTHER',   icon: '/assets/image/icon/folder.png' }
    ];

    const TOP_ITEMS = ITEMS.filter((item) => item.group === 'PROFILE');

    const GROUPS = GROUP_DEFS.map((def) => ({
        id: def.id,
        label: def.label,
        icon: def.icon,
        items: ITEMS.filter((item) => item.group === def.label)
    }));

    // HOME に表示する21件（t2sound, crt-eff を除き、sandbox を含む。旧 HOME/script.js と同じ並び・code）
    const HOME_PAGES = ITEMS.filter((item) => item.code !== null);

    const HOME_LEGACY_PATHS = ['/contents/HOME/', '/contents/HOME/index.html'];

    function getById(id) {
        if (!id) return null;
        return ITEM_MAP.get(String(id)) || null;
    }

    function getHref(item) {
        if (!item) return '/';
        if (item.status === 'wip') {
            return '/';
        }
        return item.url || '/';
    }

    function normalizePath(p) {
        if (!p) return '/';
        let s = String(p).split('?')[0].split('#')[0].trim().toLowerCase();
        if (!s.startsWith('/')) s = '/' + s;
        return s;
    }

    function matchLegacyList(normalizedInput, list) {
        if (!Array.isArray(list)) return false;
        const inputWithSlash = normalizedInput.endsWith('/') ? normalizedInput : normalizedInput + '/';
        for (let i = 0; i < list.length; i++) {
            const candidate = normalizePath(list[i]);
            if (normalizedInput === candidate || inputWithSlash === candidate) {
                return true;
            }
        }
        return false;
    }

    function resolveLegacyPath(pathname) {
        const norm = normalizePath(pathname);
        if (matchLegacyList(norm, HOME_LEGACY_PATHS)) {
            return '/';
        }
        for (let i = 0; i < ITEMS.length; i++) {
            const item = ITEMS[i];
            if (matchLegacyList(norm, item.legacyPaths)) {
                return getHref(item);
            }
            // wip 項目の新URLへ直接アクセスした場合もホームへ逃がす
            if (item.status === 'wip') {
                const targetNorm = normalizePath(item.url);
                const targetIndex = targetNorm + 'index.html';
                const normSlash = norm.endsWith('/') ? norm : norm + '/';
                if (norm === targetNorm || normSlash === targetNorm || norm === targetIndex) {
                    return getHref(item);
                }
            }
        }
        return null;
    }

    global.SODENMIR_SITE = Object.freeze({
        ITEMS,
        TOP_ITEMS,
        GROUPS,
        HOME_PAGES,
        getById,
        getHref,
        resolveLegacyPath
    });
})(window);
