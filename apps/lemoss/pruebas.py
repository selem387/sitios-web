#!/usr/bin/env python3
"""Revisa el sitio generado en ./dist antes de publicarlo. Uso: python3 build.py && python3 pruebas.py
El Dockerfile las corre en cada despliegue: si algo falla, no se publica."""
import html, json, pathlib, re, unittest

DIST = pathlib.Path(__file__).parent / "dist"
PAGINAS = sorted(DIST.rglob("*.html"))
TEXTOS = PAGINAS + [DIST / "llms.txt", DIST / "sitemap.xml"]
# Lemoss no cobra cuota mensual (29-dic-2026). Solo se permite nombrarla para decir que no existe.
NIEGAN = (r"No hay cuota mensual(?=: (?:si no hay|tampoco cobramos aparte))|Sin cuota mensual(?=\s*<)|No cobramos cuota por la operación(?=:)"
          r"|No se cobra cuota mensual(?=: la plataforma, los agentes y la medición no tienen cargo aparte\.)")
MALOS = [
    r"\bcuotas?\b", r"\biguala\b", r"mensualidad", r"suscripci[oó]n", r"\bpaquetes?\b", r"minCuota", r"priceSpecification", r"unitText",
    r"\bplan(es)? (operaci[oó]n|equilibrio|socio)\b", r"\bprimer mes\b",
    r"\d[\d,.]*\s*(MXN|pesos)?\s*(m[aá]s IVA\s*)?(al mes|por mes|/\s?mes|mensual(es)?)\b",
    r"\b(pago|tarifa|precio|renta) (fij[oa] )?mensual\b",
    r"\d+\s?%(</strong>)? (del ahorro|de cada pedido|de comisi[oó]n)",  # sin porcentajes hasta que Sebastián los defina
]


def ofrece_cuota(t):
    """Devuelve el fragmento que ofrece un cobro fijo, o None."""
    t = re.sub(r'(#|id=")paquetes', "", re.sub(NIEGAN, "", t))  # el ancla #paquetes se conserva para no romper ligas
    for malo in MALOS:
        m = re.search(malo, t, re.I)
        if m:
            return t[max(0, m.start() - 60):m.end() + 60]


def limpio(p):
    return re.sub(r"\s+", " ", html.unescape(p.read_text()))


class Sitio(unittest.TestCase):
    def test_estan_todas_las_paginas(self):
        self.assertEqual(len(PAGINAS), 13)

    def test_ninguna_pagina_ofrece_cuota(self):
        for p in TEXTOS:
            self.assertIsNone(ofrece_cuota(limpio(p)), p.relative_to(DIST))

    def test_no_hay_montos_ni_porcentajes_nuevos(self):
        # Todo monto o porcentaje visible fuera de la calculadora tiene que estar en esta lista.
        permitidos = {"$0", "$200,000", "$140,000", "$60,000"}
        for p in TEXTOS:
            if "autodiagnostico" in str(p):
                continue
            t = re.sub(r"<style.*?</style>|<script>.*?</script>|https?://[^\s\"')<]+", " ", limpio(p))
            vistos = set(re.findall(r"\$\s?\d[\d,.]*\d|\$\d|\b\d+\s?%|\b\d+ por ciento", t))
            self.assertLessEqual(vistos, permitidos, p.relative_to(DIST))

    def test_la_revision_si_detecta_una_cuota(self):
        for malo in ("Desde $8,000 al mes más participación", "Pago fijo mensual de $7,500 MXN", "Suscripción mensual", "Plan Socio: la mejor opción",
                     '"price": 6500, "unitText": "mes"', "No hay cuota mensual el primer mes; después pagas $5,000 al mes", "Paquete de resultados",
                     "Una cuota mínima de operación", "<strong>40%</strong> del ahorro comprobado", "$18,000 MXN más IVA por mes"):
            self.assertIsNotNone(ofrece_cuota(malo), malo)

    def test_dice_como_cobra(self):
        for ruta in ("index.html", "servicios/index.html", "llms.txt"):
            t = limpio(DIST / ruta)
            self.assertRegex(t, r"(?i)solo una parte del resultado comprobado", ruta)
            self.assertIn("Si no hay resultado, no hay participación", t, ruta)
        self.assertIn("Si no hay resultado comprobado, no hay participación", limpio(DIST / "terminos/index.html"))

    def test_ligas_y_anclas_internas(self):
        ids = {p: set(re.findall(r'\bid="([^"]+)"', p.read_text())) for p in PAGINAS}
        for p in PAGINAS:
            for ruta, ancla in re.findall(r'href="(/[^"#?]*)(?:\?[^"#]*)?(?:#([^"]*))?"', p.read_text()):
                destino = DIST / ruta.lstrip("/")
                destino = destino / "index.html" if ruta.endswith("/") else destino
                self.assertTrue(destino.exists(), f"{p.relative_to(DIST)} -> {ruta}")
                if ancla:
                    self.assertIn(ancla, ids[destino], f"{p.relative_to(DIST)} -> {ruta}#{ancla}")

    def test_datos_para_buscadores_validos(self):
        for p in PAGINAS:
            for bloque in re.findall(r'<script type="application/ld\+json">(.*?)</script>', p.read_text(), re.S):
                json.loads(bloque)

    def test_calculadora_no_usa_elementos_que_no_existen(self):
        t = (DIST / "autodiagnostico/index.html").read_text()
        ids = set(re.findall(r'\bid="([^"]+)"', t))
        for i in re.findall(r"getElementById\('([^']+)'\)", t):
            if not i.endswith("-"):
                self.assertIn(i, ids)


if __name__ == "__main__":
    unittest.main()
