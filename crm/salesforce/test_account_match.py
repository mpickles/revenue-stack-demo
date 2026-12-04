"""Offline checks on Lead Flow 4, lead to account matching. No Salesforce calls.

    python -m unittest discover -s crm/salesforce -p "test_*.py"

The rules being checked are in README.md, "Lead to account matching".
"""
import pathlib
import re
import unittest
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent / "force-app" / "main" / "default"
NS = {"m": "http://soap.sforce.com/2006/04/metadata"}
FLOW4 = ROOT / "flows" / "Lead_After_Save_Account_Match.flow-meta.xml"
FLOW1 = ROOT / "flows" / "Lead_Before_Save_Stage_and_Routing.flow-meta.xml"
PICKLIST = ROOT / "objects" / "Lead" / "fields" / "Account_Match__c.field-meta.xml"


def root(path):
    return ET.parse(path).getroot()


def named(r):
    return {el.findtext("m:name", namespaces=NS): el for el in r if el.find("m:name", NS) is not None}


def targets(el):
    """Every element this one can go to next, fault paths included."""
    return [t.text for t in el.iter(f"{{{NS['m']}}}targetReference")]


def formula(r, name):
    for el in r.findall("m:formulas", NS):
        if el.findtext("m:name", namespaces=NS) == name:
            return el.findtext("m:expression", namespaces=NS)
    raise KeyError(name)


class Flow4(unittest.TestCase):
    def setUp(self):
        self.r = root(FLOW4)
        self.els = named(self.r)

    def test_runs_after_save_and_after_flow_2(self):
        # Flow 2 has no trigger order. Flows numbered 1001 to 2000 run after the unnumbered ones,
        # so the account owner is set after Flow 2 has put the lead in its queue.
        start = self.r.find("m:start", NS)
        self.assertEqual(start.findtext("m:triggerType", namespaces=NS), "RecordAfterSave")
        self.assertEqual(start.findtext("m:object", namespaces=NS), "Lead")
        self.assertGreater(int(self.r.findtext("m:triggerOrder", namespaces=NS)), 1000)

    def test_every_lookup_and_update_logs_its_fault(self):
        for name, el in self.els.items():
            if el.tag.endswith(("recordLookups", "recordUpdates")):
                fault = el.find("m:faultConnector/m:targetReference", NS)
                self.assertIsNotNone(fault, f"{name} has no fault path")
                self.assertEqual(fault.text, "Log_match_error", name)
        log = self.els["Log_match_error"]
        written = {a.findtext("m:field", namespaces=NS) for a in log.findall("m:inputAssignments", NS)}
        self.assertEqual(written, {"Flow__c", "Step__c", "Message__c", "Lead__c"})

    def test_never_touches_the_stage(self):
        for el in self.r.iter(f"{{{NS['m']}}}field"):
            self.assertNotIn(el.text, ("Lifecycle_Stage__c", "Stage_Reason__c", "Fleet_Size__c"))

    def test_only_a_customer_or_open_deal_owned_by_a_queue_changes_owner(self):
        writers = [n for n, el in self.els.items() if el.tag.endswith("recordUpdates")
                   and "OwnerId" in [a.findtext("m:field", namespaces=NS) for a in el.findall("m:inputAssignments", NS)]]
        self.assertEqual(writers, ["Update_lead_and_owner"])
        into = [n for n, el in self.els.items() if "Update_lead_and_owner" in targets(el)]
        self.assertEqual(into, ["Give_to_account_owner"])
        gate = self.els["Give_to_account_owner"].find("m:rules", NS)
        self.assertEqual(gate.findtext("m:conditions/m:leftValueReference", namespaces=NS), "OwnedByQueue")
        self.assertEqual(formula(self.r, "OwnedByQueue"), 'BEGINS({!$Record.OwnerId}, "00G")')
        into_gate = sorted(n for n, el in self.els.items() if "Give_to_account_owner" in targets(el))
        self.assertEqual(into_gate, ["Set_customer", "Set_open_deal"])

    def test_every_match_kind_is_a_picklist_value_and_every_value_is_used(self):
        values = {v.findtext("m:fullName", namespaces=NS) for v in root(PICKLIST).iter(f"{{{NS['m']}}}value")}
        set_by_flow = set()
        for a in self.r.findall("m:assignments", NS):
            for item in a.findall("m:assignmentItems", NS):
                if item.findtext("m:assignToReference", namespaces=NS) == "MatchKind":
                    set_by_flow.add(item.findtext("m:value/m:stringValue", namespaces=NS))
        self.assertEqual(set_by_flow, values)
        self.assertEqual(values, {"Customer", "Open deal", "Known account", "No match"})

    def test_matches_only_new_leads_or_a_changed_email_never_free_email(self):
        should = formula(self.r, "ShouldMatch")
        for part in ("ISNEW()", "ISCHANGED({!$Record.Email})", "NOT({!IsFreeEmail})", "NOT({!$Record.IsConverted})"):
            self.assertIn(part, should)
        domains = lambda text: sorted(re.findall(r'"(@[a-z.]+)"', text))
        self.assertEqual(domains(formula(self.r, "IsFreeEmail")), domains(formula(root(FLOW1), "IsFreeEmail")),
                         "the same free email list as Flow 1")

    def test_a_customer_is_checked_before_an_open_deal(self):
        # Customer by Type, then a won deal, then an open deal, then a known account.
        self.assertEqual(self.els["Customer_by_type"].findtext("m:defaultConnector/m:targetReference", namespaces=NS), "Get_won_deal")
        self.assertEqual(self.els["Won_deal_found"].findtext("m:defaultConnector/m:targetReference", namespaces=NS), "Get_open_deal")
        self.assertEqual(self.els["Open_deal_found"].findtext("m:defaultConnector/m:targetReference", namespaces=NS), "Set_known_account")

    def test_the_account_is_found_by_its_website_domain(self):
        get = self.els["Get_account"]
        self.assertEqual(get.findtext("m:object", namespaces=NS), "Account")
        self.assertEqual(get.findtext("m:filters/m:field", namespaces=NS), "Website_Domain__c")
        self.assertEqual(get.findtext("m:filters/m:value/m:elementReference", namespaces=NS), "LeadDomain")
        self.assertEqual(get.findtext("m:sortField", namespaces=NS), "LastModifiedDate", "tie-break: most recently changed")


if __name__ == "__main__":
    unittest.main()
