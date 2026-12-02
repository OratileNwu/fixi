# Fixi

**Keep calm. Get Fixi.**

Fixi is a residence maintenance coordination platform designed for House Community (HC) members and Block Leaders (BLs). It helps residence leadership report, monitor and follow up on maintenance issues through one organised workspace.

**Live application:** https://fixi-7d118.web.app

## The problem

Residence maintenance issues can be difficult to track. Reports and follow-ups may be spread across conversations, making it harder for residence leadership to monitor progress, confirm completed repairs and identify recurring problems.

## The solution

Fixi provides a centralised maintenance workflow with role-based access for authorised residence leadership.

### User roles

- **HC Office Bearer:** Residence-wide maintenance oversight and report management.
- **HC Subcommittee:** Residence-wide visibility of maintenance reports and coordination.
- **Block Leader:** Submits and follows up on maintenance reports for their assigned block.

Fixi is intended for authorised HC members and Block Leaders, not ordinary residents.

## Key functionality

- Authentication for authorised users.
- Role-based access to the appropriate workspace.
- Block-specific access for Block Leaders.
- Residence-wide maintenance visibility for House Community members.
- Maintenance report submission and status tracking.
- HC acknowledgement and progress updates.
- Block Leader repair verification.
- Recurrence reporting when an issue has not been properly resolved.

## Maintenance workflow

1. A Block Leader submits a maintenance report.
2. The House Community acknowledges the report.
3. The report is updated as work progresses.
4. The House Community requests verification after the repair.
5. The Block Leader confirms the repair or flags a recurring issue.
6. The House Community can close or reopen the report as appropriate.

## Technology

- React
- TypeScript
- Vite
- Firebase Authentication
- Cloud Firestore
- Firebase Security Rules
- Firebase Hosting
- Zod
- Motion
- Lucide React

## Running the project locally

### Requirements

- Node.js
- npm
- A Firebase project or configured Firebase emulators

### Installation

```bash
git clone https://github.com/OratileNwu/fixi.git
cd fixi
npm install
```

### Environment configuration

Create a local `.env.local` file containing the Firebase configuration variables expected by the application.

Use your own Firebase project configuration. Do not commit `.env.local`, private keys, service-account files or other credentials.

### Start the development server

```bash
npm run dev
```

### Create a production build

```bash
npm run build
```

## Deployment

The application is hosted on Firebase Hosting.

Live application: https://fixi-7d118.web.app

Deployment requires access to the configured Firebase project and the appropriate Firebase CLI permissions.

## Security and access

Fixi uses Firebase Authentication and Firestore Security Rules to support authenticated, role-based access.

Demo accounts are provided separately for evaluation. Do not publish demo passwords, private keys or other credentials in this repository.

## Future improvements

Potential next steps include:

- Automated reminders for maintenance reports awaiting updates.
- More detailed maintenance analytics and reporting.
- Improved maintenance history and recurrence insights.
- Further testing with House Community members and Block Leaders.
- Additional usability improvements based on user feedback.

## Project status

Fixi was developed as a working prototype for the Samsung Innovation Internship assignment. The live application is available at the link above.

---

**Fixi — Residence care. Without the run-around.**
