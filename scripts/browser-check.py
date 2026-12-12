"""Run with Playwright and Chromium installed. Use fresh data and an ephemeral token."""
import shutil, subprocess, tempfile, signal
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
entry = Path(__file__).resolve().parents[1] / 'examples/start-studio.mjs'
with tempfile.TemporaryDirectory() as root, sync_playwright() as pw:
    process = subprocess.Popen(['node',entry,'--research','--offline','--documents','--schedules'],cwd=root,stdout=subprocess.PIPE,text=True)
    try:
        url = process.stdout.readline().strip().split(' ')[-1]
        token = process.stdout.readline().strip().split(' ')[-1]
        assert token and url.startswith('http://127.0.0.1:')
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        page = browser.new_page(viewport={'width':390,'height':844})
        page.set_default_timeout(4000)
        page.goto(url)
        page.click('#refresh')
        expect(page.locator('#status')).to_contain_text('401')
        page.fill('#token',token)
        page.click('#refresh')
        expect(page.locator('#library')).to_be_visible()
        page.fill('#source','guide')
        page.fill('#content','quartz <b>literal</b>')
        page.click('#save')
        expect(page.locator('#hits')).to_contain_text('Added')
        page.fill('#query','quartz')
        page.click('#search')
        expect(page.locator('#hits')).to_contain_text('<b>literal</b>')
        page.on('dialog',lambda dialog:dialog.accept())
        page.get_by_text('Delete document').click()
        expect(page.locator('#hits')).to_have_text('No matches')
        page.fill('#objective','test')
        page.click('#submit')
        expect(page.locator('#tasks')).to_contain_text('completed')
        page.get_by_text('View',exact=True).click()
        expect(page.locator('#result')).to_contain_text('Offline Studio demonstration')
        page.fill('#due','2099-01-01T10:00')
        page.click('#plan')
        expect(page.locator('#planned')).to_contain_text('scheduled')
        page.get_by_text('Cancel schedule',exact=True).click()
        expect(page.locator('#planned')).to_contain_text('cancelled')
        for width in [390,1280]:
            page.set_viewport_size({'width':width,'height':844})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        print('PASS',browser.version,'401, login, ingest, search, literal rendering, delete, submit, view, schedule, cancel, widths 390/1280')
        browser.close()
    finally:
        if process.poll() is None: process.send_signal(signal.SIGINT)
        process.wait(timeout=10)
