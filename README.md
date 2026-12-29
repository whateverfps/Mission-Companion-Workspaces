# Mission Companion

[Open the building workspaces](https://whateverfps.github.io/Mission-Companion-Workspaces/)

GitHub Pages serves this application. The drawing sets are published alongside it in [Mission-Companion-Drawings](https://github.com/whateverfps/Mission-Companion-Drawings). Both sites are public. Browser notes and local imports stay on the device. Approved updates are shared across devices.

## Workspace login

The workspace and both owner views ask for a shared project password before starting the application. The browser checks the password locally and retains the session in the current tab for 30 minutes of inactivity. Lock ends access in other open tabs of this site in the same browser profile when local storage is available.

This is a user interface gate. Both repositories, file links, and their history remain public. Never use a personal password or rely on this gate to protect sensitive content. The application requires HTTPS or localhost for Web Crypto.

## Shared project updates

The Import button shows the active version. Version 0 uses bundled data. The normal password opens the viewer. Enter a personal key under Import to submit or approve shared updates. Personal keys stay in memory until reload, lock or Return to shared viewer.

1. Administrators can issue individual keys under People and revoke them later. Give each person a unique name and share their key privately. Never share your administrator key.
2. Under Submit, select one complete source and preview it. Use Procore RFI and submittal CSV files, a single Bedford P6 XER, or a lookahead CSV with Building, Activity, Start and Finish columns. Use YYYY-MM-DD for dates. Private CSV rows are filtered. Check for missing records, duplicate identifiers and older exports.
3. Confirm that the file is cleared for everyone with the workspace password, then submit. The service retains submitted content and review history. Do not upload restricted information.
4. An administrator opens Review and approves or rejects the proposal. Approval replaces the selected source for all users. Other tabs show a reload prompt when they detect the new version. Refresh to see the release immediately. History lets administrators restore an earlier set of shared sources.
5. The local import option still works for personal files. It does not publish. A shared release takes precedence for that source. Original bundled files and personally edited records may differ between browsers for sources without an active release.

The GitHub repositories and bundled files are public. Shared submissions use a separate credential-checked update service. Do not use GitHub publishing for routine team data. An offline warning means the new shared version could not be verified and the workspace is showing bundled and local records.
