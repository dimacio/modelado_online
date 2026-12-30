# ============================================================================
#  ChEtool alfa - dejarlo andando en el navegador, con docking
# ----------------------------------------------------------------------------
#  Abri PowerShell, pegá:  .\probar-chetool-alfa.ps1
#
#  Que hace:
#    1. trae (o actualiza) la rama alfa/vistas-campana del repo
#    2. levanta el servidor local con las cabeceras COOP/COEP
#    3. abre el navegador
#
#  Las cabeceras son lo que habilita SharedArrayBuffer. Sin ellas Vina no
#  arranca y el boton de docking queda en "no disponible": es lo mismo que
#  pasa dentro del visor de artefactos de Claude, que no las manda.
#
#  Para cortar: Ctrl+C en esta ventana.
#  Si PowerShell se niega a correr el script:
#    Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
# ============================================================================

$ErrorActionPreference = 'Stop'

$REPO    = 'https://github.com/dimacio/modelado_online'
$RAMA    = 'alfa/vistas-campana'
$DESTINO = Join-Path $HOME 'ChEtool-alfa'
$APP     = Join-Path $DESTINO 'alfa'

function Paso($t) { Write-Host "`n  $t" -ForegroundColor Cyan }
function Bien($t) { Write-Host "  $t" -ForegroundColor Green }
function Mal ($t) { Write-Host "`n  $t`n" -ForegroundColor Red }

Write-Host ""
Write-Host "  ChEtool alfa" -ForegroundColor White
Write-Host "  ------------"

# --- 1. herramientas -------------------------------------------------------
Paso 'Buscando git y python...'

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Mal 'No encontre git. Instalalo desde https://git-scm.com/download/win y volve a correr esto.'
    exit 1
}

$PY = $null
foreach ($c in 'python', 'py') {
    if (Get-Command $c -ErrorAction SilentlyContinue) { $PY = $c; break }
}
if (-not $PY) {
    Mal 'No encontre python. Instalalo desde https://www.python.org/downloads/ (marca "Add to PATH") y volve a correr esto.'
    exit 1
}
Bien "git y $PY, ok."

# --- 2. el codigo ----------------------------------------------------------
# El repo es privado: la primera vez git puede abrir una ventana pidiendo la
# cuenta de GitHub. Es normal, es el credential manager de Windows.

if (Test-Path (Join-Path $DESTINO '.git')) {
    Paso "Actualizando lo que ya esta en $DESTINO ..."
    git -C $DESTINO fetch --depth 1 origin $RAMA
    if ($LASTEXITCODE -ne 0) { Mal 'No pude traer la rama. Fijate la conexion o las credenciales de GitHub.'; exit 1 }

    # si hay cosas tocadas a mano, no las piso: las guardo de costado
    $sucio = git -C $DESTINO status --porcelain
    if ($sucio) {
        $marca = 'antes-de-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
        git -C $DESTINO stash push -u -m $marca | Out-Null
        Write-Host "  Habia cambios tuyos sin guardar: los dejé en un stash ($marca)." -ForegroundColor Yellow
    }
    git -C $DESTINO checkout -B $RAMA FETCH_HEAD --quiet
} else {
    Paso "Trayendo el codigo a $DESTINO ..."
    git clone --depth 1 --branch $RAMA $REPO $DESTINO
    if ($LASTEXITCODE -ne 0) { Mal 'No pude clonar. Fijate la conexion o las credenciales de GitHub.'; exit 1 }
}

if (-not (Test-Path (Join-Path $APP 'index.html'))) {
    Mal "Algo salio mal: no encuentro $APP\index.html"
    exit 1
}
Bien 'Codigo listo.'

# --- 3. un puerto libre ----------------------------------------------------
function PuertoLibre($desde) {
    for ($p = $desde; $p -lt ($desde + 20); $p++) {
        $l = $null
        try {
            $l = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $p)
            $l.Start(); $l.Stop()
            return $p
        } catch { if ($l) { try { $l.Stop() } catch {} } }
    }
    return $null
}

$PUERTO = PuertoLibre 8000
if (-not $PUERTO) { Mal 'No encontre un puerto libre entre 8000 y 8019.'; exit 1 }
if ($PUERTO -ne 8000) { Write-Host "  El 8000 estaba ocupado; uso el $PUERTO." -ForegroundColor Yellow }

# --- 4. a andar ------------------------------------------------------------
$URL = "http://localhost:$PUERTO/"
Paso "Levantando el servidor en $URL"
Write-Host "  El docking va a funcionar: este servidor manda COOP y COEP." -ForegroundColor Gray
Write-Host "  Para cortar, Ctrl+C aca." -ForegroundColor Gray
Write-Host ""

# el navegador primero, como hace servir.bat: reintenta solo hasta que el
# servidor levante, y asi no dependemos de un job en segundo plano
Start-Process $URL

Set-Location $APP
& $PY servidor.py $PUERTO
