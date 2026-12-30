import unittest
from narration_provider import perform, validate_analysis, validate_rewrite, ANALYZE
TRANSCRIPT="metamine aceta minophen works. Portal vein carries blood. A closing point."
SLIDES=[{"kind":"intro","end":"metamine aceta minophen works.","attention":"none"},
        {"kind":"main","end":"Portal vein carries blood.","attention":"yellow"},
        {"kind":"outro","end":"A closing point.","attention":"none"}]
CORR=[{"scene":1,"original":"metamine","suggested":"metformin"},
      {"scene":1,"original":"aceta minophen","suggested":"acetaminophen"}]
class ProviderTests(unittest.TestCase):
    def test_single_plain_text_call(self):
        calls=[]
        def provider(*args):
            calls.append(args)
            return {"slides":SLIDES,"corrections":CORR}
        r=perform({"mode":"analyze","transcript":TRANSCRIPT,"tokens":[{"id":"must-not-send","text":"other"}]},"fake","fake",provider)
        self.assertEqual(len(calls),1)
        self.assertEqual(calls[0][3],{"transcript":TRANSCRIPT,"language":"","vocabulary":""})
        self.assertEqual(len(r["corrections"]),2)
        self.assertEqual(calls[0][2],ANALYZE)
    def test_custom_prompt(self):
        def provider(key, model, prompt, payload):
            self.assertEqual(prompt,"Custom analysis JSON prompt")
            return {"slides":SLIDES,"corrections":CORR}
        perform({"mode":"analyze","transcript":TRANSCRIPT},"fake","fake",provider,analysis_prompt="Custom analysis JSON prompt")
    def test_old_payload(self):
        with self.assertRaises(ValueError): perform({"mode":"analyze","tokens":[]},"fake","fake")
    def test_bad_order(self):
        with self.assertRaises(ValueError):validate_analysis({"slides":SLIDES[::-1],"corrections":[]})
    def test_wrong_scene(self):
        with self.assertRaises(ValueError):validate_analysis({"slides":SLIDES,"corrections":[dict(CORR[0],scene=5)]})
    def test_count(self):
        cards=[{"kind":"main","text":"original"}]
        slides={"slides":[{"kind":"main","text":"first"},{"kind":"main","text":"second"}]}
        with self.assertRaises(ValueError):validate_rewrite(slides,cards,False)
        self.assertEqual(len(validate_rewrite(slides,cards,True)["slides"]),2)
if __name__=="__main__":unittest.main()
