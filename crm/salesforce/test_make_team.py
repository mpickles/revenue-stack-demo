import unittest

from make_team import rep_username, values


class MakeTeamTest(unittest.TestCase):
    def test_username_carries_end_of_org_id(self):
        self.assertEqual(rep_username("00Daj00000ABCdeF"), "dana.reyes.abcdef@roadwren.example")

    def test_values_quotes_each_value(self):
        self.assertEqual(values({"Name": "Roadwren Integration Access", "Type": "Regular"}),
                         "Name='Roadwren Integration Access' Type='Regular'")


if __name__ == "__main__":
    unittest.main()
