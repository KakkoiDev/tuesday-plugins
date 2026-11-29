#!/usr/bin/env python3
"""Generate a separate patched editor, without modifying upstream or copying its source into this repo."""
from pathlib import Path
import argparse, shutil
p=argparse.ArgumentParser();p.add_argument('upstream',type=Path,help='Path to a local checkout of Tuesday JS 1');p.add_argument('--output',type=Path,default=Path('dist'));a=p.parse_args()
src=a.upstream/'translate'/'en_tuesday_visual.html'
if not src.is_file(): raise SystemExit(f'Not found: {src}')
html=src.read_text(encoding='utf-8')
for marker in ('let story_script','let project_files','function state_save()','function state_back(n)','tue_story_open','tue_story_new','function update_novel()'):
    if marker not in html: raise SystemExit(f'Unsupported editor, missing {marker}')
if '</body>' not in html: raise SystemExit('Missing closing body tag')
a.output.mkdir(parents=True,exist_ok=True)
# Keep assets at their normal paths for the translated editor.
shutil.copytree(a.upstream,a.output/'upstream',dirs_exist_ok=True,ignore=shutil.ignore_patterns('.git'))
shutil.copytree(Path(__file__).resolve().parents[1]/'src',a.output/'upstream'/'translate'/'tuesday-plugins',dirs_exist_ok=True)
patched=html.replace('</body>','<script type="module" src="./tuesday-plugins/boot.js"></script>\n</body>',1)
(a.output/'upstream'/'translate'/'en_tuesday_plugins.html').write_text(patched,encoding='utf-8')
print('Created',a.output/'upstream'/'translate'/'en_tuesday_plugins.html')
