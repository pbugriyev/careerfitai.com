#!/usr/bin/env python3
"""Browser checks and screenshots for CareerFit AI. Serves the repo and drives Chrome."""
import html
import subprocess
import sys
import time
import zipfile
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
FIX = ROOT / 'tests' / 'fixtures'
PREV = ROOT / 'previews'
PORT = '8765'
BASE = f'http://127.0.0.1:{PORT}/'
CHROME = '/usr/bin/google-chrome'


def write_docx(path, text):
    def para(line):
        safe = (line.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;'))
        return f'<w:p><w:r><w:t xml:space="preserve">{safe}</w:t></w:r></w:p>'
    document = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
        + ''.join(para(line) for line in text.splitlines())
        + '<w:sectPr/></w:body></w:document>'
    )
    types = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>'''
    rels = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>'''
    with zipfile.ZipFile(path, 'w') as z:
        z.writestr('[Content_Types].xml', types)
        z.writestr('_rels/.rels', rels)
        z.writestr('word/document.xml', document)
        z.writestr('word/_rels/document.xml.rels',
                   '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                   '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>')


def ensure_fixtures():
    FIX.mkdir(parents=True, exist_ok=True)
    PREV.mkdir(parents=True, exist_ok=True)
    posting = (FIX / 'posting.txt').read_text()
    resume = (FIX / 'resume.txt').read_text()
    docx = FIX / 'posting.docx'
    if not docx.exists():
        write_docx(docx, posting)
    pdf = FIX / 'resume.pdf'
    if not pdf.exists():
        page = FIX / 'resume-print.html'
        page.write_text('<!doctype html><meta charset="utf-8"><pre>' + html.escape(resume) + '</pre>')
        subprocess.check_call([
            CHROME, '--headless', '--disable-gpu', '--no-pdf-header-footer',
            f'--print-to-pdf={pdf}', page.as_uri()
        ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def wait_port():
    import socket
    for _ in range(50):
        try:
            with socket.create_connection(('127.0.0.1', int(PORT)), 0.2):
                return
        except OSError:
            time.sleep(0.1)
    raise RuntimeError('server did not start')


def overflow(pg, width):
    sw = pg.evaluate('() => document.documentElement.scrollWidth')
    assert sw <= width + 2, (width, sw)


def shot(pg, name):
    pg.screenshot(path=str(PREV / name), full_page=True)


def main():
    ensure_fixtures()
    server = subprocess.Popen(
        [sys.executable, '-m', 'http.server', PORT, '--bind', '127.0.0.1'],
        cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    wait_port()
    errors = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=CHROME)
            for width in (1440, 390):
                ctx = browser.new_context(viewport={'width': width, 'height': 900})
                pg = ctx.new_page()
                pg.on('pageerror', lambda e: errors.append('pageerror ' + str(e)))
                pg.on('console', lambda m: errors.append('console ' + m.text) if m.type == 'error' else None)

                def guard(route):
                    url = route.request.url
                    if any(h in url for h in ('127.0.0.1:' + PORT, 'fonts.googleapis.com', 'fonts.gstatic.com')):
                        route.continue_()
                    else:
                        errors.append('unexpected request ' + url)
                        route.abort()
                pg.route('**/*', guard)

                pg.goto(BASE + 'index.html')
                pg.wait_for_selector('#earlyForm')
                html_text = pg.content()
                assert 'formsubmit.co' not in html_text
                assert 'contact@careerfit' not in html_text.lower()
                assert 'calculating the statistical likelihood' not in html_text
                assert 'not a statistical likelihood of long-term success' in html_text
                overflow(pg, width)
                shot(pg, f'0-landing-{width}.png')

                pg.fill('input[name=name]', 'Pavel')
                pg.fill('input[name=email]', 'p.bugriyev@gmail.com')
                pg.fill('input[name=department]', 'Sample Department A (fictional)')
                pg.click('#earlyForm button[type=submit]')
                pg.wait_for_selector('#earlyThanks:not([hidden])')
                thanks = pg.inner_text('#earlyThanks')
                assert 'Thank you, Pavel' in thanks
                assert 'p.bugriyev@gmail.com' in thanks
                assert 'still on CareerFit AI' in thanks
                assert pg.locator('#earlyForm').is_hidden()
                overflow(pg, width)
                pg.locator('#earlyThanks').screenshot(path=str(PREV / f'9-early-access-{width}.png'))

                pg.goto(BASE + 'app.html#scorecard')
                pg.wait_for_selector('.sc')
                pg.fill('#deptName', 'Sample Department A (fictional)')
                pg.select_option('select[name=wlb]', '5')
                pg.click('#rateForm button')
                assert '3 rating(s)' in pg.inner_text('#scoreTable')
                hint = pg.evaluate("() => getComputedStyle(document.querySelector('#swipeHint')).display")
                assert hint == ('block' if width <= 700 else 'none'), hint
                overflow(pg, width)
                shot(pg, f'1-scorecard-{width}.png')

                pg.goto(BASE + 'app.html#reality')
                pg.wait_for_selector('#riRows input')
                pg.fill('#riRole', 'IT Supervisor II at Sample Department A (fictional)')
                for name, val in [('r_workload', '3'), ('p_workload', '9'), ('r_telework', '8'), ('p_telework', '8'), ('r_growth', '7')]:
                    pg.fill(f'input[name={name}]', val)
                pg.click('#riForm button')
                pg.wait_for_selector('#riOut .ring')
                overflow(pg, width)
                shot(pg, f'2-reality-index-{width}.png')

                pg.goto(BASE + 'app.html#intake')
                pg.wait_for_selector('#factorInputs select', state='attached')
                pg.set_input_files('#resumeFile', str(FIX / 'resume.txt'))
                pg.set_input_files('#postingFile', str(FIX / 'posting.txt'))
                pg.wait_for_function("() => document.querySelector('#dutyLines').value.includes('budget')")
                pg.fill('#personName', 'Alex Rivera')
                pg.click('#intakeForm button[type=submit]')
                pg.wait_for_selector('#intakeOut .ring')
                matched = pg.inner_text('#intakeOut')
                assert '2 of 5' in matched
                assert 'Word-overlap' in matched
                overflow(pg, width)
                shot(pg, f'4-intake-{width}.png')

                pg.goto(BASE + 'app.html#documents')
                pg.wait_for_selector('#draftText')
                soq = pg.inner_text('#draftText')
                assert 'DRAFT — review before you submit' in soq
                assert 'Add a specific example from your own experience' in soq
                assert 'Prepare budget reports for a 12-person unit' in soq
                assert 'Department of Finance' not in soq
                assert 'Bachelor' not in soq
                overflow(pg, width)
                shot(pg, f'5-documents-{width}.png')
                pg.click('#docCover')
                cover = pg.inner_text('#draftText')
                assert 'Name: Alex Rivera' in cover
                assert 'Prepare budget reports for a 12-person unit' in cover
                pg.click('#docResume')
                resume_draft = pg.inner_text('#draftText')
                assert 'Gap — write this yourself:' in resume_draft
                assert 'recruitment' in resume_draft

                pg.goto(BASE + 'app.html#interview')
                pg.wait_for_selector('#interviewOut .q-block')
                interview = pg.inner_text('#interviewOut')
                assert 'Plan and direct the work of an information technology unit' in interview
                assert 'fictional sample' in interview
                assert 'Do not describe the workplace beyond this number' in interview
                pg.fill('#interviewOut textarea >> nth=0', 'I will write my own situation here.')
                overflow(pg, width)
                shot(pg, f'6-interview-{width}.png')

                pg.goto(BASE + 'app.html#forecast')
                pg.wait_for_selector('#promoForm select')
                pg.fill('input[name=target]', 'IT Supervisor II')
                for name, val in [
                    ('promo_years', '4plus'), ('promo_mq', 'yes'), ('promo_list', 'on'),
                    ('promo_lead', 'formal'), ('promo_support', 'yes'), ('promo_evidence', 'list'),
                    ('promo_capacity', 'high')
                ]:
                    pg.select_option(f'select[name={name}]', val)
                pg.click('#promoForm button')
                promo = pg.inner_text('#promoOut')
                assert '100 / 100' in promo
                assert 'not a probability of being promoted' in promo
                for name, val in [
                    ('health_training', 'yes'), ('health_postings', 'more'), ('health_conversations', 'two'),
                    ('health_applications', 'submitted'), ('health_energy', 'steady'), ('health_next', 'yes')
                ]:
                    pg.select_option(f'select[name={name}]', val)
                pg.click('#healthForm button')
                for name, val in [
                    ('health_training', 'some'), ('health_postings', 'once'), ('health_conversations', 'one'),
                    ('health_applications', 'planning'), ('health_energy', 'mixed'), ('health_next', 'vague')
                ]:
                    pg.select_option(f'select[name={name}]', val)
                pg.click('#healthForm button')
                health = pg.inner_text('#healthOut')
                assert '50 / 100' in health
                assert 'not a measure of pay or market demand' in health
                assert 'Change since the previous check' in health
                assert pg.locator('#healthHistory li').count() == 2
                overflow(pg, width)
                shot(pg, f'7-forecast-{width}.png')

                pg.goto(BASE + 'app.html#insights')
                pg.wait_for_selector('#publishedInsights')
                pg.fill('#insightDept', 'Sample Department A (fictional)')
                pg.fill('#insightComment', 'Winter workload spikes and plans change with little notice.')
                pg.click('#insightForm button[type=submit]')
                pg.wait_for_selector('#localInsights blockquote')
                local = pg.inner_text('#localInsights')
                assert 'Only on this browser' in local
                assert 'Not published' in local
                assert 'Not verified' in local
                published = pg.inner_text('#publishedInsights')
                assert 'No published submissions yet' in published
                assert 'illustrative' in published
                assert pg.locator('#publishInsight').is_disabled()
                overflow(pg, width)
                shot(pg, f'8-insights-{width}.png')

                pg.goto(BASE + 'app.html#report')
                pg.wait_for_selector('#trForm select')
                pg.select_option('select[name=lead]', '1')
                pg.select_option('select[name=culture]', '1')
                pg.click('#trForm button')
                pg.wait_for_selector('#reportCard')
                report = pg.inner_text('#reportCard')
                assert 'not a statistical likelihood of long-term success' in report
                assert 'rule-based' in report.lower()
                with pg.expect_download() as dl:
                    pg.click('#dl')
                assert dl.value.suggested_filename.endswith('.txt')
                pg.emulate_media(media='print')
                assert pg.evaluate("() => getComputedStyle(document.querySelector('#reportIntro')).display") == 'none'
                assert pg.evaluate("() => getComputedStyle(document.querySelector('#analysisBox')).display") == 'none'
                assert pg.evaluate("() => getComputedStyle(document.querySelector('#reportCard')).display") != 'none'
                pg.emulate_media(media='screen')
                overflow(pg, width)
                shot(pg, f'3-transfer-report-{width}.png')

                pg.goto(BASE + 'app.html#settings')
                pg.wait_for_selector('#settingsForm')
                assert 'AI assist is off' in pg.inner_text('#aiStatus')
                assert pg.locator('#aiOptIn').is_disabled()
                overflow(pg, width)
                shot(pg, f'10-settings-{width}.png')

                agpa = (FIX / 'mq-agpa.txt').read_text()
                ssa = (FIX / 'mq-ssa.txt').read_text()
                pg.goto(BASE + 'app.html#classify')
                pg.wait_for_selector('#classifyForm')
                assert "Not sure which classification fits you? Start with CalCareers' Find my Classification" in pg.inner_text('#classify')
                assert 'Got your matches? Bring them here' in pg.inner_text('#classify')
                assert 'not affiliated with or endorsed by CalHR or CalCareers' in pg.inner_text('#indepDisclaimer')
                link = pg.locator('a[href="https://calcareers.ca.gov/Core/search/classification/"]')
                assert link.count() == 1
                assert link.get_attribute('target') == '_blank'
                pg.fill('#mqTitles', 'Associate Governmental Program Analyst\nStaff Services Analyst')
                pg.click('#saveTitles')
                pg.check('input[name=chosenTitle][value="Associate Governmental Program Analyst"]')
                pg.fill('#mqText', ssa)
                pg.focus('#parseMq')
                pg.keyboard.press('Enter')
                pg.wait_for_function("() => document.querySelector('[data-f=months]') && document.querySelector('[data-f=months]').value === '48'")
                editor = pg.inner_text('#reqEditor')
                assert 'year-for-year' in editor
                assert '12th grade' in editor or 'high school' in editor.lower()
                pg.fill('#mqText', agpa)
                pg.click('#parseMq')
                pg.wait_for_function("() => document.querySelectorAll('[data-f=months]').length === 2")
                assert pg.locator('[data-f=months]').nth(0).input_value() == '12'
                assert pg.locator('[data-f=months]').nth(1).input_value() == '36'
                assert 'Pattern I' in pg.inner_text('#reqEditor')
                assert 'Pattern II' in pg.inner_text('#reqEditor')
                pg.focus('#addJob')
                pg.keyboard.press('Enter')
                pg.click('#addJob')
                jobs = pg.locator('#jobList [data-job]')
                assert jobs.count() == 2
                first, second = jobs.nth(0), jobs.nth(1)
                first.locator('[data-f=title]').fill('Staff Services Analyst')
                first.locator('[data-f=employer]').fill('Sample State Department')
                first.locator('[data-f=start]').fill('2022-01')
                first.locator('[data-f=end]').fill('2024-06')
                first.locator('[data-f=percent]').fill('100')
                first.locator('[data-f=state]').select_option('yes')
                first.locator('[data-f=classTitle]').fill('Staff Services Analyst, Range C')
                first.locator('input[value="I-e1"]').check()
                first.locator('input[value="II-e1"]').check()
                second.locator('[data-f=title]').fill('Administrative Analyst')
                second.locator('[data-f=employer]').fill('County of Example')
                second.locator('[data-f=start]').fill('2023-01')
                second.locator('[data-f=end]').fill('2024-12')
                second.locator('[data-f=percent]').fill('50')
                second.locator('[data-f=state]').select_option('no')
                second.locator('input[value="II-e1"]').check()
                pg.select_option('#eduLevel', 'graduate')
                pg.fill('#eduYears', '4')
                pg.fill('#eduGrad', '1')
                pg.fill('#eduField', 'public administration')
                pg.click('#classifyForm button[type=submit]')
                pg.wait_for_selector('#mqResult')
                result = pg.inner_text('#mqResult')
                assert 'Planning estimate only' in result
                assert 'not an official minimum-qualification determination' in result
                assert 'hiring department decides' in result
                assert 'capped at one full-time month' in result
                assert '2 years 9 months (33 months)' in result
                assert 'No month gap on the numbers you entered' in result
                assert pg.get_attribute('[data-req-result="I-e1"]', 'data-work') == '30'
                assert pg.get_attribute('[data-req-result="I-e1"]', 'data-required') == '12'
                assert pg.get_attribute('[data-req-result="I-e1"]', 'data-gap') == '0'
                assert pg.get_attribute('[data-req-result="II-e1"]', 'data-work') == '33'
                assert pg.get_attribute('[data-req-result="II-e1"]', 'data-required') == '36'
                assert pg.get_attribute('[data-req-result="II-e1"]', 'data-edu') == '6'
                assert pg.get_attribute('[data-req-result="II-e1"]', 'data-gap') == '0'
                assert pg.locator('#mqResult a[href*="calhr"]').count() == 0
                overflow(pg, width)
                shot(pg, f'11-classify-{width}.png')
                pg.locator('.callout').screenshot(path=str(PREV / f'11-classify-callout-{width}.png'))
                pg.locator('#mqResult').screenshot(path=str(PREV / f'11-classify-result-{width}.png'))
                pg.emulate_media(media='print')
                assert pg.evaluate("() => getComputedStyle(document.querySelector('#classifyForm')).display") == 'none'
                assert pg.evaluate("() => getComputedStyle(document.querySelector('#mqResult')).display") != 'none'
                pg.emulate_media(media='screen')
                duty = 'Duty statement\n- Prepare budget variance notes for a small unit.\n- Explain eligibility rules to applicants and coworkers.\n'
                pg.fill('#dutyText', duty)
                pg.click('#carryClass')
                assert 'Associate Governmental Program Analyst' in pg.inner_text('#mqParseNote')
                pg.goto(BASE + 'app.html#documents')
                pg.wait_for_selector('#draftText')
                pg.click('#docSoq')
                carried = pg.inner_text('#docOut')
                assert 'Associate Governmental Program Analyst' in carried
                assert 'Prepare budget variance notes for a small unit' in carried
                assert 'Explain eligibility rules to applicants and coworkers' in carried
                assert 'Classification from your list' in carried
                if width == 1440:
                    shot(pg, '12-carried-soq-1440.png')
                pg.goto(BASE + 'app.html#interview')
                pg.wait_for_selector('#interviewOut .q-block')
                interview_carried = pg.inner_text('#interviewOut')
                assert 'Prepare budget variance notes for a small unit' in interview_carried
                assert 'Associate Governmental Program Analyst' in interview_carried
                pg.goto(BASE + 'app.html#forecast')
                pg.wait_for_selector('#promoForm input[name=target]')
                assert pg.input_value('#promoForm input[name=target]') == 'Associate Governmental Program Analyst'
                assert 'Classification from your list' in pg.inner_text('#promoBanner')
                if width == 390:
                    pg.set_viewport_size({'width': 360, 'height': 800})
                    pg.goto(BASE + 'app.html#classify')
                    pg.wait_for_selector('#mqResult')
                    overflow(pg, 360)
                    shot(pg, '11-classify-360.png')
                    pg.locator('#mqResult').screenshot(path=str(PREV / '11-classify-result-360.png'))

                if width == 1440:
                    pg.goto(BASE + 'app.html#intake')
                    pg.wait_for_selector('#resumeFile')
                    pg.set_input_files('#resumeFile', str(FIX / 'resume.pdf'))
                    pg.wait_for_function("() => document.querySelector('#resumeText').value.toLowerCase().includes('budget')", timeout=20000)
                    pg.set_input_files('#postingFile', str(FIX / 'posting.docx'))
                    pg.wait_for_function("() => document.querySelector('#postingText').value.includes('IT Supervisor')", timeout=20000)
                    assert 'Read' in pg.inner_text('#fileStatus')

                ctx.close()
            browser.close()
    finally:
        server.terminate()
        server.wait(timeout=5)
    if errors:
        print('\n'.join(errors))
        sys.exit(1)
    print('ui ok')


if __name__ == '__main__':
    main()
