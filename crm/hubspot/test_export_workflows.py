"""Offline tests for export_workflows.py. No HubSpot calls.

    python -m unittest discover -s crm/hubspot -p "test_*.py"
"""

import json
import tempfile
import unittest
from pathlib import Path

import export_workflows as x


class Export(unittest.TestCase):
    def test_slug(self):
        self.assertEqual(x.slug("Small fleet nurture"), "small-fleet-nurture")
        self.assertEqual(x.slug("Lifecycle stage from Salesforce"), "lifecycle-stage-from-salesforce")
        self.assertEqual(x.slug("Nurture exit date"), "nurture-exit-date")

    def test_volatile_fields_dropped_at_every_level(self):
        flow = {"id": "1", "revisionId": "9", "actions": [{"updatedAt": 5, "type": "DELAY"}]}
        self.assertEqual(x.clean(flow), {"id": "1", "actions": [{"type": "DELAY"}]})

    def test_same_flow_same_text_whatever_key_order(self):
        a = {"name": "A", "id": "1", "revisionId": "1"}
        b = {"revisionId": "2", "id": "1", "name": "A"}
        self.assertEqual(x.as_text(a), x.as_text(b))
        self.assertEqual(json.loads(x.as_text(a)), {"id": "1", "name": "A"})

    def test_data_sources_order_does_not_matter(self):
        a = {"dataSources": [{"name": "fetched_2", "objectTypeId": "0-3"}, {"name": "fetched_1", "objectTypeId": "0-2"}]}
        b = {"dataSources": [{"name": "fetched_1", "objectTypeId": "0-2"}, {"name": "fetched_2", "objectTypeId": "0-3"}]}
        self.assertEqual(x.as_text(a), x.as_text(b))

    def test_pick_matches_names_and_reports_missing(self):
        flows = [{"id": "10", "name": "small fleet nurture "}, {"id": "11", "name": "Other"}]
        found, missing = x.pick(flows, x.WANTED)
        self.assertEqual(found, {"Small fleet nurture": "10"})
        self.assertEqual(missing, ["Lifecycle stage from Salesforce", "Nurture exit date", "Small fleet check-ins"])


    def test_written_files_use_lf_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "flow.json"
            x.write(path, x.as_text({"name": "A", "actions": [{"type": "DELAY"}]}))
            self.assertNotIn(b"\r\n", path.read_bytes())


if __name__ == "__main__":
    unittest.main()
