"""Remove usernames from the pulled queue, dashboard and folder files.

A pull writes each queue's members into its file as Salesforce usernames, each
dashboard's running user and owner the same way, and each report or dashboard
folder's user shares. This repo is public, and a username
only exists in one Salesforce account, so both stay out of the files. Run this
after every pull:

    python strip_queue_members.py          remove the members
    python strip_queue_members.py --check  change nothing, exit 1 if any file has members
"""
import pathlib
import re
import sys

DEFAULT = pathlib.Path(__file__).parent / "force-app" / "main" / "default"
QUEUES = DEFAULT / "queues"
DASHBOARDS = DEFAULT / "dashboards"
REPORTS = DEFAULT / "reports"
MEMBERS = re.compile(r"[ \t]*<queueMembers>.*?</queueMembers>\r?\n?", re.S)
USER_SHARE = re.compile(r"[ \t]*<folderShares>(?:(?!</folderShares>).)*?<sharedToType>User</sharedToType>\s*</folderShares>\r?\n?", re.S)
RUNNING_USER = re.compile(r"[ \t]*<(runningUser|owner)>.*?</\1>\r?\n?", re.S)


def strip(text):
    """Return the queue file's text with the queueMembers block taken out."""
    return MEMBERS.sub("", text)


def strip_dashboard(text):
    """Return the dashboard file's text with the runningUser and owner lines taken out."""
    return RUNNING_USER.sub("", text)


def strip_folder(text):
    """Return the folder file's text with every share to a single user taken out."""
    return USER_SHARE.sub("", text)


def main(argv):
    check = "--check" in argv
    found = []
    files = [(p, strip) for p in sorted(QUEUES.glob("*.queue-meta.xml"))]
    files += [(p, strip_dashboard) for p in sorted(DASHBOARDS.rglob("*.dashboard-meta.xml"))]
    files += [(p, strip_folder) for p in sorted(DASHBOARDS.glob("*.dashboardFolder-meta.xml"))]
    files += [(p, strip_folder) for p in sorted(REPORTS.glob("*.reportFolder-meta.xml"))]
    for path, clean in files:
        before = path.read_bytes().decode("utf-8")
        after = clean(before)
        if after != before:
            found.append(path.name)
            if not check:
                path.write_bytes(after.encode("utf-8"))
    if not found:
        print("No queue, dashboard or folder file has a username. Nothing to do.")
        return 0
    verb = "has a username" if check else "username removed"
    for name in found:
        print(f"{name}: {verb}")
    return 1 if check else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
