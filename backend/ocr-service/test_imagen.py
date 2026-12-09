"""Preparación de la foto antes del OCR: tamaño, orientación y registro."""
import io
import logging
import unittest

from PIL import Image

import app


def jpeg(ancho: int, alto: int, orientacion: int | None = None) -> bytes:
    img = Image.new("RGB", (ancho, alto), "white")
    buf = io.BytesIO()
    if orientacion is None:
        img.save(buf, format="JPEG")
    else:
        exif = Image.Exif()
        exif[0x0112] = orientacion  # Orientation
        img.save(buf, format="JPEG", exif=exif)
    return buf.getvalue()


class TestDecodeImage(unittest.TestCase):
    def test_una_foto_grande_del_movil_se_reduce_al_lado_maximo(self) -> None:
        arr = app.decode_image(jpeg(4032, 3024))
        alto, ancho = arr.shape[:2]
        self.assertEqual(max(alto, ancho), app.MAX_SIDE_PX)
        self.assertAlmostEqual(ancho / alto, 4032 / 3024, places=2)

    def test_una_foto_pequena_no_se_agranda(self) -> None:
        arr = app.decode_image(jpeg(800, 600))
        self.assertEqual(arr.shape[:2], (600, 800))

    def test_respeta_la_orientacion_guardada_por_el_movil(self) -> None:
        # Orientación 6: la cámara la guardó tumbada; hay que girarla 90°.
        arr = app.decode_image(jpeg(1200, 900, orientacion=6))
        self.assertEqual(arr.shape[:2], (1200, 900))

    def test_devuelve_rgb(self) -> None:
        self.assertEqual(app.decode_image(jpeg(100, 50)).shape[2], 3)


class TestRegistro(unittest.TestCase):
    def test_no_se_registran_las_peticiones_de_httpx_con_enlaces_firmados(self) -> None:
        self.assertGreaterEqual(logging.getLogger("httpx").getEffectiveLevel(), logging.WARNING)


if __name__ == "__main__":
    unittest.main()
