import { Routes, Route, Navigate, Link } from "react-router-dom";
import { useApp } from "./state/AppContext";
import Layout from "./components/Layout";
import TaskEditor from "./components/TaskEditor";
import { PersonalTaskDetails } from "./components/TaskDetails";
import { Empty } from "./components/ui";
import Dashboard from "./pages/Dashboard";
import Tasks from "./pages/Tasks";
import Classes, { ClassWorkspace } from "./pages/Classes";
import Notes from "./pages/Notes";
import Planner from "./pages/Planner";
import StudentBudget from "./components/StudentBudget";
import StudentSupport from "./pages/StudentSupport";
import { Notifications } from "./pages/Community";
import { Auth, Profile, Settings } from "./pages/Account";
export default function App() {
  const { data, taskEditor, online } = useApp();
  return (
    <>
      <Routes>
        {online &&
          ["/login", "/register", "/forgot-password", "/setup"].map((path) => (
            <Route
              key={path}
              path={path}
              element={<Navigate to="/" replace />}
            />
          ))}
        {!online && (
          <>
            <Route path="/login" element={<Auth key="login" mode="login" />} />
            <Route
              path="/register"
              element={<Auth key="register" mode="register" />}
            />
            <Route
              path="/forgot-password"
              element={<Auth key="forgot" mode="forgot" />}
            />
            <Route path="/setup" element={<Auth key="setup" mode="setup" />} />
          </>
        )}
        <Route
          element={
            data.signedIn ? <Layout /> : <Navigate to="/login" replace />
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="planner" element={<Planner />} />
          <Route path="budget" element={<StudentBudget />} />
          <Route path="support" element={<StudentSupport />} />
          <Route path="classes" element={<Classes />} />
          <Route path="classes/:id" element={<ClassWorkspace />} />
          <Route path="classes/:id/:tab" element={<ClassWorkspace />} />
          <Route path="notes" element={<Notes />} />
          <Route path="notifications" element={<Notifications />} />
          <Route
            path="leaderboard"
            element={<Navigate to="/classes" replace />}
          />
          <Route path="profile" element={<Profile />} />
          <Route path="settings" element={<Settings />} />
          <Route
            path="*"
            element={
              <Empty
                title="This page isn’t in your timetable"
                description="Return to your workspace to keep going."
              >
                <Link className="btn primary" to="/">
                  Back to overview
                </Link>
              </Empty>
            }
          />
        </Route>
      </Routes>
      {data.signedIn && !taskEditor && <PersonalTaskDetails />}
      {taskEditor && (
        <TaskEditor key={taskEditor === "new" ? "new" : taskEditor.id} />
      )}
    </>
  );
}
