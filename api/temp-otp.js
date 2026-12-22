const { forward } = require('./_forward');

module.exports = async (req, res) => {
  try {
    const email = (req.query && req.query.email) || '';
    if (!email) { res.status(400).send(''); return; }
    const r = await forward({
      targetUrl: 'https://smail1s.com/api/v2/mail/otp?email=' + encodeURIComponent(email),
      method: 'GET',
      timeout: 65000
    });
    res.status(r.status).setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(r.body);
  } catch (e) {
    res.status(502).send('');
  }
};
