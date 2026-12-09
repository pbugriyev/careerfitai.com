# Data sources — CareerFit AI prototype

- **Model and factors**: Pavel Bugriyev, *LGE Final Project Proposal* (Sacramento State, April 2026), Google Drive doc 1ZInnlB-w-NvD66Nm21QDxZg2JaRuyqs8.
  - Scorecard factors: work-life balance, leadership trust, promotion fairness, remote flexibility, stress level.
  - Reality Index themes: leadership stability, decision speed, workload spikes, employee sentiment. Commute/telework, growth and pay step were added per the build brief.
  - Transfer Report: considers the employee's role, goals and life stage.
- **data/departments.json**: **SAMPLE, fictional**. The department names ("Sample Department A/B/C") and ratings are made up for demonstration.
- **data/reality.json**: dimension definitions only. It contains no data.
- **Transfer Report scoring**: rule-based point weights in `engine.js` (`PTS`). They are not validated or statistically derived. The CareerFit Score is a weighted checklist (70% those points, 30% Reality Index when one exists). It is not a statistical likelihood of long-term success.
- **Promotion Reality Check and Career Health Check**: point tables in `engine.js` (`PROMOTION`, `HEALTH`). The person picks every answer. The health check stores past scores in the browser. Neither uses CalHR exam results, pay, or labor-market data.
- **Upload match and drafts**: word overlap between the resume text and posting lines the person supplied. SOQ, cover letter, and resume drafts quote resume sentences and insert a placeholder when nothing close is found. They do not add employers, dates, or credentials.
- **Employee insights**: illustrative quotes on the landing page are samples. Real notes are submitted in the app. Publishing requires the Worker in `/worker` (D1, moderation). Nothing is shown as verified until it is published. A ca.gov address stores only the domain.
- **AI**: optional. The Worker proxies an OpenAI-compatible API. The key is a Worker secret. With no Worker URL, or without the opt-in checkbox, the site does not call a model.
- **CalHR / CalCareers**: the app links to https://www.calhr.ca.gov/, https://www.calcareers.ca.gov/, and Find my Classification at https://calcareers.ca.gov/Core/search/classification/. It does not download class specifications or exam results. Minimum-qualification estimates use only text, jobs, and education the person enters in the browser. No classification titles, pay ranges, or statistics are bundled. CareerFit is not affiliated with or endorsed by CalHR or CalCareers.
- **"IT Supervisor II"** appears only as placeholder text and in the illustrative 72% sample card from the original landing page.
