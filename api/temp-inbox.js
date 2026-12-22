const { forward } = require('./_forward');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ messages: [] }); return; }
  try {
    const { email } = req.body || {};
    if (!email) { res.status(400).json({ messages: [], error: 'Thiếu email' }); return; }
    const r = await forward({
      targetUrl: 'https://smail1s.com/api/v2/mail/inbox',
      method: 'POST',
      body: { email }
    });
    res.status(r.status).setHeader('Content-Type', 'application/json');
    res.send(r.body);
  } catch (e) {
    res.status(502).json({ messages: [], error: 'Backend error: ' + e.message });
  }
};
