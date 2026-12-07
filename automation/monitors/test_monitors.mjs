// Tests for the code inside the two n8n monitor workflows. They read the Code
// node straight out of the import file, so what is tested is what n8n runs.
//
//     node --test automation/monitors/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const n8nDir = new URL("../n8n/", import.meta.url);

function codeNode(file, name) {
  const workflow = JSON.parse(readFileSync(new URL(file, n8nDir), "utf8"));
  const node = workflow.nodes.find((n) => n.name === name);
  assert.ok(node, `${name} in ${file}`);
  // n8n runs a Code node as a function body with $input in scope.
  const run = new Function("$input", node.parameters.jsCode);
  return (records) => run({ first: () => ({ json: { records } }) });
}

const sfTime = (minutesAgo) =>
  new Date(Date.now() - minutesAgo * 60_000).toISOString().replace("Z", "+0000");

// ---------- Monitor 1, half B ----------
const fresh = codeNode("form_monitor_crm_check.json", "Fresh enough?");

test("fill 20 minutes ago: no alert", () => {
  assert.deepEqual(fresh([{ Id: "00Q1", CreatedDate: sfTime(3000), Latest_Form_Fill_Date__c: sfTime(20) }]), []);
});

test("fill 90 minutes ago: alert with the age", () => {
  const out = fresh([{ Id: "00Q1", CreatedDate: sfTime(3000), Latest_Form_Fill_Date__c: sfTime(90) }]);
  assert.equal(out.length, 1);
  assert.match(out[0].json.text, /90 minutes ago \(limit 75\)/);
});

test("first fill only (no Latest Form Fill Date): counts from Created Date", () => {
  assert.deepEqual(fresh([{ Id: "00Q1", CreatedDate: sfTime(10), Latest_Form_Fill_Date__c: null }]), []);
  assert.equal(fresh([{ Id: "00Q1", CreatedDate: sfTime(200), Latest_Form_Fill_Date__c: null }]).length, 1);
});

test("no test lead at all: alert", () => {
  const out = fresh([]);
  assert.equal(out.length, 1);
  assert.match(out[0].json.text, /not in Salesforce/);
});

test("alert never carries an email address", () => {
  const out = fresh([{ Id: "00Q1", CreatedDate: sfTime(3000), Latest_Form_Fill_Date__c: sfTime(500) }]);
  assert.doesNotMatch(out[0].json.text, /@/);
});

// ---------- Monitor 2 ----------
const rules = codeNode("tracking_watchdog.json", "Check the rules");
const NOW = new Date().toISOString().replace("Z", "+0000");
const lead = (over) => ({
  Id: "00Q2", Company: "Acme Haulage", LeadSource: "Paid Search",
  Ad_User_Data_Consent__c: true, Ad_Consent_Timestamp__c: NOW,
  GCLID__c: "abc", GBRAID__c: null, WBRAID__c: null, MSCLKID__c: null, LI_FAT_ID__c: null,
  ...over,
});

test("clean leads: posts nothing", () => {
  assert.deepEqual(rules([lead({}), lead({ LeadSource: "Direct", GCLID__c: null })]), []);
});

test("rule 1: paid, consent, no click ID", () => {
  const out = rules([lead({ GCLID__c: null })]);
  assert.match(out[0].json.text, /1 problem in/);
  assert.match(out[0].json.text, /Acme Haulage: Paid Search lead with consent but no click ID/);
});

test("rule 1: any one click ID is enough", () => {
  assert.deepEqual(rules([lead({ GCLID__c: null, LI_FAT_ID__c: "li-1", LeadSource: "Paid Social" })]), []);
});

test("rule 1: no consent means no click ID is expected", () => {
  assert.deepEqual(rules([lead({ GCLID__c: null, Ad_User_Data_Consent__c: false, Ad_Consent_Timestamp__c: NOW })]), []);
});

test("rule 2: consent yes, no consent time", () => {
  const out = rules([lead({ Ad_Consent_Timestamp__c: null })]);
  assert.match(out[0].json.text, /consent yes but no consent time/);
});

test("one lead breaking both rules gives two lines", () => {
  const out = rules([lead({ GCLID__c: "  ", Ad_Consent_Timestamp__c: "" })]);
  assert.match(out[0].json.text, /2 problems/);
});

test("no leads: posts nothing", () => {
  assert.deepEqual(rules([]), []);
});

test("the watchdog query leaves out the monitor's test lead", () => {
  const wf = JSON.parse(readFileSync(new URL("tracking_watchdog.json", n8nDir), "utf8"));
  const q = wf.nodes.find((n) => n.name === "New leads").parameters.queryParameters.parameters[0].value;
  assert.match(q, /Email != 'monitor@roadwren-monitor\.example\.com'/);
});

test("the watchdog query only reads leads that came through the form", () => {
  const wf = JSON.parse(readFileSync(new URL("tracking_watchdog.json", n8nDir), "utf8"));
  const q = wf.nodes.find((n) => n.name === "New leads").parameters.queryParameters.parameters[0].value;
  assert.match(q, /Form_Fill_Count__c != null/);
});

test("both workflows use the shared error workflow", () => {
  for (const file of ["form_monitor_crm_check.json", "tracking_watchdog.json"]) {
    const wf = JSON.parse(readFileSync(new URL(file, n8nDir), "utf8"));
    assert.equal(wf.settings.errorWorkflow, "iB28udpk8YJaWuyP", file);
  }
});
