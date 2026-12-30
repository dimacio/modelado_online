# Esquema de `campaña.json` (resultado derivado, C9)

Este archivo documenta la estructura que el exportador produce y que el visor
consume. El test `arnes/09-schema.py` la verifica; si este documento y el test
no coinciden, el test es el que manda y este archivo se corrige.

```
{
  "meta": {
    "fecha": "ISO-8601",                      // del exportador
    "n_leidos": int, "m_esperados": int,     // horizonte, SIEMPRE visible (P.D. 5)
    "commit_exportador": str | null,         // null = sin sellar; solo scripts/sellar.sh lo escribe (P.D. 3)
    "visor_commit": str | null,              // idem
    "umbrales": {"poblacion_min": 0.10, "cluster_rmsd": 1.0},   // copia exacta de umbrales-c9.json (P.D. 9)
    "receptores": {"nombre_normalizado": "archivo pdbqt"}
  },
  "archivos": [
    {"ruta": str, "estado": "leido"|"no_leido", "motivo": str|null,
     "n_corridas_declarado": int|null, "n_poses": int|null, "sha256": str}
  ],
  "ligandos": [
    {
      "nombre": str,                // atribución POR CONTENIDO + hash del manifest, no por nombre de archivo (P.D. 10)
      "archivo": str,
      "receptor": str, "receptor_archivo": str|null, "condicion": str|null,
      "caja": {"centro": [x,y,z], "tam": [sx,sy,sz], "espaciado": float},
      "n_corridas_declarado": int, "n_poses": int, "n_pesados": int|null,
      "clusters": [ {"rank": int, "n": int, "runs": [int], "mejor_dg": float, "media_dg": float} ],
      "elegido": {"rank": int|null, "n": int|null, "mejor_dg": float|null,
                  "sin_poblacion": bool, "distinto_del_rank1": bool},
      "pose_elegida": str|null,     // PDBQT del mejor miembro del cluster elegido
      "rmsd_elegida": float|null,   // Reference RMSD de la RMSD TABLE, sin recalcular
      "valores": [ {"nombre": str, "numero": float, "expresion": str,   // P.D. 2: TODO número
                    "origen": {"archivo": str, "corrida": int|null, "cluster": int|null}} ]
    }
  ]
}
```

Reglas que el test hace cumplir:

1. Todo `numero` tiene `expresion` y `origen` no vacíos; el `origen.archivo` es
   la ruta del `.dlg` del que salió (P.D. 2, C9.3).
2. `commit_exportador` y `visor_commit` son cadenas no vacías: un JSON con
   esos campos null **no está sellado** y el test falla con ese mensaje
   (P.D. 3). El exportador siempre los escribe null; sólo `scripts/sellar.sh`
   los rellena.
3. `meta.umbrales` es idéntico a `datos/umbrales-c9.json` (P.D. 9).
4. `n_leidos + nº de "no_leido" = m_esperados`, y ningún archivo
   `"no_leido"` aporta valores derivados (P.D. 6).
5. Ningún `numero` puede ser `NaN` ni `Infinity` (P.D. 6).
