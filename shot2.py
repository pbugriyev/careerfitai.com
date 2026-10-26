from playwright.sync_api import sync_playwright
import sys
B='http://localhost:8765/'
with sync_playwright() as p:
  b=p.chromium.launch(executable_path="/usr/bin/google-chrome");errs=[]
  for w in (1440,390):
    pg=b.new_page(viewport={'width':w,'height':900});pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(B+'index.html');pg.click('a[href="app.html#report"] >> nth=0');pg.wait_for_url('**app.html#report')
    pg.goto(B+'app.html#scorecard');pg.wait_for_selector('.sc')
    pg.fill('#deptName','Sample Department A (fictional)');pg.select_option('select[name=wlb]','5');pg.click('#rateForm button')
    assert '3 rating(s)' in pg.inner_text('#scoreTable')
    pg.screenshot(path=f'previews/1-scorecard-{w}.png',full_page=True)
    pg.goto(B+'app.html#reality');pg.wait_for_selector('#riRows .ri-row >> nth=1');pg.fill('#riRole','IT Supervisor II at Department X (example)')
    for n,v in [('r_workload','3'),('p_workload','9'),('r_telework','8'),('p_telework','8'),('r_growth','7')]:
      pg.fill(f'input[name={n}]',v)
    pg.click('#riForm button');pg.wait_for_selector('#riOut .ring')
    pg.screenshot(path=f'previews/2-reality-index-{w}.png',full_page=True)
    pg.goto(B+'app.html#report');pg.wait_for_selector('#trForm select')
    pg.select_option('select[name=lead]','1');pg.select_option('select[name=culture]','1')
    pg.click('#trForm button');pg.wait_for_selector('#reportCard')
    with pg.expect_download() as d: pg.click('#dl')
    print(w,pg.inner_text('#reportCard .ring'),d.value.suggested_filename)
    pg.screenshot(path=f'previews/3-transfer-report-{w}.png',full_page=True)
    pg.goto(B+'index.html');pg.screenshot(path=f'previews/0-landing-{w}.png',full_page=True)
  print('errors',errs);b.close()
