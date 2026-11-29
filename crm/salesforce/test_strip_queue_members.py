import unittest

from strip_queue_members import strip, strip_dashboard, strip_folder

WITH_MEMBERS = """<?xml version="1.0" encoding="UTF-8"?>
<Queue xmlns="http://soap.sforce.com/2006/04/metadata">
    <doesIncludeBosses>false</doesIncludeBosses>
    <doesSendEmailToMembers>false</doesSendEmailToMembers>
    <name>Enterprise Queue</name>
    <queueMembers>
        <users>
            <user>someone@example.com</user>
        </users>
    </queueMembers>
    <queueSobject>
        <sobjectType>Lead</sobjectType>
    </queueSobject>
</Queue>
"""

WITHOUT_MEMBERS = """<?xml version="1.0" encoding="UTF-8"?>
<Queue xmlns="http://soap.sforce.com/2006/04/metadata">
    <doesIncludeBosses>false</doesIncludeBosses>
    <doesSendEmailToMembers>false</doesSendEmailToMembers>
    <name>Enterprise Queue</name>
    <queueSobject>
        <sobjectType>Lead</sobjectType>
    </queueSobject>
</Queue>
"""


class StripQueueMembers(unittest.TestCase):
    def test_members_block_is_removed(self):
        self.assertEqual(strip(WITH_MEMBERS), WITHOUT_MEMBERS)

    def test_file_without_members_is_unchanged(self):
        self.assertEqual(strip(WITHOUT_MEMBERS), WITHOUT_MEMBERS)

    def test_windows_line_endings_are_kept(self):
        crlf = WITH_MEMBERS.replace("\n", "\r\n")
        self.assertEqual(strip(crlf), WITHOUT_MEMBERS.replace("\n", "\r\n"))

    def test_running_twice_changes_nothing_more(self):
        self.assertEqual(strip(strip(WITH_MEMBERS)), WITHOUT_MEMBERS)



class StripDashboardUser(unittest.TestCase):
    DASH = ("<Dashboard>\n    <dashboardType>SpecifiedUser</dashboardType>\n"
            "    <runningUser>someone@example.com</runningUser>\n    <title>Roadwren funnel</title>\n"
            "    <owner>someone@example.com</owner>\n</Dashboard>\n")

    def test_running_user_is_removed(self):
        out = strip_dashboard(self.DASH)
        self.assertNotIn("runningUser", out)
        self.assertNotIn("<owner>", out)
        self.assertNotIn("@", out)
        self.assertIn("<title>Roadwren funnel</title>", out)

    def test_running_twice_changes_nothing_more(self):
        once = strip_dashboard(self.DASH)
        self.assertEqual(strip_dashboard(once), once)



class StripFolderShares(unittest.TestCase):
    FOLDER = ("<ReportFolder>\n    <folderShares>\n        <accessLevel>Manage</accessLevel>\n"
              "        <sharedTo>someone@example.com</sharedTo>\n        <sharedToType>User</sharedToType>\n"
              "    </folderShares>\n    <folderShares>\n        <accessLevel>View</accessLevel>\n"
              "        <sharedTo>AllInternalUsers</sharedTo>\n        <sharedToType>Organization</sharedToType>\n"
              "    </folderShares>\n    <name>Roadwren</name>\n</ReportFolder>\n")

    def test_user_share_removed_other_shares_kept(self):
        out = strip_folder(self.FOLDER)
        self.assertNotIn("@", out)
        self.assertIn("<sharedToType>Organization</sharedToType>", out)
        self.assertIn("<name>Roadwren</name>", out)


if __name__ == "__main__":
    unittest.main()
