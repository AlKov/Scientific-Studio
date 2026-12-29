import unittest
from narration_provider import perform, validate_analysis, validate_rewrite
TOKENS=[{"id":str(i),"text":s} for i,s in enumerate(["metamine","aceta","minophen","cell"])]
SLIDES=[{"kind":"intro","first":"0","last":"0","attention":"none"},{"kind":"main","first":"1","last":"3","attention":"yellow"}]
CORR=[{"ids":["0"],"suggested":"metformin","kind":"replace"},{"ids":["1","2"],"suggested":"acetaminophen","kind":"merge"}]
class ProviderTests(unittest.TestCase):
    def test_valid(self):
        r=perform({"mode":"analyze","tokens":TOKENS},"fake","fake",lambda *args:{"slides":SLIDES,"corrections":CORR})
        self.assertEqual(len(r["corrections"]),2)
    def test_gap(self):
        with self.assertRaises(ValueError):validate_analysis({"slides":SLIDES[1:]},TOKENS)
    def test_wrong_id(self):
        with self.assertRaises(ValueError):validate_analysis({"slides":SLIDES,"corrections":[dict(CORR[0],ids=["invalid"])]},TOKENS)
    def test_overlap(self):
        with self.assertRaises(ValueError):validate_analysis({"slides":SLIDES,"corrections":[CORR[0],CORR[0]]},TOKENS)
    def test_count(self):
        cards=[{"kind":"main","text":"original"}]
        slides={"slides":[{"kind":"main","text":"first"},{"kind":"main","text":"second"}]}
        with self.assertRaises(ValueError):validate_rewrite(slides,cards,False)
        self.assertEqual(len(validate_rewrite(slides,cards,True)["slides"]),2)
if __name__=="__main__":unittest.main()
