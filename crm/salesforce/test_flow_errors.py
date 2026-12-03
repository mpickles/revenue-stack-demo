"""Offline checks on the Lead Flow files: every failure is logged before anyone is emailed,
and a lead that cannot be routed goes to the Routing Failed Queue. No Salesforce calls.

    python -m unittest discover -s crm/salesforce -p "test_*.py"
"""
import pathlib
import unittest
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent / "force-app" / "main" / "default"
NS = {"m": "http://soap.sforce.com/2006/04/metadata"}
FLOW2 = ROOT / "flows" / "Lead_After_Save_Owner_and_Campaign.flow-meta.xml"
FLOW3 = ROOT / "flows" / "Lead_After_Save_MQL_Response_Alert.flow-meta.xml"
# Steps that run after the owner error is already logged. Their own faults go straight to the email.
AFTER_LOG = ("Get_routing_failed_queue", "Routing_failed_queue_found", "Set_owner_to_routing_failed")


def flow(path):
    return ET.parse(path).getroot()


def elements(root):
    """{name: element} for every named Flow element."""
    out = {}
    for el in root:
        name = el.find("m:name", NS)
        if name is not None:
            out[name.text] = el
    return out


def target(el, tag):
    ref = el.find(f"m:{tag}/m:targetReference", NS)
    return ref.text if ref is not None else None


def log_creates(root):
    return {n: e for n, e in elements(root).items()
            if e.tag.endswith("recordCreates") and e.findtext("m:object", namespaces=NS) == "Flow_Error__c"}


class EveryFaultIsLogged(unittest.TestCase):
    def check(self, path):
        root = flow(path)
        logs = log_creates(root)
        self.assertTrue(logs, f"{path.name} has no Flow Error log")
        for name, el in elements(root).items():
            fault = target(el, "faultConnector")
            if fault and name not in logs and name not in AFTER_LOG:
                self.assertIn(fault, logs, f"{path.name}: {name}'s fault path skips the log")

    def test_flow_2(self):
        self.check(FLOW2)

    def test_flow_3(self):
        self.check(FLOW3)

    def test_nothing_emails_an_error_without_logging_first(self):
        for path in (FLOW2, FLOW3):
            root = flow(path)
            logs = log_creates(root)
            for name, el in elements(root).items():
                for tag in ("connector", "faultConnector", "defaultConnector"):
                    if target(el, tag) in ("Email_the_error", "Email_the_owner_error"):
                        allowed = name in logs or name in AFTER_LOG
                        self.assertTrue(allowed, f"{path.name}: {name} goes straight to an error email")

    def test_every_log_writes_flow_step_message_and_lead(self):
        for path in (FLOW2, FLOW3):
            for name, el in log_creates(flow(path)).items():
                fields = {a.findtext("m:field", namespaces=NS) for a in el.findall("m:inputAssignments", NS)}
                self.assertEqual(fields, {"Flow__c", "Step__c", "Message__c", "Lead__c"}, name)


class RoutingFailed(unittest.TestCase):
    def setUp(self):
        self.els = elements(flow(FLOW2))

    def test_owner_failures_go_to_the_log_then_the_queue(self):
        self.assertEqual(target(self.els["Queue_found"], "defaultConnector"), "Log_owner_error")
        self.assertEqual(target(self.els["Set_owner_to_queue"], "faultConnector"), "Log_owner_error")
        self.assertEqual(target(self.els["Log_owner_error"], "connector"), "Get_routing_failed_queue")
        self.assertEqual(target(self.els["Log_owner_error"], "faultConnector"), "Get_routing_failed_queue")

    def test_looks_up_the_queue_that_exists_in_the_repo(self):
        filters = {f.findtext("m:field", namespaces=NS): f.findtext("m:value/m:stringValue", namespaces=NS)
                   for f in self.els["Get_routing_failed_queue"].findall("m:filters", NS)}
        self.assertEqual(filters, {"Type": "Queue", "DeveloperName": "Routing_Failed_Queue"})
        self.assertTrue((ROOT / "queues" / "Routing_Failed_Queue.queue-meta.xml").exists())

    def test_the_queue_emails_its_members(self):
        q = ET.parse(ROOT / "queues" / "Routing_Failed_Queue.queue-meta.xml").getroot()
        self.assertEqual(q.findtext("m:doesSendEmailToMembers", namespaces=NS), "true")
        self.assertEqual(q.findtext("m:queueSobject/m:sobjectType", namespaces=NS), "Lead")

    def test_the_queue_has_a_named_member(self):
        q = ET.parse(ROOT / "queues" / "Routing_Failed_Queue.queue-meta.xml").getroot()
        self.assertTrue(q.findall("m:queueMembers/m:users/m:user", NS), "a queue with no member emails nobody")

    def test_lead_ends_with_the_queue_then_the_email(self):
        self.assertEqual(target(self.els["Set_owner_to_routing_failed"], "connector"), "Email_the_owner_error")
        self.assertEqual(target(self.els["Routing_failed_queue_found"], "defaultConnector"), "Email_the_owner_error")


class FlowErrorObject(unittest.TestCase):
    def test_fields_exist(self):
        fields = {p.name.split(".")[0] for p in (ROOT / "objects" / "Flow_Error__c" / "fields").glob("*.field-meta.xml")}
        self.assertEqual(fields, {"Flow__c", "Step__c", "Message__c", "Lead__c"})

    def test_lead_lookup_keeps_the_log_when_a_lead_is_deleted(self):
        f = ET.parse(ROOT / "objects" / "Flow_Error__c" / "fields" / "Lead__c.field-meta.xml").getroot()
        self.assertEqual(f.findtext("m:deleteConstraint", namespaces=NS), "SetNull")


if __name__ == "__main__":
    unittest.main()
