"""Escribe una página por video. Correr: python3 armar.py"""
import html,os
BASE='https://websites.timewins.ai/cafe-luna/'
SIN='Video de muestra con música. Café Luna es un negocio inventado.'
VOZ='Video de muestra con voz y música. Café Luna es un negocio inventado.'
V=[('ano-nuevo','Feliz año nuevo','#1b2452'),('rosca','La rosca ya está aquí','#17402f'),('libro','Trae tu libro','#1b2452'),('rosca-angelica','La rosca ya está aquí','#17402f',VOZ),('rosca-valentina','La rosca ya está aquí','#17402f',VOZ)]
P='''<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{t} · Café Luna</title><meta name="description" content="{d}"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="{c}">
<meta property="og:type" content="video.other"><meta property="og:site_name" content="Café Luna"><meta property="og:locale" content="es_MX"><meta property="og:title" content="{t}"><meta property="og:description" content="{d}"><meta property="og:url" content="{b}{n}">
<meta property="og:image" content="{b}{n}-vista.jpg"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="{t}">
<meta property="og:video" content="{b}{n}.mp4"><meta property="og:video:type" content="video/mp4"><meta property="og:video:width" content="1080"><meta property="og:video:height" content="1920"><meta name="twitter:card" content="summary_large_image">
<style>*{{box-sizing:border-box}}html,body{{margin:0;height:100%;background:{c}}}body{{display:grid;place-items:center;overflow:hidden}}
main{{position:relative;height:100vh;height:100dvh;max-width:100vw;aspect-ratio:9/16}}video{{width:100%;height:100%;object-fit:contain;display:block;background:{c}}}
@media(max-aspect-ratio:9/16){{main{{width:100vw;height:auto}}}}
button{{position:absolute;inset:0;width:100%;border:0;background:none;cursor:pointer;display:grid;place-items:center;padding:0}}button[hidden]{{display:none}}
span{{width:104px;height:104px;border-radius:50%;background:#f6c453;display:grid;place-items:center;box-shadow:0 8px 30px #0007}}svg{{width:42px;height:46px;margin-left:9px;fill:#1b2452}}button:focus-visible span{{outline:4px solid #fff;outline-offset:4px}}</style></head>
<body><main><video id="v" src="{b}{n}.mp4" poster="{b}{n}.jpg" playsinline preload="metadata" aria-label="{t}, video de Café Luna"></video><button id="p" type="button" aria-label="Reproducir con sonido"><span><svg viewBox="0 0 20 22" aria-hidden="true"><path d="M2 2.600v16.800c0 1 1 1.500 1.800 1l14-8.400c.8-.5.8-1.500 0-2l-14-8.400C3 1.100 2 1.600 2 2.600z"/></svg></span></button></main>
<script>const v=document.getElementById('v'),p=document.getElementById('p');p.onclick=()=>{{v.controls=true;v.play()}};v.onplay=()=>{{p.hidden=true}};v.onended=()=>{{v.controls=false;v.currentTime=0;p.hidden=false}};</script></body></html>
'''
for n,t,c,*d in V:
    for x in('.mp4','.jpg','-vista.jpg'):assert os.path.getsize(f'cafe-luna/{n}{x}')>1000,n+x
    assert os.path.getsize(f'cafe-luna/{n}-vista.jpg')<300_000,'WhatsApp ignora vistas previas pesadas'
    open(f'cafe-luna/{n}.html','w').write(P.format(n=n,t=html.escape(t),c=c,b=BASE,d=d[0] if d else SIN))
