const { forward } = require('./_forward');

const UUID_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

// Lọc thông minh: nếu 1 dòng tài khoản bị thừa tham số, tự tách lấy
// email | password | refresh_token | client_id (giữ nguyên nếu <=4 phần).
function normalizeAccount(line) {
  const raw = String(line).trim();
  if (!raw) return '';
  const parts = raw.split('|').map(s => s.trim()).filter(Boolean);
  if (parts.length <= 4) return parts.join('|'); // đủ/thiếu -> giữ nguyên

  // email: phần đầu tiên có '@'
  const email = parts.find(p => p.includes('@')) || parts[0];
  // client_id: phần dạng UUID; nếu không có, lấy phần cuối
  let clientId = parts.find(p => UUID_RE.test(p));
  if (!clientId) clientId = parts[parts.length - 1];

  // refresh_token: phần bắt đầu bằng "M." (OAuth MSA) hoặc dài nhất trong phần còn lại
  const rest = parts.filter(p => p !== email && p !== clientId);
  let refresh = rest.find(p => /^M\./.test(p));
  if (!refresh) refresh = rest.slice().sort((a, b) => b.length - a.length)[0];

  // password: phần ngắn còn lại đầu tiên (thường ngay sau email)
  const rest2 = rest.filter(p => p !== refresh);
  const password = rest2[0] || '';

  return [email, password, refresh, clientId].filter(x => x != null && x !== '').join('|');
}

function normalizeData(data) {
  return String(data)
    .split(/\r?\n/)
    .map(normalizeAccount)
    .filter(Boolean)
    .join('\n');
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ data: [], error: 'POST only' }); return; }
  try {
    const b = req.body || {};
    const { mode, data, proxy, proxyList, proxyType } = b;
    if (!mode || !data) { res.status(400).json({ data: [{ email: null, error: 'Thiếu mode hoặc data', messages: [] }] }); return; }

    // pick outbound proxy (first of list, or single)
    let outboundProxy = null;
    if (Array.isArray(proxyList) && proxyList.length) outboundProxy = proxyList[0];
    else if (proxy) outboundProxy = proxy;

    const cleanData = normalizeData(data);

    const r = await forward({
      targetUrl: 'https://smail1s.com/get_messages',
      method: 'POST',
      body: { mode, data: cleanData },
      proxy: outboundProxy,
      proxyType: proxyType || 'http'
    });
    res.status(r.status).setHeader('Content-Type', 'application/json');
    res.send(r.body);
  } catch (e) {
    res.status(502).json({ data: [{ email: null, error: 'Backend/Proxy error: ' + e.message, messages: [] }] });
  }
};
