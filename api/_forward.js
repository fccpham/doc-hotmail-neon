// Shared upstream forwarder with optional outbound proxy.
// Files starting with "_" are ignored by Vercel's routing (helper only).
const https = require('https');
const { HttpsProxyAgent } = require('https-proxy-agent');
const { SocksProxyAgent } = require('socks-proxy-agent');

// proxy formats accepted: "host:port" or "host:port:user:pass"
function buildProxyUrl(proxy, type) {
  if (!proxy) return null;
  const parts = String(proxy).trim().split(':');
  let authority;
  if (parts.length >= 4) {
    const host = parts[0];
    const port = parts[1];
    const user = parts[2];
    const pass = parts.slice(3).join(':');
    authority = `${encodeURIComponent(user)}:${encodeURIComponent(pass)}@${host}:${port}`;
  } else if (parts.length === 2) {
    authority = `${parts[0]}:${parts[1]}`;
  } else {
    return null;
  }
  const t = String(type || 'http').toLowerCase();
  let scheme = 'http';
  if (t.startsWith('socks')) scheme = t.includes('4') ? 'socks4' : 'socks5';
  return `${scheme}://${authority}`;
}

function agentFor(proxyUrl) {
  if (!proxyUrl) return undefined;
  if (proxyUrl.startsWith('socks')) return new SocksProxyAgent(proxyUrl);
  return new HttpsProxyAgent(proxyUrl);
}

function forward({ targetUrl, method = 'GET', body = null, proxy = null, proxyType = 'http', timeout = 90000, headers: extraHeaders = null }) {
  return new Promise((resolve, reject) => {
    let u;
    try { u = new URL(targetUrl); } catch (e) { return reject(new Error('Bad target URL')); }

    const payload = body != null ? (typeof body === 'string' ? body : JSON.stringify(body)) : null;
    let agent;
    try { agent = agentFor(buildProxyUrl(proxy, proxyType)); }
    catch (e) { return reject(new Error('Invalid proxy: ' + e.message)); }

    const headers = Object.assign({
      'Accept': '*/*',
      'User-Agent': 'Mozilla/5.0 (compatible; MailReader/1.0)'
    }, extraHeaders || {});
    if (payload) {
      if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(payload);
    }

    const opts = {
      method,
      hostname: u.hostname,
      port: u.port || 443,
      path: u.pathname + u.search,
      headers,
      agent
    };

    const req = https.request(opts, (res) => {
      const chunks = [];
      res.on('data', (d) => chunks.push(d));
      res.on('end', () => resolve({
        status: res.statusCode || 502,
        body: Buffer.concat(chunks).toString('utf8'),
        contentType: res.headers['content-type'] || 'application/json'
      }));
    });
    req.on('error', reject);
    req.setTimeout(timeout, () => req.destroy(new Error('Upstream timeout')));
    if (payload) req.write(payload);
    req.end();
  });
}

module.exports = { forward, buildProxyUrl };
