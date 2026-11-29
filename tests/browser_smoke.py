"""Run with python + playwright + Chromium. No upstream checkout required; storage integration only."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox'])
        page=browser.new_page();page.goto(f'http://127.0.0.1:{server.server_port}/tests/browser.html')
        page.wait_for_function('typeof window.run === "function"');print(page.evaluate('window.run()'));browser.close()
finally:
    server.shutdown();server.server_close()
