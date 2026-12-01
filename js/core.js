// =====================================================================
// 檔案：js/core.js
// 訂購網頁與後台共用：Firebase 連線、計價規則、花束插圖、小工具
// =====================================================================
import { firebaseConfig } from '../firebase-config.js';

const V = '12.19.0';
const CDN = `https://www.gstatic.com/firebasejs/${V}`;

/* ---------- 資料存取層：把 Firebase 包成幾個簡單函式（測試時可換成模擬資料庫） ---------- */
export async function createApi() {
  if (window.__MOCK_API__) return window.__MOCK_API__;
  const emu = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('emu');
  if (!emu && (!firebaseConfig.projectId || firebaseConfig.projectId.startsWith('請貼上'))) {
    throw Object.assign(new Error('尚未設定 firebase-config.js'), { code: 'not-configured' });
  }
  const [{ initializeApp }, fs, au] = await Promise.all([
    import(`${CDN}/firebase-app.js`), import(`${CDN}/firebase-firestore.js`), import(`${CDN}/firebase-auth.js`),
  ]);
  const app = initializeApp(emu && firebaseConfig.projectId.startsWith('請貼上') ? { apiKey: 'demo-key', projectId: 'demo-shiba-flower', authDomain: 'localhost' } : firebaseConfig);
  const db = fs.getFirestore(app);
  const auth = au.getAuth(app);
  // 本機測試：網址加上 ?emu=1 時改連 Firebase 模擬器（firebase emulators:start）
  if (['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('emu')) {
    fs.connectFirestoreEmulator(db, '127.0.0.1', 8080);
    au.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  }
  const ref = (p) => fs.doc(db, p);
  const snapData = (s) => (s.exists() ? { id: s.id, ...s.data() } : null);
  const fix = (data) => data; // Firestore 物件直接寫入
  return {
    kind: 'firebase',
    serverTime: () => fs.serverTimestamp(),
    inc: (n) => fs.increment(n),
    ts: (d) => fs.Timestamp.fromDate(d),
    async get(p) { return snapData(await fs.getDoc(ref(p))); },
    set: (p, d, merge = false) => fs.setDoc(ref(p), fix(d), { merge }),
    update: (p, d) => fs.updateDoc(ref(p), fix(d)),
    del: (p) => fs.deleteDoc(ref(p)),
    async batch(ops) {
      const b = fs.writeBatch(db);
      for (const o of ops) {
        if (o.type === 'set') b.set(ref(o.path), o.data, { merge: !!o.merge });
        else if (o.type === 'update') b.update(ref(o.path), o.data);
        else b.delete(ref(o.path));
      }
      await b.commit();
    },
    watchDoc: (p, cb, err) => fs.onSnapshot(ref(p), (s) => cb(snapData(s)), err),
    watchCol: (p, cb, err, order) => fs.onSnapshot(
      order ? fs.query(fs.collection(db, p), fs.orderBy(order, 'desc')) : fs.collection(db, p),
      (qs) => cb(qs.docs.map((d) => ({ id: d.id, ...d.data() }))), err),
    auth: {
      onChange: (cb) => au.onAuthStateChanged(auth, cb),
      signIn: (e, p) => au.signInWithEmailAndPassword(auth, e, p),
      signOut: () => au.signOut(auth),
      reset: (e) => au.sendPasswordResetEmail(auth, e),
    },
  };
}

/* ---------- 小工具 ---------- */
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const nt = (n) => 'NT$' + Math.round(Number(n) || 0).toLocaleString('zh-TW');
const TZ = 'Asia/Taipei';
export const toDate = (v) => (v == null ? null : typeof v.toDate === 'function' ? v.toDate() : new Date(v));
export const tpDate = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(toDate(d) || new Date());
export const fmtT = (d) => (d ? new Intl.DateTimeFormat('zh-TW', { timeZone: TZ, month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(toDate(d)) : '—');
export const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
export const diffDays = (a, b) => { const p = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((p(b) - p(a)) / 864e5); };
export const wday = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
export const normPhone = (s) => String(s || '').replace(/[\s-]/g, '');
export async function sha256(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
export function randomToken(n = 24) { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'; return [...crypto.getRandomValues(new Uint8Array(n))].map((b) => A[b % A.length]).join(''); }
export function genOrderNo() { const A = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; return 'SB' + tpDate().replace(/-/g, '').slice(2) + '-' + [...crypto.getRandomValues(new Uint8Array(6))].map((b) => A[b % A.length]).join(''); }
export function toast(t) { let el = $('#toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.append(el); } el.textContent = t; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), 2600); }
export const CITIES = ['臺北市', '新北市', '桃園市', '臺中市', '臺南市', '高雄市', '基隆市', '新竹市', '嘉義市', '新竹縣', '苗栗縣', '彰化縣', '南投縣', '雲林縣', '嘉義縣', '屏東縣', '宜蘭縣', '花蓮縣', '臺東縣', '澎湖縣', '金門縣', '連江縣'];
export const STATUS = { pending_payment: '待匯款', paid: '已入帳', shipped: '已出貨', completed: '已完成', cancelled: '已取消' };

/* ---------- 預設設定（Firebase 還沒有設定時使用） ---------- */
export const DEF = {
  store: { name: '柴日花室' },
  // 以下沿用你在 Claude 版調整好的商品與運費；第一次登入後台按「儲存所有設定」即生效（匯款帳號請在後台填寫）
  products: [
    { id: 'SB-07', name: '初見・First Love', count: 7, price: 980, active: true, desc: '初次相遇的甜，將七顆草莓化作一份小小的心意', image: null, imageSrc: null, trackStock: false },
    { id: 'SB-09', name: '冬日・Summer Breeze', count: 7, price: 1080, active: true, desc: '冬季熱推！奶油色包裝與草莓的浪漫感', image: null, imageSrc: null, trackStock: false },
    { id: 'SB-13', name: '久伴・Stay With You', count: 9, price: 1380, active: true, desc: '藏著長長久久的寓意，適合送給重要的人', image: null, imageSrc: null, trackStock: false },
    { id: 'P-ONLYYOU', name: '拾壹・Only You', count: 11, price: 1580, active: true, desc: '一心一意，把最好的留給唯一', image: null, imageSrc: null, trackStock: false },
  ],
  prices: {},
  shipping: { base: 0, cold: 160, perBox: 1, free: 3000 },
  bank: { name: '（請設定）銀行', code: '000', branch: '（請設定）分行', account: '0000000000000', holder: '（請設定）戶名' },
  payment: { hours: 48 },
  delivery: { min: 7, max: 21, blocked: [0] },
  maxQty: 8,
};
export function mergeConfig(d) {
  const S = structuredClone(DEF);
  if (!d) return S;
  const x = JSON.parse(JSON.stringify({ ...d, id: undefined }));
  return { ...S, ...x, store: { ...S.store, ...x.store }, shipping: { ...S.shipping, ...x.shipping }, bank: { ...S.bank, ...x.bank }, payment: { ...S.payment, ...x.payment }, delivery: { ...S.delivery, ...x.delivery }, products: Array.isArray(x.products) ? x.products : S.products };
}

/** 合併商店設定與 products 集合：products 集合有資料時以它為準（依 sort 排序）；
 *  還沒有時沿用舊版 config/shop 內的商品清單或預設值 */
export function withProducts(cfgDoc, rows) {
  const S = mergeConfig(cfgDoc);
  if (Array.isArray(rows) && rows.length) {
    S.products = rows.slice().sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
      .map(({ sort, updatedAt, ...p }) => ({ ...p, image: p.image || null, imageSrc: p.imageSrc || null }));
  }
  return S;
}

/* ---------- 計價與優惠代碼（與 firestore.rules 的驗算一致） ---------- */
export function checkCoupon(c, subtotal, myUses) {
  if (!c) return { ok: false, msg: '查無此優惠代碼' };
  if (!c.active) return { ok: false, msg: '此優惠代碼已失效' };
  const now = Date.now();
  if (c.start && now < toDate(c.start).getTime()) return { ok: false, msg: '此優惠代碼尚未開始' };
  if (c.end && now > toDate(c.end).getTime()) return { ok: false, msg: '此優惠代碼已過期' };
  if (c.limit != null && (c.used || 0) >= c.limit) return { ok: false, msg: '此優惠代碼已達使用上限' };
  if (c.perPerson != null && myUses != null && myUses >= c.perPerson) return { ok: false, msg: `每人限用 ${c.perPerson} 次，您已用完` };
  if (subtotal < (c.min || 0)) return { ok: false, msg: `商品金額滿 ${nt(c.min)} 才可使用` };
  return { ok: true };
}
export const discountOf = (c, sub) => { let d = c.type === 'amount' ? c.value : Math.floor(sub * c.value / 100); if (c.max) d = Math.min(d, c.max); return Math.max(0, Math.min(d, sub)); };
export const describe = (c) => (c.type === 'amount' ? `折抵 ${nt(c.value)}` : `${(100 - c.value) % 10 === 0 ? (100 - c.value) / 10 : 100 - c.value} 折${c.max ? `（最高折 ${nt(c.max)}）` : ''}`);
export function calcShip(S, subtotal, discount, qty, cold) {
  const sh = S.shipping;
  const free = sh.free != null && sh.free !== '' && subtotal - discount >= sh.free;
  const shipping = free ? 0 : Number(sh.base) || 0;
  const boxes = cold ? (sh.perBox > 0 ? Math.ceil(qty / sh.perBox) : 1) : 0;
  return { free, shipping, boxes, coldFee: (Number(sh.cold) || 0) * boxes };
}

/* ---------- 照片與插圖 ---------- */
export const okId = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(id);
const imgCache = new Map();
// 正式網站透過 Cloudflare 的 /img/<編號> 取得照片（有邊緣快取，不耗 Firebase 流量）；
// 本機測試沒有 Cloudflare Functions，改為直接讀 Firestore。
const EDGE_IMG = location.protocol === 'https:' && !['localhost', '127.0.0.1'].includes(location.hostname);
/** 取得照片網址：正式站回傳 /img/<編號>，本機回傳 data URL；有快取 */
export async function loadImage(api, id) {
  if (!okId(id)) return null;
  if (imgCache.has(id)) return imgCache.get(id);
  if (EDGE_IMG) { const u = Promise.resolve(`/img/${id}`); imgCache.set(id, u); return u; }
  const p = api.get(`images/${id}`).then((d) => (d && typeof d.data === 'string' && d.data.startsWith('data:image/') ? d.data : null)).catch(() => null);
  imgCache.set(id, p);
  return p;
}
export function rememberImage(id, dataUrl) { imgCache.set(id, Promise.resolve(dataUrl)); }
/** 把 [data-img] 的空格填入照片；讀不到就保留插圖 */
export function hydrateImages(api, root = document) {
  $$('[data-img]', root).forEach(async (box) => {
    const id = box.dataset.img; const src = await loadImage(api, id);
    if (src && box.dataset.img === id) { box.innerHTML = `<img src="${esc(src)}" alt="">`; box.classList.add('photo'); }
  });
}
export const BERRY_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <radialGradient id="gB" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#ff6f8e"/><stop offset=".55" stop-color="#e3234f"/><stop offset="1" stop-color="#a5102f"/></radialGradient>
  <linearGradient id="gW" x1="0" x2="1"><stop offset="0" stop-color="var(--paper2)"/><stop offset=".5" stop-color="var(--paper)"/><stop offset="1" stop-color="var(--paper2)"/></linearGradient>
  <symbol id="berry" viewBox="0 0 40 46"><path d="M20 44C8 36 2 24 4 15C6 7 14 6 20 10C26 6 34 7 36 15C38 24 32 36 20 44Z" fill="url(#gB)"/>
  <path d="M11 14C9 18 9 24 12 29" stroke="#fff" stroke-opacity=".35" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <g fill="#ffe79a"><ellipse cx="14" cy="20" rx="1.1" ry="1.6"/><ellipse cx="22" cy="18" rx="1.1" ry="1.6"/><ellipse cx="29" cy="21" rx="1.1" ry="1.6"/><ellipse cx="17" cy="27" rx="1.1" ry="1.6"/><ellipse cx="25" cy="28" rx="1.1" ry="1.6"/><ellipse cx="20" cy="35" rx="1.1" ry="1.6"/></g>
  <path d="M20 11L11 5L17 10L13 1L20 8L27 1L23 10L29 5Z" fill="#3c9a5f"/><rect x="19" y="0" width="2" height="7" rx="1" fill="#2f7d4f"/></symbol></defs></svg>`;
function rowsFor(n) { if (n <= 7) return [2, 3, 2]; if (n <= 9) return [2, 3, 4]; if (n <= 13) return [3, 4, 6]; const r = []; let left = n, w = 3; while (left > 0) { r.push(Math.min(w, left)); left -= w; w++; } return r; }
export function bouquet(n) {
  n = Math.max(1, Math.min(30, Number(n) || 7));
  const rows = rowsFor(n), bw = 30, bh = 35, gap = 27, rg = 24; let berries = '', y = 14;
  rows.forEach((c, ri) => { const x0 = 100 - (c - 1) * gap / 2; for (let i = 0; i < c; i++) { const dx = (ri % 2 ? 4 : -4) * (i % 2 ? 1 : -1); berries += `<use href="#berry" x="${x0 + i * gap - bw / 2 + dx}" y="${y + (i % 2 ? 3 : 0)}" width="${bw}" height="${bh}" transform="rotate(${(i - (c - 1) / 2) * 7} ${x0 + i * gap} ${y + 18})"/>`; } y += rg; });
  const top = y + 8;
  return `<svg viewBox="0 0 200 ${top + 120}" role="img" aria-label="${n}顆草莓花束"><ellipse cx="100" cy="${top + 112}" rx="46" ry="6" fill="#000" opacity=".08"/>
    <path d="M30 ${top - 28} Q100 ${top - 60} 170 ${top - 28} L118 ${top + 104} L82 ${top + 104}Z" fill="var(--paper2)"/>
    <path d="M44 ${top - 40} Q60 ${top - 70} 78 ${top - 44}M156 ${top - 40} Q140 ${top - 72} 122 ${top - 44}" stroke="#3c9a5f" stroke-width="5" fill="none" stroke-linecap="round"/>${berries}
    <path d="M26 ${top - 8} L100 ${top + 108} L174 ${top - 8} Q100 ${top + 22} 26 ${top - 8}Z" fill="url(#gW)"/><path d="M26 ${top - 8} Q100 ${top + 22} 174 ${top - 8}" stroke="#fff" stroke-opacity=".7" stroke-width="2" fill="none"/>
    <path d="M100 ${top + 56} q-26 -16 -30 2 q4 14 30 2 q26 12 30 -2 q-4 -18 -30 -2z" fill="var(--berry)"/><path d="M97 ${top + 58} l-10 30 l8 -4 l5 8z M103 ${top + 58} l10 30 l-8 -4 l-5 8z" fill="var(--berry)" opacity=".9"/><circle cx="100" cy="${top + 57}" r="5" fill="#fff" opacity=".85"/></svg>`;
}
