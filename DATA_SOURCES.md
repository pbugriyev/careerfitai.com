# Data sources — CareerFit AI prototype

- **Model and factors**: Pavel Bugriyev, *LGE Final Project Proposal* (Sacramento State, April 2026), Google Drive doc 1ZInnlB-w-NvD66Nm21QDxZg2JaRuyqs8.
  - Scorecard factors: work-life balance, leadership trust, promotion fairness, remote flexibility, stress level.
  - Reality Index themes: leadership stability, decision speed, workload spikes, employee sentiment. Commute/telework, growth and pay step were added per the build brief.
  - Transfer Report: considers the employee's role, goals and life stage.
- **data/departments.json**: **SAMPLE, fictional**. The department names ("Sample Department A/B/C") and ratings are made up for demonstration.
- **data/reality.json**: dimension definitions only. It contains no data.
- **Transfer Report scoring**: rule-based point weights written for this prototype (app.js `PTS`). They are not validated or statistically derived.
- **CalHR / CalCareers**: the app only links to https://www.calhr.ca.gov/ and https://www.calcareers.ca.gov/ so users can verify classification specs, minimum qualifications and pay. No classification titles, pay ranges or statistics are bundled, because none were verified during this build.
- **"IT Supervisor II"** appears only as placeholder text and in the illustrative 72% sample card from the original landing page.
