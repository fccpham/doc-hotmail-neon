const { forward } = require('./_forward');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ success: false, message: 'POST only' }); return; }
  try {
    const b = req.body || {};
    const { line, useProxy, proxyKey } = b;
    if (!line) { res.status(400).json({ success: false, message: 'Thiếu line' }); return; }

    // smail1s supports proxy natively for the tiktok check
    const body = { line };
    if (useProxy && proxyKey) { body.useProxy = true; body.proxyKey = proxyKey; }

    const r = await forward({
      targetUrl: 'https://smail1s.com/api/check-tiktok-single',
      method: 'POST',
      body,
      timeout: 70000
    });
    res.status(r.status).setHeader('Content-Type', 'application/json');
    res.send(r.body);
  } catch (e) {
    res.status(502).json({ success: false, message: 'Backend error: ' + e.message });
  }
};
