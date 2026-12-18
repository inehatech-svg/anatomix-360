# Super Admin guide

The local lab is for fictional people and synthetic exercises only. All account management stays within the signed-in institution. The existing **admin** role opens **Super Admin**. **platform** continues to have inventory access only.

## First sign-in

1. Open the [local application](http://127.0.0.1:4173). Refresh an older tab after upgrading.
2. Use username `admin`. On first use, find the value for `lab/admin` in `.local/lab/accounts.json` on the workstation. Keep that file private. Leave **Default role** selected.
3. Choose **Super Admin**. Search by ID, display name or department. Filter the list by role, department or account status. The circular arrow refreshes the directory.
4. Use the key in the header to change your own password. Keep your replacement in a private password manager. If you need a second administrator for recovery, assign the Super Admin role only to another trusted lab operator.

![Local account directory with fictional accounts](accounts.png)

## Everyday tasks

| To | Steps |
|---|---|
| Create a department | Open **Departments → Add department**, enter its name and save. Existing departments can be renamed. Reassign all members, including disabled members, before removing an empty department. Departments organize the directory and grant no access. |
| Add a user | Choose **Accounts → Create account**. Enter a permanent, case-sensitive username of 1–64 letters A–Z, digits, underscores or hyphens. Optionally enter a fictional display name and department. Select the roles needed, choose a default if applicable, then set and confirm a temporary password. |
| Set permissions | Open **Manage → Profile & roles**. Permissions follow the selected roles. Doctor and nurse signing in fictional charts each have a separate checkbox. An assigned role is used only when active at login. A change in roles, default role or signing permissions ends existing sessions. |
| Reset a forgotten password | Choose **Manage → Reset password** and set a different temporary password. Give it privately to the intended user. Previous sessions end and the previous password stops working. A reset leaves a disabled account disabled. |
| Replace a temporary password | Sign in, enter the temporary password again, choose and confirm a different password, then sign in with the new password. Until replacement, only sign-out, session information and password change are available. Passwords accept 12–128 characters with at least 12 after trimming outer whitespace. |
| End access | Choose **Manage → Sign out all** to end current sessions, or **Disable** to also block future sign-ins. **Enable** restores sign-in. Disabled users disappear from new classroom rosters and care team choices. Historical assignments remain. |
| Inspect changes | Use an auditor session and open **Audit trail**. Account events show the operator, action, outcome, target and available change details. The feed shows the latest 200 events. |

The system keeps users and their history when access is disabled. Usernames cannot be reassigned through the dashboard. Administrators cannot disable themselves or change their own roles or signing permissions. Ask a second authorized administrator to make such changes.

## Recovery and limits

- The local JSON file holds the original setup credentials only. Editing it does not change a password. Keep it protected for startup. The application never writes newly chosen or reset passwords to this file. After a change the original entry is obsolete.
- A user who forgets a password needs another administrator to issue a temporary one. There is no email reset, password reveal or bypass for a sole locked-out administrator.
- If a save reports a conflict, close the form and refresh. Review the current record before reapplying changes. Use different browser profiles when acting as different users.
- A disabled or revoked session loses server access immediately. An open browser can still show the previous screen until it makes a request. Visible tabs check every 15 seconds and on return to the tab.
- No real clinical privileges, institutional identity checks, MFA, automatic department-based restrictions or live hospital integration are enabled.
