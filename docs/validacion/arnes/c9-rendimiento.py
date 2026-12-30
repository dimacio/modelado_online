# C9.5 — Medición de rendimiento de la pestaña Campaña en Firefox real.
# Requiere geckodriver en 4455 y la app en 8766, con el campaña.json SELLADO en
# alfa/datos-campana/ (el real de la campaña, no el dev). Mide: tiempo hasta que
# window.__campana() reporta ligandos, y memoria del proceso del navegador vía
# /proc del sistema (Linux, donde corre el harness de C7).
import json, subprocess, time, urllib.request
B = 'http://127.0.0.1:4455'
def req(m, p, d=None):
    r = urllib.request.Request(B + p, method=m, data=json.dumps(d).encode() if d is not None else None,
                               headers={'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(r, timeout=600) as f:
            return json.load(f)
    except urllib.error.HTTPError as e:
        raise SystemExit('HTTP ' + str(e.code) + ' en ' + p + ': ' + e.read().decode()[:300])
s = req('POST', '/session', {"capabilities": {"alwaysMatch": {"browserName": "firefox",
    "moz:firefoxOptions": {"args": ["-headless"]}}}})
S = f"/session/{s['value']['sessionId']}"
def el(css):
    return req('POST', S + '/element', {"using": "css selector", "value": css})['value']['element-6066-11e4-a52e-4f735466cecf']
def click(css): req('POST', S + f'/element/{el(css)}/click', {})
def js(code): return req('POST', S + '/execute/sync', {"script": code, "args": []})['value']
t0 = time.time()
req('POST', S + '/url', {"url": "http://127.0.0.1:8766/index.html"})
time.sleep(7)
click('#portadaEmpezar')
click('#pestanas button[data-p="campana"]')
# esperar a que cargue (sondeo del gancho, máx 10 min)
cargado = False
for _ in range(600):
    time.sleep(1)
    e = js("return window.__campana ? window.__campana().nLigandos : 0")
    if e and e > 0:
        cargado = True
        break
if not cargado:
    raise SystemExit('la campaña no cargó en 10 minutos')
t1 = time.time()
mem = subprocess.run(['bash', '-c',
    "ps -eo rss,cmd | grep -i 'firefox' | awk '{s+=$1} END {print s}'"],
    capture_output=True, text=True).stdout.strip()
print(json.dumps({'tiempo_carga_s': round(t1 - t0, 1),
                  'n_ligandos': e,
                  'rss_firefox_kb': int(mem or 0),
                  'horizonte': js("return window.__campana().horizonte")}))
req('DELETE', S)
