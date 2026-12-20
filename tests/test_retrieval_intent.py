import unittest

from services.retrieval_service import detect_question_intent, get_field_priority


class TestQuestionIntent(unittest.TestCase):

    def check(self, intent, *questions):
        for question in questions:
            with self.subTest(question=question):
                self.assertEqual(detect_question_intent(question), intent)

    def test_person_questions(self):
        self.check(
            "PERSON",
            "이 알약 노약자가 복용해도 돼?",
            "할머니가 드셔도 되나요?",
            "어린이가 먹어도 돼요?",
            "아이한테 먹여도 돼?",
            "신장이 안 좋은데 먹어도 돼?",
        )
        self.assertIn("atpnQesitm", get_field_priority("PERSON"))

    def test_other_intents_are_kept(self):
        self.check("EFFICACY", "어린이타이레놀산 효과가 뭐야?")
        self.check("USAGE", "어린이는 몇 알 먹어요?")
        self.check("WARNING", "술 마셔도 돼요?", "임산부가 먹어도 돼요?")
        self.check("GENERAL", "이거 어때", "아이부프로펜이랑 달라?")


if __name__ == "__main__":
    unittest.main()
