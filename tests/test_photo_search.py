import unittest
from unittest.mock import Mock, patch

from fastapi.testclient import TestClient

from main import app
from services.photo_service import find_medicines, read_product_names, search_keywords

URL = "/api/v1/medicines/recognize"
TYLENOL = {"item_seq": "1", "item_name": "타이레놀정500밀리그람(아세트아미노펜)", "entp_name": None, "item_image": None}
TYLENOL_160 = {"item_seq": "2", "item_name": "어린이타이레놀정160밀리그램", "entp_name": None, "item_image": None}


class TestKeywords(unittest.TestCase):

    def test_detailed_to_short(self):
        self.assertEqual(search_keywords("타이레놀정 500mg"), ["타이레놀정500mg", "타이레놀정", "타이레놀"])

    def test_wildcards_removed(self):
        self.assertEqual(search_keywords("%_"), [])
        self.assertEqual(search_keywords("게보린%"), ["게보린"])


class TestFind(unittest.TestCase):

    @patch("services.photo_service.search_medicines")
    def test_same_dose_first(self, mock_search):
        mock_search.side_effect = lambda keyword, page, size: {
            "items": [TYLENOL_160, TYLENOL] if keyword == "타이레놀정" else []
        }
        items = find_medicines(["타이레놀정 500mg"])
        self.assertEqual([i["item_seq"] for i in items], ["1", "2"])

    @patch("services.photo_service.search_medicines", return_value={"items": []})
    def test_nothing_found(self, _):
        self.assertEqual(find_medicines(["없는약정"]), [])


class TestRead(unittest.TestCase):

    def read(self, text):
        client = Mock()
        client.models.generate_content.return_value = Mock(text=text)
        with patch("services.photo_service.get_gemini_client", return_value=client):
            return read_product_names(b"x", "image/jpeg")

    def test_names(self):
        self.assertEqual(self.read('["게보린정", " 게보린정 ", ""]'), ["게보린정"])

    def test_client_stays_open_during_request(self):
        # 실제 Gemini 클라이언트는 변수에 담아 두지 않으면 요청 전에 정리되면서 연결이 닫힌다
        class Models:
            closed = False

            def generate_content(self, **_):
                if self.closed:
                    raise RuntimeError("the client has been closed")
                return Mock(text='["게보린정"]')

        class Client:
            def __init__(self):
                self.models = Models()

            def __del__(self):
                self.models.closed = True

        with patch("services.photo_service.get_gemini_client", side_effect=lambda: Client()):
            self.assertEqual(read_product_names(b"x", "image/jpeg"), ["게보린정"])

    def test_broken_answer(self):
        self.assertEqual(self.read("읽을 수 없습니다"), [])
        self.assertEqual(self.read(None), [])


class TestAPI(unittest.TestCase):

    def setUp(self):
        self.client = TestClient(app)

    def post(self, data=b"fake-jpeg", content_type="image/jpeg"):
        return self.client.post(URL, files={"file": ("photo.jpg", data, content_type)})

    @patch("routers.medicine.recognize_medicine")
    def test_ok(self, mock_recognize):
        mock_recognize.return_value = {"recognized_names": ["타이레놀정"], "items": [TYLENOL]}
        res = self.post()
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["items"][0]["item_seq"], "1")
        mock_recognize.assert_called_once_with(b"fake-jpeg", "image/jpeg")

    @patch("routers.medicine.recognize_medicine")
    def test_bad_input(self, mock_recognize):
        self.assertEqual(self.client.post(URL).status_code, 422)
        self.assertEqual(self.post(data=b"").status_code, 400)
        self.assertEqual(self.post(content_type="text/html").status_code, 415)
        with patch("routers.medicine.MAX_PHOTO_BYTES", 4):
            self.assertEqual(self.post().status_code, 413)
        mock_recognize.assert_not_called()

    @patch("routers.medicine.recognize_medicine", side_effect=RuntimeError)
    def test_ai_failure(self, _):
        self.assertEqual(self.post().status_code, 502)


if __name__ == "__main__":
    unittest.main()
