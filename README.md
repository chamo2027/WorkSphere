# WorkSphere – Project & Task Management System

WorkSphere is a full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) web application for organizing projects, managing teams, assigning tasks, tracking progress, and monitoring deadlines.

---

## Key Features

- **Authentication & Role-Based Access Control (RBAC)**
  - JWT authentication and `bcryptjs` password hashing
  - Roles: `Administrator`, `Project Manager`, `Team Member`
  - Protected API routes and frontend route guards
- **Dashboard & Analytics**
  - Project & task KPIs, upcoming deadlines, recent activity feed
  - Interactive `Recharts` visualizations (Project Progress bar chart & Task Status donut chart)
- **Project & Team Management**
  - Create, view, update, and delete projects
  - Assign Project Managers and Team Members with project-specific roles and responsibilities
- **Task Management**
  - Kanban Board (`To Do`, `In Progress`, `In Review`, `Completed`) and List view
  - Priority levels (`Low`, `Medium`, `High`, `Urgent`), deadlines, and search/filtering
- **In-App Notifications**
  - Automatic notifications for task assignments, status updates, team additions, and upcoming deadlines
- **Reports & Progress Tracking**
  - Project-wise completion percentages, priority breakdown, team member task summaries, CSV export, and printable view
- **User Profile Management**
  - Update personal info, password, and view assigned projects and tasks

---

## Project Structure

```text
WorkSphere/
├── backend/
│   ├── src/
│   │   ├── config/db.js
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── seed/
│   │   ├── utils/
│   │   ├── app.js
│   │   └── server.js
│   └── tests/api.test.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── tests/app.test.jsx
│   │   └── utils/
│   └── vite.config.js
└── README.md
```

---

## Getting Started

### 1. Backend Setup

```bash
cd backend
npm install
```

Configure `backend/.env` (already initialized from `backend/.env.example`):

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/worksphere
JWT_SECRET=worksphere_dev_secret_change_in_production
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

**Option A — Run with Docker (recommended if MongoDB isn't installed locally):**

Start Docker Desktop, then from the project root (`WorkSphere/`):

```bash
docker compose up -d
```

Then seed and start the backend:

```bash
cd backend
npm run seed
npm run dev
```

**Option B — Run with local MongoDB or MongoDB Atlas:**

Set `MONGO_URI` in `backend/.env`, then:

```bash
npm run seed
npm run dev
```

**Option C — Run with zero-config In-Memory MongoDB (requires cached or downloadable binary):**

```bash
npm run dev:memory
```

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Seeded Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| Administrator | `admin@worksphere.io` | `Password123!` |
| Project Manager | `manager@worksphere.io` | `Password123!` |
| Team Member | `member@worksphere.io` | `Password123!` |

---

## Running Tests & Build

```bash
# Backend integration & API tests (uses mongodb-memory-server)
cd backend
npm test

# Frontend unit/UI tests & production build
cd frontend
npm test
npm run build
```

---

## REST API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register a new user |
| `POST` | `/api/auth/login` | Authenticate user and issue JWT |
| `GET` | `/api/users/profile` | Get user profile, assigned projects, and tasks |
| `PUT` | `/api/users/profile` | Update profile details or password |
| `GET` | `/api/users` | List users for team/task assignment |
| `PUT` | `/api/users/:id/role` | Update user role (Admin only) |
| `GET` | `/api/projects` | Get all accessible projects |
| `POST` | `/api/projects` | Create a new project |
| `GET` | `/api/projects/:id` | Get project details and tasks |
| `PUT` | `/api/projects/:id` | Update project details |
| `DELETE` | `/api/projects/:id` | Delete project and cascade tasks |
| `POST` | `/api/projects/:id/members` | Add or update project team member |
| `DELETE` | `/api/projects/:id/members/:userId` | Remove project team member |
| `GET` | `/api/tasks` | List accessible tasks with filters |
| `POST` | `/api/tasks` | Create a task |
| `GET` | `/api/tasks/:id` | Get task details |
| `PUT` | `/api/tasks/:id` | Update task details or status |
| `DELETE` | `/api/tasks/:id` | Delete a task |
| `GET` | `/api/notifications` | List notifications & sync deadline reminders |
| `PUT` | `/api/notifications/:id` | Mark notification as read |
| `PUT` | `/api/notifications/read-all` | Mark all notifications as read |
| `GET` | `/api/reports/summary` | Get dashboard & report statistics |
