# CareerFit AI

Static site for California state employees. GitHub Pages serves the repository root. There is no build step.

Open it with a local server so `data/*.json` loads:

```bash
python3 -m http.server 8000
```

Then visit http://127.0.0.1:8000/ (landing) or http://127.0.0.1:8000/app.html (the tools).

## What runs today

Resumes and postings are read in the browser (plain text, PDF via vendored pdf.js, DOCX via vendored mammoth). Matching, the CareerFit Score, the promotion checklist, the career health check, interview questions, and application drafts are rule-based and use only text the person supplied. Drafts quote the resume and leave placeholders where it does not support a duty.

Qualifications starts from classification titles the person copies out of CalCareers' Find my Classification, then estimates minimum-qualification patterns from class-specification text they paste and jobs they enter. The estimate stays in the browser. It is not an official determination, and the page says so. The chosen title and an optional duty statement can be carried into the application builder, interview prep, and the promotion check.

Answers stay in `localStorage`. Sample departments in `data/departments.json` are fictional and labeled.

AI assist, published employee insights, and stored early-access requests need the Cloudflare Worker in `/worker`. It is not deployed. Until `config.js` `workerUrl` is set (or someone pastes a URL in Settings and opts in), the site says AI assist is off and keeps the rule-based engine. See `worker/README.md` for D1, secrets, and deploy steps. Do not put an API key in this repository.

Early access works without the Worker: the form stays on the page and prepares a message to p.bugriyev@gmail.com.

## Tests

```bash
node --test tests/engine.test.js tests/claims.test.js tests/worker.test.mjs
python3 tests/ui.py
```

`python3 shot2.py` runs the same UI script. UI tests need Playwright and Chrome and write `previews/*.png`.
