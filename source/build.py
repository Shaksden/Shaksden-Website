"""Builds SHAKSDEN.
  python3 build.py        the website          -> ../site  (or the folder above, when this is the "source" folder of the repo)
  python3 build.py file   one standalone file  -> ../SHAKSDEN.html
  python3 build.py lab    portrait renderer    -> ../lab.html
Needs Node: run "npm install" in this folder first."""
import base64, hashlib, os, re, shutil, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); UP = os.path.dirname(HERE); ASSETS = os.path.join(UP, 'assets')
IN_REPO = os.path.basename(HERE) == 'source'; URL = 'https://shaksden.com/'
TYPES = {'bin': 'application/octet-stream', 'webp': 'image/webp', 'mp4': 'video/mp4'}
FILES = ['sword.bin', 'vert.bin'] + [f'mask{i}.bin' for i in range(1, 7)] + ['sword_nl.webp', 'wordmark.webp', 'tee.webp', 'hoodie.webp', 'cap.webp', 'stickers.webp'] + [f'face{i}.webp' for i in range(1, 7)] + ['foot1.mp4', 'foot2.mp4', 'foot3.mp4']
LAZY = ('face', 'foot')
read = lambda *p, m='r': open(os.path.join(*p), m, **({} if 'b' in m else {'encoding': 'utf-8'})).read()
b64 = lambda *p: base64.b64encode(read(*p, m='rb')).decode()
tag = lambda data: hashlib.md5(data if isinstance(data, bytes) else data.encode()).hexdigest()[:8]

def bundle(entry):
    out = subprocess.run(['npx', 'esbuild', entry, '--bundle', '--minify', '--format=iife', '--target=es2020', '--legal-comments=none', '--log-level=warning'], check=True, cwd=HERE, capture_output=True).stdout
    return out.decode()

def font(pkg, family, weight):
    return f"@font-face{{font-family:'{family}';font-weight:{weight};font-display:block;src:url(data:font/woff2;base64,{b64(HERE, 'node_modules/@fontsource', pkg, 'files', f'{pkg}-latin-{weight}-normal.woff2')}) format('woff2')}}"

def embedded(f):
    n, e = f.rsplit('.', 1); return f'<script type="text/plain" id="asset-{n}" data-type="{TYPES[e]}">{b64(ASSETS, f)}</script>'

def linked(f):
    n, e = f.rsplit('.', 1); lazy = ' data-lazy="1"' if n.startswith(LAZY) else ''
    return f'<script type="text/plain" id="asset-{n}" data-type="{TYPES[e]}" data-src="assets/{f}?v={tag(read(ASSETS, f, m="rb"))}"{lazy}></script>'

def page(**parts):
    d = re.sub(r'(\d+\.\d)\d', r'\1', re.search(r' d="([^"]+)"', read(HERE, 'logo.svg')).group(1))
    parts |= {'MARK': f'<svg viewBox="0 0 421 560" aria-hidden="true"><path fill-rule="evenodd" d="{d}"/></svg>', 'CSS': read(HERE, 'src/style.css'),
              'FONTS': ''.join(font('kode-mono', 'Kode Mono', w) for w in (400, 500, 600)) + font('saira-stencil-one', 'Saira Stencil One', 400)}
    return re.sub(r'%%([A-Z]+)%%', lambda m: parts[m.group(1)], read(HERE, 'template.html'))

def standalone(content):
    html = page(HEAD=f'<link rel="icon" href="data:image/png;base64,{b64(HERE, "icon.png")}">', CONTENT=f'<script>\n{content}</script>', ASSETS='\n'.join(map(embedded, FILES)), JS='<script>' + bundle('src/main.js').replace('</script', '<\\/script') + '</script>')
    open(os.path.join(UP, 'SHAKSDEN.html'), 'w', encoding='utf-8').write(html); print('SHAKSDEN.html', round(len(html) / 1e6, 2), 'MB')

def website(content):
    out = UP if IN_REPO else os.path.join(UP, 'site'); os.makedirs(os.path.join(out, 'assets'), exist_ok=True); js = bundle('src/main.js')
    title = 'SHAKSDEN // Underground techno // London'; about = 'The real rave experience. Hard industrial underground techno. London.'
    head = f'''<link rel="icon" href="icon.png"><link rel="apple-touch-icon" href="icon.png"><link rel="canonical" href="{URL}">
<meta property="og:type" content="website"><meta property="og:url" content="{URL}"><meta property="og:title" content="{title}"><meta property="og:description" content="{about}"><meta property="og:image" content="{URL}share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">'''
    html = page(HEAD=head, CONTENT=f'<script src="content.js?v={tag(content)}"></script>', ASSETS='\n'.join(map(linked, FILES)), JS=f'<script src="app.js?v={tag(js)}"></script>')
    for name, text in {'index.html': html, 'app.js': js, 'content.js': content, 'CNAME': 'shaksden.com\n', '.nojekyll': ''}.items(): open(os.path.join(out, name), 'w', encoding='utf-8').write(text)
    for f in ('icon.png', 'share.jpg'): shutil.copy(os.path.join(HERE, f), out)
    if not IN_REPO:
        for f in FILES: shutil.copy(os.path.join(ASSETS, f), os.path.join(out, 'assets'))
    first = len(html) + len(js) + sum(os.path.getsize(os.path.join(ASSETS, f)) for f in FILES if not f.startswith(LAZY)); print(out, '| first load', round(first / 1e6, 2), 'MB before compression')

if __name__ == '__main__':
    content = read(UP if IN_REPO else HERE, 'content.js'); mode = sys.argv[1] if len(sys.argv) > 1 else 'site'
    if mode == 'lab': open(os.path.join(UP, 'lab.html'), 'w').write('<!doctype html><meta charset=utf8><style>body{margin:0;background:transparent;overflow:hidden}</style><body>' + ''.join(embedded(f) for f in FILES if not f.endswith('.mp4')) + '<script>' + bundle('src/lab.js') + '</script>')
    elif mode == 'file': standalone(content)
    else: website(content)
