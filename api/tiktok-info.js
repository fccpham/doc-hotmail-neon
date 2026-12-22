const { forward } = require('./_forward');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';

// Lấy username từ username thuần / @user / link kênh / combo "user|pass|..."
function extractUsername(input) {
  if (!input) return '';
  let s = String(input).trim();
  // nếu là combo nhiều tham số, lấy phần đầu
  s = s.split(/[|,;\t ]/)[0].trim();
  // bỏ scheme + domain nếu là link
  s = s.replace(/^https?:\/\/(www\.)?tiktok\.com\//i, '');
  s = s.replace(/^@/, '');
  s = s.split(/[/?#]/)[0];
  return s.trim();
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ found: false }); return; }
  try {
    const b = req.body || {};
    const username = extractUsername(b.username || b.line || '');
    if (!username) { res.status(400).json({ found: false, username: '', status: 'unknown', error: 'Thiếu username' }); return; }

    const proxy = (b.useProxy && b.proxyKey) ? b.proxyKey : null;

    const r = await forward({
      targetUrl: 'https://www.tiktok.com/@' + encodeURIComponent(username) + '?lang=en',
      method: 'GET',
      proxy,
      proxyType: b.proxyType || 'http',
      timeout: 30000,
      headers: {
        'User-Agent': UA,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9'
      }
    });

    const html = r.body || '';
    const m = html.match(/<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application\/json">([\s\S]+?)<\/script>/);
    if (!m) {
      const blocked = /verify|captcha|__tea|slardar|security check/i.test(html) || r.status === 403;
      res.status(200).json({
        found: false, username, status: 'unknown', blocked,
        note: blocked ? 'TikTok chặn/đòi xác minh — thử bật proxy' : ('Không đọc được dữ liệu (HTTP ' + r.status + ')')
      });
      return;
    }

    let data;
    try { data = JSON.parse(m[1]); } catch (e) {
      res.status(200).json({ found: false, username, status: 'unknown', error: 'Parse JSON lỗi' }); return;
    }

    const scope = (data && data['__DEFAULT_SCOPE__']) || {};
    const ud = scope['webapp.user-detail'];
    if (!ud || !ud.userInfo || !ud.userInfo.user || !ud.userInfo.user.uniqueId) {
      res.status(200).json({ found: false, username, status: 'die', note: 'Không tồn tại / bị khoá / bị ban' });
      return;
    }

    const u = ud.userInfo.user || {};
    const s = ud.userInfo.stats || ud.userInfo.statsV2 || {};
    const num = (v) => Number(v || 0);

    res.status(200).json({
      found: true,
      status: 'live',
      username: u.uniqueId || username,
      id: u.id || '',
      secUid: u.secUid || '',
      nickname: u.nickname || '',
      signature: u.signature || '',
      verified: !!u.verified,
      private: !!u.privateAccount,
      region: u.region || '',
      avatar: u.avatarMedium || u.avatarThumb || u.avatarLarger || '',
      followers: num(s.followerCount),
      following: num(s.followingCount),
      likes: num(s.heartCount != null ? s.heartCount : s.heart),
      videos: num(s.videoCount),
      friends: num(s.friendCount),
      link: 'https://www.tiktok.com/@' + (u.uniqueId || username)
    });
  } catch (e) {
    res.status(200).json({ found: false, status: 'unknown', error: e.message });
  }
};
