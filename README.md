# CivicLens

**Rack It Up 2026 · Civic Infrastructure**

CivicLens helps residents report civic infrastructure problems and gives maintenance teams a history of complaints, repairs, and inspections at each location. That history helps teams spot recurring failures and decide where to inspect next.

[Open the frontend demo](https://civiclens-orpin.vercel.app/) · [Explore Infrastructure Failure Memory](https://civiclens-orpin.vercel.app/#/memory)

**Frontend and live demo deployment:** Tanvi Reddy  
**Backend development and frontend–backend integration:** Vaishnavi Chinta

## The problem

Potholes, water leaks, and drainage problems can return after a complaint is closed. When complaint and repair records are disconnected, residents face repeated disruption and maintenance teams have to reconstruct what happened before deciding what to do next.

## What makes CivicLens different

CivicLens keeps an **Infrastructure Failure Memory** for each location. A new complaint can be reviewed alongside earlier failures and repairs. Maintenance teams can see when a similar issue returned, review why a site was recommended for inspection, and record the outcome.

## What we built

| Module | What it does |
| --- | --- |
| Citizen reporting | Captures an issue category, location, description, and photo. |
| Complaint management | Assigns complaints to maintenance teams and tracks their status. |
| Repair records | Records completed repairs alongside the complaint history. |
| Infrastructure Failure Memory | Links incidents and repairs by location to surface recurring failures. |
| Hotspot view | Shows locations with recurring issues. |
| Inspection recommendations | Uses past failure records to flag sites for review. |
| Inspection history | Records inspection outcomes for future reference. |

## Demo walkthrough

1. Open the **Citizen portal** and submit a complaint with a photo and location.
2. In the **Authority workspace**, open the complaint, assign a team, and update its status.
3. Record the repair, then open **Infrastructure Memory** to review the location timeline.
4. Open **Hotspot map** or **Inspections** to review recurring sites and record an inspection outcome.

The Vercel link opens the frontend demo. During full-stack integration testing, the team connected the React frontend to the Express API and confirmed that records reached MongoDB Atlas.

## Architecture

```text
React + Vite frontend
        |
        | HTTP requests
        v
Node.js + Express REST API
        |
        v
Mongoose
        |
        v
MongoDB Atlas
```

The frontend sends complaint and lifecycle updates to the REST API. Express handles requests for complaints, team assignments, repairs, and inspections. Mongoose manages schemas and database operations, while MongoDB Atlas stores the records.

## Tech stack

| Technology | Role |
| --- | --- |
| React | Renders the citizen portal and authority workspace. |
| Vite | Runs the frontend development server and builds the frontend. |
| Node.js 26.15.0 | Runs the backend JavaScript. |
| Express 5 | Handles HTTP requests and REST API routes. |
| Mongoose 9 | Defines schemas and manages MongoDB operations. |
| MongoDB Atlas | Stores complaints, repairs, inspections, and related records. |
| CORS | Allows the frontend to call the API from a different origin. |
| dotenv | Loads backend configuration from `.env`. |
| Nodemon | Restarts the backend when files change during development. |
| npm 11.21.3 | Installs dependencies and runs project scripts. |
| Vercel | Hosts the frontend demo. |

## Run locally

### Prerequisites

- Git, Node.js, and npm. The team used Node.js `26.15.0` and npm `11.21.3`.
- Access to a MongoDB Atlas cluster and a database user for the project.
- The frontend source and the backend source. If your clone contains only `frontend`, obtain the backend branch or repository from the team.

### 1. Clone the repository

```powershell
git clone https://github.com/vaishnavi-chinta/CivicLens.git
cd CivicLens
```

### 2. Start the backend

Open a PowerShell terminal in the backend folder containing the Express app's `package.json`.

```powershell
npm install
npm run
```

Create a `.env` file using the variable names in the backend's `.env.example`, if available, or the `process.env` references in the server code. Configure your MongoDB Atlas connection string and any required port or frontend origin settings. Keep `.env` and database credentials out of Git.

Run the development script listed by `npm run`. If the script is named `dev`, use `npm run dev`. Keep the terminal running and note the API URL and port.

### 3. Start the frontend

Open a second terminal in the `CivicLens` folder.

```powershell
cd frontend
npm install
```

Check the integrated frontend code for the API base URL variable. If it uses `VITE_API_BASE_URL`, create `frontend/.env.local` with:

```dotenv
VITE_API_BASE_URL=YOUR_LOCAL_BACKEND_URL
```

Replace `YOUR_LOCAL_BACKEND_URL` with the API base URL expected by the frontend, including any required path prefix. Then start Vite:

```powershell
npm run dev
```

Open the **Local** URL printed by Vite and keep both terminals running.

### 4. Verify the connection

Submit a test complaint through the frontend and confirm that the record appears in MongoDB Atlas. Update the complaint in the authority workspace and check that the change was saved.

## Pilot and next steps

Start with potholes and drainage issues in one municipal ward or campus. Have maintenance staff review flagged locations and track time to inspection, repeat complaints after repair, and the share of flags confirmed by staff.

## Team and contribution

- **Vaishnavi Chinta** — Team leader. Built the Node.js and Express backend, set up MongoDB Atlas persistence, and integrated the React frontend with the backend APIs.
- **Tanvi Reddy** built the React/Vite frontend and deployed the live demo on Vercel. [View the original frontend commit](https://github.com/vaishnavi-chinta/CivicLens/commit/a7bd4def06a3e471c099314d51ae313f102b7238).
