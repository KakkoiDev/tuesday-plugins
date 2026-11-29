"""Pinned real Tuesday editor integration. Run installer first; requires Chromium."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import json, os
root=Path(__file__).resolve().parents[1]
site=root/'dist'/'upstream'
if not (site/'translate'/'en_tuesday_plugins.html').is_file():
    raise SystemExit('Missing installed upstream editor. Run tools/install.py first.')
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(site)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p, TemporaryDirectory() as td:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox'])
        page=browser.new_page(accept_downloads=True)
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
        page.goto(f'http://127.0.0.1:{server.server_port}/translate/en_tuesday_plugins.html')
        page.wait_for_function('Boolean(window.tuesdayPlugins)')
        panel=page.locator('#tp-safety');panel.locator('summary').click()
        original=page.evaluate('structuredClone(story_script)')
        path=Path(td);bad=path/'bad';bad.mkdir();(bad/'bad.json').write_text('{')
        page.locator('#json_file').set_input_files(bad)
        page.wait_for_timeout(400)
        assert page.evaluate('story_script')==original,'malformed native open changed active model'
        good=path/'good';good.mkdir();story=json.loads(json.dumps(original));story['parameters']['title']={'en':'E2E Novel'}
        (good/'novel.json').write_text(json.dumps(story));(good/'art.png').write_bytes(b'fixture bytes')
        page.locator('#json_file').set_input_files(good)
        page.wait_for_function("story_script.parameters.title.en==='E2E Novel'")
        page.evaluate("story_script.parameters.title.en='E2E Edited';state_save()")
        panel.get_by_role('button',name='Checkpoint now').click()
        page.wait_for_function("document.querySelector('#tp-safety [role=status]').textContent.startsWith('Checkpoint saved')")
        page.evaluate("window.showSaveFilePicker=async()=>{throw Object.assign(new Error('cancel'),{name:'AbortError'})};not_save=true")
        page.evaluate('save_file()');assert page.evaluate('not_save') is True
        with page.expect_download() as dl:panel.get_by_role('button',name='Download project').click()
        archive=path/'export.zip';dl.value.save_as(archive)
        page.reload();page.wait_for_function('Boolean(window.tuesdayPlugins)');panel=page.locator('#tp-safety');panel.locator('summary').click()
        panel.get_by_role('button',name='Recovery snapshots').click()
        section=panel.locator('div').filter(has=page.get_by_text('novel.json',exact=True)).last
        section.locator('button').first.click()
        page.wait_for_function("story_script.parameters.title.en==='E2E Edited'")
        panel.locator('input[type=file]').set_input_files(archive)
        page.wait_for_function("document.querySelector('#tp-safety [role=status]').textContent.startsWith('Checkpoint saved')")
        assert page.evaluate('story_script.parameters.title.en')=='E2E Edited'
        assert page.evaluate("tuesdayPlugins.host.capture().then(async cp=>await cp.assets.find(a=>a.path==='art.png').blob.text())")=='fixture bytes'
        assert not errors,errors
        print('PASS: actual Tuesday editor native open, malformed rejection, checkpoint/reload/restore, cancellation, real archive download/import')
        browser.close()
finally:
    server.shutdown();server.server_close()
