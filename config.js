/* Leave workerUrl empty until the Cloudflare Worker in /worker is deployed.
   AI assist and published insights stay off while this is empty. */
window.CAREERFIT_CONFIG = {
  workerUrl: '',
  contactEmail: 'p.bugriyev@gmail.com'
};

window.careerfitWorkerOrigin = function (raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  let url;
  try { url = new URL(value); } catch (e) { return ''; }
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol === 'https:' || (url.protocol === 'http:' && local)) return url.origin;
  return '';
};
