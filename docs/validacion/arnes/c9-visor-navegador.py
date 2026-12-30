# C9 — Prueba funcional de la pestaña Campaña en un Firefox de verdad.
# Requiere geckodriver escuchando en 4455 y la app servida por servidor.py en 8766,
# con beta/datos-campana/campana-dev.json y su receptor en su lugar (están en el repo).
# Maneja la app como un usuario: abre la pestaña Campaña y lee el estado por el
# gancho window.__campana() (mismo patrón que C7).
import json, urllib.request, time
B='http://127.0.0.1:4455'
def req(m,p,d=None):
    r=urllib.request.Request(B+p,method=m,data=json.dumps(d).encode() if d is not None else None,
        headers={'Content-Type':'application/json'})
    try:
        with urllib.request.urlopen(r,timeout=180) as f: return json.load(f)
    except urllib.error.HTTPError as e:
        raise SystemExit('HTTP '+str(e.code)+' en '+p+': '+e.read().decode()[:400])
s=req('POST','/session',{"capabilities":{"alwaysMatch":{"browserName":"firefox",
    "moz:firefoxOptions":{"args":["-headless"]}}}})
S=f"/session/{s['value']['sessionId']}"
def el(css):
    return req('POST',S+'/element',{"using":"css selector","value":css})['value']['element-6066-11e4-a52e-4f735466cecf']
def click(css): req('POST',S+f'/element/{el(css)}/click',{})
def js(code,args=None): return req('POST',S+'/execute/sync',{"script":code,"args":args or []})['value']
def txt(css): return req('GET',S+f'/element/{el(css)}/text')['value']
res=[]
def ok(n,c,d=''): res.append((n,bool(c),str(d))); print(('OK    ' if c else 'FALLA ')+n+((' — '+str(d)) if d else ''))
try:
    req('POST',S+'/url',{"url":"http://127.0.0.1:8766/index.html"}); time.sleep(7)
    click('#portadaEmpezar')
    click('#pestanas button[data-p="campana"]'); time.sleep(2)
    ok('gancho de pruebas', js("return typeof window.__campana")=='function')
    e=js("return window.__campana()")
    # P.D. 5: el horizonte se muestra SIEMPRE
    ok('horizonte visible con N de M', 'de 4 archivos leídos' in e['horizonte'], e['horizonte'])
    ok('4 ligandos del JSON dev', e['nLigandos']==4, e['nLigandos'])
    # C9.4: con control presente, el panel de energía se muestra
    ok('control presente -> energía visible', e['energiaVisible'] and e['controlVisible'])
    ok('sin aviso C9.4 en el primer ligando', not e['sinControlAviso'])
    # matriz de contactos: el receptor dev existe, así que debe pintar residuos
    ok('mapa de contactos pintado', ('residuo' in e['mapa'].lower()) or ('no toca' in e['mapa']), e['mapa'][:80])
    # C9.4 inverso: quitar el control del JSON y verificar que la energía no se muestra sola
    js("""const d=window.camp.datos; d.ligandos=d.ligandos.filter(l=>l.condicion!=='nula');""")
    js("window.camp.actual=0; window.campPintar()")
    e2=js("return window.__campana()")
    ok('sin control -> energía oculta (C9.4)', (not e2['energiaVisible']) and e2['sinControlAviso'],
       'energiaVisible='+str(e2['energiaVisible']))
except Exception as ex:
    ok('excepción general', False, repr(ex))
print('RESUMEN: %d/%d OK' % (sum(1 for _,c,_ in res if c), len(res)))
