# Web Issue Tracker

A full‑stack web‑based issue tracking system built with **ASP.NET Core (.NET 8)** on the backend and **React** on the frontend. The application supports user authentication, project and ticket management, workflows, and comments, backed by **MongoDB**.

---

## Tech Stack

### Backend

* ASP.NET Core Web API (.NET 8)
* MongoDB (official MongoDB .NET Driver)
* JWT authentication
* Swagger / OpenAPI

### Frontend

* React (Create React App)
* React Router
* Context API for authentication
* Fetch‑based service layer

---

## Project Structure

```
Web_Issue_Tracker/
├── IssueTracker-Backend/   # ASP.NET Core Web API
└── IssueTracker-Frontend/  # React frontend
```

---

## Prerequisites

Make sure you have the following installed:

* **.NET SDK 8.0+**
* **Node.js 18+** (npm included)
* **MongoDB** (local instance or MongoDB Atlas)
* (Optional) **Visual Studio / VS Code**

---

## Backend Setup (ASP.NET Core)

### 1. Configure environment

Navigate to:

```
IssueTracker-Backend/appsettings.json
```

Update the following sections **before running in production**:

* `MongoDB:ConnectionString`

Example (recommended approach):

* Use a local MongoDB instance **or**
* Move secrets to `appsettings.Development.json` or environment variables

### 2. Restore and run

From the backend directory:

```
cd IssueTracker-Backend
dotnet restore
dotnet run
```

The API will start on a local URL similar to:

```
https://localhost:7xxx
http://localhost:5xxx
```


## Frontend Setup (React)

### 1. Install dependencies

```
cd IssueTracker-Frontend
npm install
```

### 2. Configure API base URL

Check:

```
src/config/api.js
```

Ensure the base URL matches the backend address, for example:

```
http://localhost:5000/api
```

### 3. Run the frontend

```
npm start
```

The application will be available at:

```
http://localhost:3000
```

---

## Authentication

* Uses **JWT (JSON Web Tokens)**
* Tokens are issued by the backend and stored on the client
* Protected routes are enforced via `PrivateRoute`

---

## Features

* User registration and login
* Project management
* Ticket creation, listing, and details view
* Ticket comments
* Workflow/state management
* User profile view


---

## License

This project is for educational purposes.
