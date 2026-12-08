(function () {
  const cfg = window.CAREERFIT_CONFIG || {workerUrl: '', contactEmail: 'p.bugriyev@gmail.com'};
  const contact = cfg.contactEmail || 'p.bugriyev@gmail.com';
  const form = document.getElementById('earlyForm');
  const thanks = document.getElementById('earlyThanks');
  if (!form || !thanks) return;

  function storedWorker() {
    try {
      const raw = localStorage.getItem('cf_worker');
      if (!raw) return cfg.workerUrl || '';
      const parsed = JSON.parse(raw);
      return parsed || cfg.workerUrl || '';
    } catch (e) {
      return cfg.workerUrl || '';
    }
  }

  form.addEventListener('submit', async function (ev) {
    ev.preventDefault();
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const addr = String(data.get('email') || '').trim();
    const department = String(data.get('department') || '').trim();
    const website = String(data.get('website') || '').trim();
    const error = document.getElementById('earlyError');
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) {
      error.hidden = false;
      error.textContent = 'Enter your name and a valid email.';
      return;
    }
    error.hidden = true;
    const body = 'Name: ' + name + '\nEmail: ' + addr + '\nDepartment: ' + (department || '(not provided)') + '\n\nSent from the CareerFit AI early access form on careerfitai.com.';
    const mailto = 'mailto:' + contact + '?subject=' + encodeURIComponent('CareerFit AI early access request') + '&body=' + encodeURIComponent(body);
    const link = document.getElementById('earlyMailto');
    const pre = document.getElementById('earlyBody');
    const text = document.getElementById('earlyThanksText');
    const title = document.getElementById('earlyThanksTitle');
    link.href = mailto;
    pre.textContent = body;
    let stored = false;
    let failed = false;
    const origin = window.careerfitWorkerOrigin ? careerfitWorkerOrigin(storedWorker()) : '';
    if (origin && !website) {
      try {
        const res = await fetch(origin + '/api/early-access', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({name, email: addr, department, website: ''}),
          signal: AbortSignal.timeout(12000)
        });
        const json = await res.json().catch(function () { return {}; });
        stored = res.ok && json.stored === true;
        failed = !stored;
      } catch (e) {
        failed = true;
      }
    }
    if (stored) {
      text.textContent = 'Thank you, ' + name + '. Your request was saved by the CareerFit Worker. It is stored for follow-up and was not sent as an email. You are still on CareerFit AI. You can also send the copy below to ' + contact + '.';
    } else if (website) {
      text.textContent = 'Thank you. If you meant to reach CareerFit AI, email ' + contact + '. You are still on this page.';
    } else {
      text.textContent = 'Thank you, ' + name + '. ' + (failed ? 'The online inbox did not accept the request. ' : '') + 'You are still on CareerFit AI. Send the message below to ' + contact + ', or use the email link. Nothing was sent to a form service.';
    }
    form.hidden = true;
    thanks.hidden = false;
    if (location.hash !== '#start') history.replaceState(null, '', '#start');
    title.focus();
  });

  document.getElementById('earlyAgain').addEventListener('click', function () {
    thanks.hidden = true;
    form.hidden = false;
    form.querySelector('input[name=name]').focus();
  });
})();
