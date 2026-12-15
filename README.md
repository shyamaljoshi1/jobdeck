# Jobdeck

Jobdeck is a client-side React job board for the [Job Openings sheet](https://docs.google.com/spreadsheets/d/11wz_nwOe8gnQDfsVIEjWD8a-aq5zM0_TyEXoEk47rEg/edit?gid=0). It uses Vite and requires Node.js 22.12+ or a newer compatible release.

## Local development

Run `npm ci` and `npm run dev`. Open the URL printed by Vite.

- `npm test` checks link handling, dates, filters and sorting.
- `npm run build` creates a static site in `dist/`. Serve it through any static web host.
- `npm run preview` serves the production build locally.

## Using the board

Choose **List view** or **Grid view** beside the sort control. The browser remembers your layout across visits. Use **Sync now** in the header to refresh directly from the sheet without clearing the current search, filters or bookmarks. A failed refresh keeps the last successful results visible.

Select the status on a job card to track an application. Use the arrow beside **Applied** to filter by stage. **Undo** reverses the last change. **Use sheet status** removes the override and follows the latest sheet value again.

Status changes are personal to this browser and site address. They survive reloads and syncs, and clearing site data removes them. Changing a status does not submit an application or edit the shared Google Sheet.

## Editing the board

Maintain the openings on the first worksheet (gid 0). Keep the header names in row 1. Each row with **Company** and **Job Title** appears on the board. Remove a row to remove the opening. Use **Application Link** and **Tailored Resume** for HTTP or HTTPS links, either plain URLs or whole-cell hyperlinks. A filename alone cannot open a file. Set **Status** to **Applied** to show a job in the Applied tab.

The browser reads the Google Sheets Excel export directly because CSV loses embedded hyperlinks. It refreshes on load, about every five minutes while visible, and on manual refresh. The newest sort uses Date Found, then Posted Date. The card date shows when the job was found. Select a title to see more details. The sheet URL is in `src/sheet.js`. Company icons are local files mapped in `src/JobCard.jsx`. New companies get an initial until you add an icon.

## Access and storage

The Google Sheet must allow anonymous viewing. Anyone who can load this site can see the sheet URL, job data, application status, and resume links. Drive controls who can read each resume. Check sharing before deploying. This app never writes to Sheets. Bookmarks use local storage for the current browser and origin. The last successful sheet read is cached in tab session storage and reused on reload for up to one hour while the app checks for updates.

## Assets

Jobdeck uses the Urbanist typeface bundled locally and the dashboard palette from UI.zip. Light mode is the default. Choose the moon or sun in the header to change modes. This browser remembers your preference.

The Jobdeck header and loading states reuse the three paths in [the SVG favicon](public/jobdeck.svg). The mark animates only when the device allows motion. Employer icons are the companies’ public favicons, with [Cisco](https://upload.wikimedia.org/wikipedia/commons/0/08/Cisco_logo_blue_2016.svg) and [Salesforce](https://upload.wikimedia.org/wikipedia/commons/f/f9/Salesforce.com_logo.svg) vector marks from Wikimedia Commons. All trademarks belong to their respective owners.
