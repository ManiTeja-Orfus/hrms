# Laila Group HRMS – Interactive Prototype

A clickable prototype of the HRMS screens and workflows. There is no backend and no database. All data is sample data kept in your browser's localStorage.

## Run it

**Option 1:** double-click `login.html` to open it in Chrome or Edge.

**Option 2 (recommended):** serve the folder locally:

```bash
npx http-server D:/HRMS/hrms-prototype -p 5510 -c-1
```

Then open http://localhost:5510/login.html

Internet is needed only for icons (Lucide), charts (Chart.js) and the Inter font, which load from CDNs.

## Demo logins (password `demo123`)

| User | Role | Scope |
|---|---|---|
| group.hr@laila.com | Group HR | All companies, approvals, settings |
| orfus.hr@laila.com | Company HR | Orfus only |
| infra.hr@laila.com | Company HR | Laila Infra only |
| nutra.hr@laila.com | Company HR | Nutra only |
| hr.exec@laila.com | HR Executive | Orfus, no salary or payroll access |

## Notes

- **System date** (top bar) starts at 31-Dec-2026. Move it forward (for example to 01-Jan-2027) to make scheduled transfers, salary revisions and exits take effect.
- **Profile menu › Reset demo data** restores the original sample data.
- Leave, attendance, email, Matrix biometric and PMS are **simulated external systems**. They are marked "External" on screen. Leave approvals are never done in HRMS.
- Code layout: `js/services/*` is the data and integration layer (swap these for real API calls later), `js/modules/*` holds one screen module per menu item, and `js/ui.js` has the shared components.
