const { forward } = require('./_forward');

module.exports = async (req, res) => {
  try {
    const b = req.body || {};
    const body = {};
    if (b.mailbox) body.mailbox = b.mailbox;
    if (b.domain) body.domain = b.domain;
    const r = await forward({
      targetUrl: 'https://smail1s.com/api/v2/mail/create',
      method: 'POST',
      body
    });
    res.status(r.status).setHeader('Content-Type', 'application/json');
    res.send(r.body);
  } catch (e) {
    res.status(502).json({ success: false, message: 'Backend error: ' + e.message });
  }
};
