const { forward } = require('./_forward');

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

    const r = await forward({
      targetUrl: 'https://smail1s.com/get_messages',
      method: 'POST',
      body: { mode, data },
      proxy: outboundProxy,
      proxyType: proxyType || 'http'
    });
    res.status(r.status).setHeader('Content-Type', 'application/json');
    res.send(r.body);
  } catch (e) {
    res.status(502).json({ data: [{ email: null, error: 'Backend/Proxy error: ' + e.message, messages: [] }] });
  }
};
