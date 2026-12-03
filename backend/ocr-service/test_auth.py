"""Clave compartida entre el backend y el servicio OCR.

Ejecutar desde backend/ocr-service con el Python de su .venv:

    python -m unittest test_auth
"""

import os
import unittest
from unittest import mock

from fastapi.testclient import TestClient

from app import app

TOKEN = "k" * 32
# Cuerpo inválido a propósito: si la clave se acepta, la respuesta es 422
# (validación) y no se llega a descargar nada.
BAD_BODY = {"imageUrl": "no-es-una-url"}


class OcrAuthTest(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app)

    def test_sin_clave_rechaza_la_peticion(self) -> None:
        with mock.patch.dict(os.environ, {"OCR_SERVICE_TOKEN": TOKEN}):
            res = self.client.post("/ocr", json=BAD_BODY)
        self.assertEqual(res.status_code, 401)

    def test_clave_incorrecta_rechaza_la_peticion(self) -> None:
        with mock.patch.dict(os.environ, {"OCR_SERVICE_TOKEN": TOKEN}):
            res = self.client.post(
                "/ocr", json=BAD_BODY, headers={"Authorization": "Bearer " + "x" * 32}
            )
        self.assertEqual(res.status_code, 401)

    def test_clave_correcta_pasa(self) -> None:
        with mock.patch.dict(os.environ, {"OCR_SERVICE_TOKEN": TOKEN}):
            res = self.client.post(
                "/ocr", json=BAD_BODY, headers={"Authorization": f"Bearer {TOKEN}"}
            )
        self.assertEqual(res.status_code, 422)

    def test_health_no_pide_clave(self) -> None:
        with mock.patch.dict(os.environ, {"OCR_SERVICE_TOKEN": TOKEN}):
            res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)

    def test_sin_clave_configurada_queda_abierto_en_local(self) -> None:
        env = {k: v for k, v in os.environ.items() if k != "OCR_SERVICE_TOKEN"}
        with mock.patch.dict(os.environ, env, clear=True):
            res = self.client.post("/ocr", json=BAD_BODY)
        self.assertEqual(res.status_code, 422)


if __name__ == "__main__":
    unittest.main()
