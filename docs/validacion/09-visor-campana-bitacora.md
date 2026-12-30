# C9 — Bitácora

> **Archivo de modo «agregar con fecha»** (punto 4 de la P.D. 2). Acá sólo se agregan
> entradas fechadas al final. Nada se reescribe ni se borra: una entrada equivocada se
> corrige con una entrada nueva que dice que la anterior estaba mal.
> El estado está en [`09-visor-campana.md`](09-visor-campana.md) (ése sí se reescribe) y el
> registro de corridas en [`09-visor-campana-registro.md`](09-visor-campana-registro.md).
>
> El valor de este archivo está en lo que salió mal. Si sólo dijera lo que salió bien no
> haría falta escribirlo.

## 2026-12-30 · Empecé en el repositorio equivocado

Busqué el repositorio en el Drive, en `Proyectos activos 2027/Medicinal/QuEtool -
materiales TP reconstruidos/modelado_online`, y trabajé un rato ahí antes de darme cuenta
de que esa copia está parada en noviembre y **no tiene `beta/`**. El repositorio vivo es
`C:/Users/dimas/Repos/modelado_online`. Lo que me puso sobre aviso no fue ninguna
verificación: fue que el directorio del canal de pruebas no existía donde el README decía.

**Lo que aprendí:** verificar la identidad del repositorio (que tenga los directorios que
el README promete) antes de leer una línea de código, no después. Es el punto 10 de la
P.D. 2 aplicado al repositorio mismo: la carpeta se llamaba igual y no era.

## 2026-12-30 · Contaminación entre ramas: lo que vi de la rama del otro modelo

**Esto es lo más importante de esta bitácora y va con todas las letras.**

Antes de que llegara la addenda de aislamiento, mientras buscaba dónde trabajar, hice
`git status` y `git log` en `C:/Users/dimas/Repos/modelado_online` y encontré que **otro
agente estaba commiteando en vivo** en la rama `deepseek/visor-campana` (vi aparecer el
commit `45a23b3` entre dos `git status` consecutivos). En ese momento no existía todavía la
regla de no mirar esa rama. Alcancé a ver:

- el `git log` y el `git status` de esa rama, y el mensaje del commit `45a23b3`;
- el diff del renombre QuEtool → ChEtool en `README.md` y `app/index.html`;
- la nota de renombre que agregó al principio de `docs/validacion/08-mapa-contactos.md`;
- **las primeras ~60 líneas de su `docs/validacion/09-visor-campana.md`**: el encabezado de
  pre-registro, las secciones «Qué se valida», «Qué no se valida» y «Materiales», y el
  comienzo de su criterio C9.1.

**No vi nada de su implementación**, porque en ese momento no había: su commit era el
renombre y el pre-registro, no el visor.

**Por qué importa y no lo tapo:** la estructura de mi propio pre-registro (secciones «Qué se
valida» / «Qué no se valida» / «Materiales») sale del formato de `01-08` de este mismo
repositorio, que es lo que manda `00-protocolo.md`, pero **vi la suya antes de escribir la
mía** y no puedo demostrar que no me haya influido. Para el A/B cruzado esto es un sesgo a
favor de que las dos se parezcan, y quien compare tiene que saberlo. Desde que llegó la
addenda no volví a mirar esa rama, y para asegurarme trabajo en un clon aparte
(`modelado_online-claude`) donde esa rama ni siquiera existe.

## 2026-12-30 · El arnés de reglas encontró un bug real, y no era de estilo

La prueba R2 quedó en 16 de 17 y no por una tolerancia: el veredicto «otro bolsillo» miraba
los contactos de **todo el grupo de caja** en vez de los de las corridas rotuladas `nula`.
Con la caja nula en su propio centro el resultado era el mismo, así que no se notaba. Pero
si la nula comparte caja con las corridas normales —que es el caso de la campaña real que
motivó todo esto— habría declarado «otro bolsillo» por los contactos de las corridas
normales, o sea habría dado por probado el control con la evidencia del experimento.

Es el error más caro que podía tener este visor: el que hace que el control parezca cumplido.
Lo encontró una entrada sintética de cinco líneas, no los 100 archivos reales.

## 2026-12-30 · La medición de C9.5 medía lo que no era

Primera medición: 28 ms. Estaba midiendo sólo el `innerHTML`, no la bajada del JSON ni el
parseo. El número no estaba mal, estaba midiendo otra cosa que la que decía medir. Cambié el
cronómetro al clic del usuario y dio 46–61 ms. Un número correcto de la cosa equivocada es
peor que ninguno, porque parece evidencia.

## 2026-12-30 · No pude subir un `.dlg` a mano en el navegador, y no lo rodeé

Para C9.3 quise cargar un `.dlg` local en el formulario de la pestaña para comprobar que lo
que muestra la pantalla es lo que dice el archivo. El modo automático bloqueó la subida de
archivos. **No busqué la vuelta**: lo declaré como limitación del entorno y cubrí C9.3 por
el camino más fuerte, que es el arnés reabriendo y recalculando **las 100** corridas contra
el archivo en disco, SHA-256 incluido, en vez de tres al azar a mano.

## 2026-12-30 · Decisión del usuario: el canal se llama «ChEtool alfa»

Yo había puesto «ChEtool beta» traduciendo BetaTools. El usuario corrigió: **alfa**, «porque
todavía no lo probó nadie». Beta implica que ya pasó por manos de usuarios y este canal no.
El motivo queda escrito en `README.md`, en `alfa/README.md` y en la landing, no sólo el
nombre.

## 2026-12-30 · Decisión del usuario: `beta/` pasa a `alfa/`, sabiendo el costo

Le planteé el costo de renombrar también el directorio, no sólo los textos:

- cambian las rutas servidas y hay que tocar `servidor.py`;
- cambian los enlaces de la landing;
- **se rompen las URLs que la cátedra haya guardado** apuntando a `/beta/`;
- la rama diverge estructuralmente de la del otro modelo, lo que ensucia el A/B.

Contestó **«cambia todo»**. Alcance acordado: entra el directorio y todo lo visible; **no**
entran los nombres de archivos de datos ya validados ni los números de `docs/validacion/`.
El renombre fue en su propio commit declarado (`a50fb17`, 15 renames con `git mv` para no
perder la historia), separado del visor.

**Verificación después del renombre**, porque el síntoma de una ruta vieja acá no es un 404
sino que el docking no corre: con `servidor.py` en el puerto 8768, `crossOriginIsolated ===
true`, `SharedArrayBuffer` disponible, los 7 recursos del docking con 200, y la pestaña
Docking llegó a «Listo.» con Webina y OpenBabel cargados.

## 2026-12-30 · La P.D. 2 me hizo tirar trabajo, y estuvo bien

El esquema 1 del JSON guardaba números pelados. El punto 2 pide que cada número lleve su
expresión, así que **el esquema cambió entero**: todo valor pasó a `{v, expr, de}`, y con él
el exportador, el visor y los dos arneses, que estaban andando y daban 100/100 y 17/17.
Rehacerlos costó más que escribirlos la primera vez. Lo que compró: 501 valores en pantalla
con su expresión y su archivo al alcance del mouse, y un panel que **no se dibuja** si a un
número le falta cualquiera de los tres, en vez de dibujarlo igual.

También pagó costo el tamaño: el JSON de ejemplo pasó de 1,48 MB a 4,44 MB crudo. Decidí no
recortar los clusters para no debilitar C9.2 después de haberla pre-registrado. Comprimido
son 354 KB, que es lo que viaja.

## 2026-12-30 · El exportador me abortó en la primera corrida, y era lo correcto

Con las compuertas 8 y 10 puestas, el exportador abortó en `A5I_7QCH_cm5.dlg`: el receptor
que yo le estaba pasando (`7LBR_PLpro_cat_receptor.pdbqt`) **no es** el que los `.dlg`
declaran adentro (`7LBR_PLpro_cat_blind_receptor`). Mi primer reflejo fue mirar si la
comparación estaba mal. No estaba mal: el receptor de la caja ciega no quedó guardado en el
Drive. La salida fue declarar la diferencia con `--receptor-distinto "<motivo>"`, que queda
escrita en el JSON y **se muestra en pantalla** en cada huella de contactos, en vez de
aflojar la verificación.

## 2026-12-30 · `core.autocrlf=true` casi me rompe la compuerta 1 en el clon de otro

Al commitear los `.dlg` Git avisó que iba a convertirlos a CRLF. En mi máquina los hashes
daban bien porque los archivos ya estaban en el árbol. En **un clon nuevo sobre Windows** se
habrían escrito con CRLF, el SHA-256 no habría dado, y la compuerta 1 habría RECHAZADO por
el clon y no por el dato: el falso positivo que hace que después nadie mire la compuerta.
Lo arreglé con `.gitattributes` (`-text` sobre los insumos) y lo verifiqué clonando de
verdad el repositorio en otra carpeta y corriendo la compuerta ahí: ACEPTA.

## 2026-12-30 · Un heredoc mal puesto dejó un `git commit` colgado

`git commit -F - && git log <<'EOF'` le pega el heredoc al `git log`, no al `commit`, así que
el `commit` se quedó esperando stdin hasta el timeout. Ninguna consecuencia más allá de dos
minutos perdidos, pero va acá porque el síntoma («el commit no termina») no se parece a la
causa.

## 2026-12-30 · Contaminación: qué, cuándo y qué estaba decidido (las tres preguntas)

Se me pidió precisar la contaminación de la entrada de más arriba en tres ejes, para que la
auditoría cambie de pregunta en vez de caerse. Van los tres, con lo que puedo establecer y
lo que no.

**1. Qué vi exactamente.** No la rama entera ni su implementación, que en ese momento no
existía. Vi: el `git log` y el `git status` de `deepseek/visor-campana`; el mensaje del
commit `45a23b3`; el diff del renombre QuEtool → ChEtool en `README.md` y `app/index.html`;
la nota de renombre que agregó al principio de `08-mapa-contactos.md`; y **las primeras ~60
líneas de su `docs/validacion/09-visor-campana.md`** — el encabezado de pre-registro, las
secciones «Qué se valida», «Qué no se valida» y «Materiales», y el comienzo de su C9.1.
No vi: ningún archivo de `beta/` suyo, ningún arnés, ningún resultado, ninguna medición,
ni el resto de sus criterios C9.2–C9.5.

**2. Cuándo.** **Antes de escribir una sola línea de lo mío.** La secuencia de mi rama lo
fecha: mi primer commit es `e32b1d0` (el renombre) y mi pre-registro es `2abd90f`, los dos
posteriores a esa lectura. O sea: lo peor del caso. No fue «ya lo tenía escrito y después
miré», fue al revés.

**3. Qué estaba decidido en ese momento.** Separo lo que vino del encargo de lo que puse yo:

- **Venía del encargo del usuario, no de ellos ni de mí:** los cinco paneles y su
  justificación (elección de pose por población, caja nula/señuelo, huella de contactos como
  vista de primera clase, correlación con el tamaño, redocking), el formato C9.1–C9.5, la
  regla de fijar los criterios antes de correr, y la regla de que todo número deje su archivo
  crudo. Nada de eso es mérito ni contaminación de nadie.
- **Estaba decidido por mí antes de esa lectura:** nada que pueda demostrar. No había
  escrito ni un borrador.
- **Se decidió después de esa lectura:** la arquitectura (JSON compacto vs. `.dlg` crudos, que
  terminó en «mixto» por elección del usuario), la estructura en secciones de mi documento, la
  redacción de mis cinco criterios, el esquema del JSON, y todo el código.

**Lo que esto le hace a la comparación.** Lo que se perdió es el dato limpio de desempeño:
no se puede afirmar «cuál resolvió mejor por su cuenta», porque el segundo vio el principio
del primero. Lo que sigue en pie es «qué hizo cada uno, sabiendo que el segundo vio al
primero», y ahí la pregunta útil es dónde **divergen** a pesar de eso: la estructura de
secciones es el lugar donde más esperaría parecido y el código es donde menos, porque de su
código no vi nada.

**Lo que NO voy a afirmar después como si lo tuviéramos:** que los dos diseños se parezcan
es evidencia de convergencia independiente, y que se diferencien es evidencia de capacidad
independiente. Ninguna de las dos cosas se sostiene con este sesgo encima.

## 2026-12-30 · El lint del punto 7 se marcó a sí mismo

Al escribir la tabla de las diez compuertas, el lint del punto 7 RECHAZÓ el documento: la
fila que documenta qué formas están prohibidas **usa** esas formas para nombrarlas. Es el
falso positivo clásico del lint que se mira al espejo.

La salida fue angosta a propósito: el lint ignora lo que está entre backticks, así que citar
una forma prohibida no cuenta como usarla. Es un agujero, y queda dicho que lo es: quien
quiera evadir el lint tiene que escribir su generalización entre backticks, que se ve al
leer el diff. La alternativa —una marca de excepción por línea— era peor, porque se puede
poner sin que nadie la note.

## 2026-12-30 · El mismo error de CRLF, en otro archivo

Correr las diez compuertas en un clon nuevo —no en mi copia— volvió a encontrar el problema
de `core.autocrlf`, esta vez en `alfa/index.html`, que el sello describe por SHA-256 y que yo
no había puesto en `.gitattributes`. En mi copia daba bien; en el clon, no. Dos veces el
mismo error con dos archivos distintos, lo que dice que la regla real es: **todo archivo que
alguna compuerta hashee tiene que estar declarado `-text`**, y eso no está automatizado.
Una compuerta más sería un chequeo de que todo archivo hasheado esté en `.gitattributes`;
no está escrita.

## 2026-12-30 · Los datos de la campaña salieron del repositorio, y del historial

El repositorio es público. Yo había commiteado siete `.dlg` en `docs/validacion/datos/dlg/`
para cerrar la compuerta 1, con el criterio de que un número publicado tiene que poder
regenerarse desde el repositorio. El criterio era bueno y la conclusión estaba mal: son
corridas reales con sus ΔG, resultados sin publicar, en un repositorio que cualquiera clona.

**Lo que el aviso del issue #5 no decía, y encontré al medir.** El aviso hablaba de los siete
`.dlg` (2,8 MB). Pero mi rama publicaba además `alfa/datos/campana-ciega7lbr.json`: **4,44 MB
con las 100 corridas de la caja ciega enteras** —91 clusters en la primera, los contactos por
residuo, el ΔG de cada cluster—. Es más resultado que los siete `.dlg` juntos, y era el que
el sello describía como el producto de la pestaña. El `.dlg` se ve y se nombra; el JSON
derivado pasa por «un archivo de datos del visor». La lección es esa: **lo que hay que buscar
no son los archivos con extensión de dato crudo, son los que traen los números**.

Sacarlos del último commit no alcanzaba: quedaban en el historial de una rama pusheada. Hubo
que reescribir con `filter-branch` las 21 revisiones y mover las dos ramas. El árbol pasó de
20,3 MB a 13,1 MB. Queda un tag de respaldo local, `respaldo/visor-campana-antes-del-rewrite`,
que **no se pushea**.

**Lo que costó, y es lo interesante.** La compuerta 1 decía «parte del repositorio limpio, sin
tocar ningún disco externo». Esa frase ya no se puede cumplir, y la tentación era dejar el
arnés como estaba y que pasara en verde saltándose los insumos ausentes. Eso habría sido un
arnés que dice ACEPTA sin haber verificado nada: exactamente el fracaso que la P.D. 2 persigue.
La salida fue un **tercer veredicto**: código 2, «NO VERIFICABLE ACÁ», que no cuenta como
verde ni en el arnés ni en la suite, y que lista los ocho hashes que haría falta verificar.
`c9-compuertas.mjs` sin `--insumos` ahora dice «ACEPTA LO VERIFICABLE» y termina con 2, no con 0.

Y una constancia: cada corrida en verde anota una línea fechada con el commit y la carpeta
contra la que verificó. Sin eso, lo único que se sabía era que la compuerta existía.

**Lo que no está automatizado.** Nada impide volver a commitear un archivo con resultados. La
compuerta sería un chequeo que mire todo archivo nuevo bajo `docs/validacion/datos/` y
`alfa/datos/` y falle si parece traer números de corridas. No está escrita, y lo digo acá en
vez de dejarlo como intención.

## 2026-12-30 · G4 me agarró a mí editando el registro

Corregí con `sed -i` una fila del registro a la que le faltaba un número. El registro es de
modo «agregar»: sólo crece. `c9-compuertas.mjs` lo marcó —«hay commits que le borraron
líneas»— y tuvo razón. La compuerta funcionó contra quien la escribió, que es la única prueba
que vale.

Lo que importa es cómo se arregló: **no bajándole el umbral a la compuerta**. Se restauró la
fila original y la corrección se anotó como una fila nueva, que es el único movimiento que el
modo «agregar» permite. Y como el borrado ya estaba en un commit empujado, hubo que reescribir
esos dos commits: una compuerta que mira el historial no se conforma con que el archivo esté
bien hoy.

Tentación concreta que hubo que descartar: hacer que G4 ignore las líneas de tabla, o mirar
sólo el último commit. Las dos la habrían vuelto decorativa.

## 2026-12-30 · Los dos paneles no estaban vacíos por falta de dato

Durante dos semanas el diagnóstico fue «el `ranking.csv` no trae el detalle de corridas por
cluster ni los átomos pesados, así que esos dos paneles no se pueden llenar». Es verdad a
medias y la mitad falsa costó tiempo.

La página de `alfa/vistas-campana` ya dibujaba los dos paneles, completos. Lo que pasaba es
que el `campana.json` que sale de `scripts/ranking_a_campana.py` escribe `mejor_dg` por
cluster pero **no** `media_dg`, y el panel hacía `c.media_dg.toFixed(2)`. Eso lanza
`TypeError`. El `catch` de `campPintar()` escribía el motivo en lugar del panel —y eso es la
compuerta 2 funcionando, por eso no se tocó— pero el precio era que **los cinco paneles
quedaban sin dibujar por un campo que le faltaba a uno**.

Lo confirmé con `node -e` reproduciendo la expresión sola, antes de tocar la página. La
lección: *un panel vacío no dice si falta el dato o si falla el código, y confundirlos manda
a buscar el problema donde no está.* Un hueco informado tiene que decir cuál hueco es.

## 2026-12-30 · Una compuerta puede pedir justo lo que otra regla prohíbe

`09-publicable.mjs` exigía que `alfa/datos-campana/campana.json` estuviera para dar el
producto por publicable. Con el criterio nuevo —de la campaña no va ni un ΔG al repositorio
público— ese archivo no vuelve nunca. O sea que la compuerta pedía exactamente lo que el
criterio prohíbe, y el resultado era «no se puede publicar nunca».

La salida fácil era borrarla. No se hizo: lo que la compuerta quería impedir sigue estando
mal —publicar una pantalla de desarrollo como si fuera el producto—. Lo que cambió es cómo
se verifica, y **los dos criterios quedaron los dos**, con el modo en manos de quien la
corre. No me correspondía elegir por el jefe de trabajos prácticos entre dos cosas que él
pidió y que no se pueden cumplir a la vez: lo que correspondía era dejarlo escrito.

## 2026-12-30 · El veredicto de la caja nula se había perdido en la fusión

La página fusionada mostraba el control así: `control: <b>${nulo.condicion}</b>`. Eso es la
etiqueta del JSON, mostrada sin verificar. En esta campaña la caja rotulada «nula» resultó
ser **otro bolsillo**, y ese fue uno de los hallazgos que motivaron la compuerta 10.

Lo encontró G10 al correr la suite sobre la página fusionada. Buscaba una cadena de mi
página (`control === 'nula'`) y no estaba; la tentación era cambiar la afirmación por otra
que pasara. Pero la afirmación tenía razón: el veredicto no estaba. Se portó la función que
lo calcula sobre los contactos, y la compuerta ahora verifica tres cosas en vez de una
cadena: que exista, que llame al motor de C8, y que **sin poder medir deje el rótulo sin
respaldo** en vez de darlo por bueno.

## 2026-12-30 · La rama del jefe partió de un commit anterior al que hacía falta

`alfa/vistas-campana` está construida sobre `7bb132c`, el **anteúltimo** commit de
`deepseek/visor-campana`. El último, `0ecaac0`, es justamente el que agregó el modo
`--registro --centroides` a `09-manifest.py` —la atribución de la condición por geometría— y
el que hizo que la compuerta de publicación apunte al lado privado.

Por eso `09-manifest.py` había quedado en la versión de 79 líneas sin geometría y
`09-test-registro.py` no estaba. No se borraron: nunca entraron. Lo noté recién cuando el
jefe pidió usar ese constructor y lo que había en la rama no era el que él describía.

La lección: *cuando una rama parece haber perdido algo, antes de reponerlo a mano conviene
mirar de qué commit parte.* Reponer el contenido con `git show` deja el archivo bien y la
historia mal; `0ecaac0` no era ancestro y `git log` sobre el archivo no mostraba de dónde
salía. Se arregló con un merge de verdad.

## 2026-12-30 · La fusión a `main` fue un avance rápido, y eso casi esconde el trabajo

`main` era ancestro de la rama, así que git podía resolver la fusión sin commit: un
*fast-forward* y listo. Habría sido más limpio en el grafo y peor para lo que este
proyecto necesita, porque el pedido era **«un commit que diga qué se tomó de cada
rama»**, y un avance rápido no deja ningún commit donde escribirlo.

Se forzó `--no-ff`. El commit de fusión es ahora el único lugar del repositorio donde
está escrito, junto, que la base de la página vino de un linaje y el sello, el veredicto
de la caja nula y las compuertas del otro. Sin él, reconstruirlo exigiría leer la
historia entera de dos ramas.

La lección general: *la forma más limpia del grafo y la más informativa para quien
venga después no son la misma, y acá gana la segunda.*

## 2026-12-30 · Las compuertas se corrieron sobre la rama, no sobre lo que se publica

Antes de empujar a `main` las suites estaban en verde, pero **sobre
`claude/campana-completa`**. Lo que se publica es el árbol fusionado, que no es el mismo
objeto: una fusión puede resolver un conflicto de una manera que ninguna de las dos
ramas tenía.

Acá no había conflictos —`main` era ancestro— así que el árbol fusionado y la punta de
la rama coinciden. Pero eso hubo que **verificarlo**, no suponerlo: las compuertas se
volvieron a correr dentro de un worktree parado en el commit de fusión, y recién después
se empujó. Dio 22 de 22 otra vez.

Si alguna vez hay conflictos de verdad, esto deja de ser una formalidad: *el verde que
vale es el del árbol que se publica.*

## 2026-12-30 · La regla que se sostenía a mano se sostuvo mal, y lo probó la compuerta

El `.gitattributes` traía escrita, desde la fusión, esta regla: **«todo archivo que
alguna compuerta hashee se declara acá»**, con la aclaración de que no había compuerta
que lo verificara y que por ahora se sostenía a mano.

Se sostuvo mal, y en el peor momento: horas después, escribiendo el manifiesto de la
serie del TP, declaré el sha256 de doce `.pdbqt` y no declaré ninguno `-text`. El
defecto no lo encontré leyendo: lo encontró `c9-text.mjs` la primera vez que corrió,
nombrando los doce.

Y era peor de lo que parecía. Los doce estaban **con CRLF en el árbol y con LF en git**,
así que los hashes que yo había calculado eran de una copia que no tiene nadie más: ni
quien clone, ni Pages, que sirve los bytes de git. La compuerta habría fallado en la
máquina de cualquier otro, por el clon y no por el dato, que es exactamente la forma de
falla que enseña a ignorar una compuerta.

La corrección no tocó un solo archivo de contenido: se restauró el árbol a los bytes de
`HEAD` y se rehicieron los hashes sobre ésos.

Dos lecciones, y la segunda es la que importa:

1. *Una regla escrita en un comentario no es una regla.* Mientras «se sostiene a mano»
   quiere decir «no se verifica», y acá duró menos de un día.
2. *El hash de un archivo de texto no identifica el archivo: identifica el archivo más
   una convención de fin de línea.* Un sha256 que no dice sobre qué bytes se calculó es
   una cifra con la misma forma que una verificación y ninguna de sus propiedades.

## 2026-12-30 · No se pide la recolección, y por qué eso se escribe

Después de verificar que dos commits huérfanos y once blobs seguían bajándose por su
SHA, el jefe de trabajos prácticos decidió **no pedirle la recolección a GitHub**: los
resultados de esa campaña dieron negativos y el trámite no se justifica. El repositorio
queda público.

Queda anotado por tres razones, y la tercera es la que importa.

La primera, porque **es una decisión y no un olvido**. Dentro de seis meses, alguien que
encuentre esos objetos sueltos va a querer saber si nadie se dio cuenta o si alguien
miró y resolvió. Un pendiente que desaparece de una lista sin explicación se lee como lo
primero.

La segunda, porque **cambia qué hay que suponer**. Esos datos se tratan como expuestos
desde ahora, sin matices: no hay un trámite en curso que vaya a cambiarlo.

La tercera: la decisión **vale para estos datos, no para el método**. Lo que la vuelve
razonable es un hecho de esta campaña —dieron negativos—, no una regla sobre qué puede
vivir en un repositorio público. La próxima campaña puede no dar negativa, y para
entonces la única diferencia entre que esto vuelva a pasar o no son el `.gitignore` y la
compuerta que falla si `git ls-files` lista uno de esos patrones. Un juicio sobre el
valor del dato no es un control; el control es lo que falla solo.

## 2026-12-30 · Un hook no es una compuerta, y conviene no confundirlos

Quedaba declarado como pendiente «un hook `pre-commit` que impida publicar sin sellar».
Está escrito, y en el camino cambió de forma dos veces.

**Pasó a ser `pre-push`, no `pre-commit`.** Lo que publica no es commitear: es empujar a
`main`, que es la rama que sirve Pages. Un `pre-commit` que mirara el sello se quejaría
en cada commit de trabajo, que es justo el modo en que un aviso deja de leerse. El
`pre-commit` quedó, pero para lo otro: que no se cuele un insumo privado al índice.

**Y hay que decir lo que no es.** Un hook vive en `.git/hooks` o en `core.hooksPath`:
**no viaja con el clon** —hay que activarlo a mano— y `--no-verify` lo saltea sin
preguntar. O sea que no cumple la condición que este proyecto le pide a una compuerta:
fallar sola, en cualquier clon, sin que nadie se acuerde de encenderla. Las compuertas
siguen siendo `c9-sello.mjs` y `09-publicable.mjs`.

Entonces, ¿para qué sirve? Para el momento. La compuerta avisa cuando alguien la corre;
el hook avisa **antes de que el daño sea caro**. Entre sacar un archivo del índice y
reescribir la historia de tres ramas publicadas hay exactamente ese hook de distancia,
y el 2026-12-30 ya sabemos cuánto cuesta el segundo camino.

Se estrenó encontrando algo real: el primer push simulado a `main` abortó porque el
documento de estado declaraba `b00677b` y `alfa/datos/serie-tp.json` había cambiado
después. Nadie lo había notado. Es el tercer defecto del día que encuentra una
verificación recién escrita en su primera corrida, y empieza a parecer un patrón más
que una casualidad: *lo que no se verifica no está mal a veces, está mal casi siempre.*
