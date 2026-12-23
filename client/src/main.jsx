import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { CampusProvider } from "./context";
import {
  CampusLayout,
  CampusPublicLayout,
  Guard,
  PublicLayout,
} from "./layout";
import { About, AuthPage, Contact, Landing, NotFound, Privacy } from "./public";
import { CampusDetails, CampusDirectory, MyEvents } from "./campus";
import { Dashboard } from "./dashboard";
import { Assignments, Calendar, ResourceDetails, Resources } from "./academics";
import {
  Announcements,
  LostForm,
  LostFound,
  Notifications,
  Profile,
} from "./community";
import {
  AdminDashboard,
  AdminUsers,
  Coordinator,
  Management,
  Moderation,
} from "./manage";
import "./styles.css";

function App() {
  return (
    <CampusProvider>
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: { background: "var(--surface)", color: "var(--text)" },
        }}
      />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Landing />} />
          <Route path="login" element={<AuthPage key="login" />} />
          <Route
            path="register"
            element={<AuthPage key="register" register />}
          />
          <Route path="about" element={<About />} />
          <Route path="contact" element={<Contact />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route element={<CampusPublicLayout />}>
          <Route
            path="events"
            element={<CampusDirectory key="events" kind="event" />}
          />
          <Route path="events/:id" element={<CampusDetails kind="event" />} />
          <Route
            path="clubs"
            element={<CampusDirectory key="clubs" kind="club" />}
          />
          <Route path="clubs/:id" element={<CampusDetails kind="club" />} />
        </Route>
        <Route element={<Guard />}>
          <Route element={<CampusLayout />}>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="my-events" element={<MyEvents />} />
            <Route
              path="my-clubs"
              element={<CampusDirectory key="my-clubs" kind="club" joined />}
            />
            <Route path="resources" element={<Resources />} />
            <Route path="resources/:id" element={<ResourceDetails />} />
            <Route path="assignments" element={<Assignments />} />
            <Route path="calendar" element={<Calendar />} />
            <Route path="lost-found" element={<LostFound />} />
            <Route path="lost-found/new" element={<LostForm />} />
            <Route path="announcements" element={<Announcements />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="settings" element={<Profile />} />
            <Route element={<Guard roles={["admin", "coordinator"]} />}>
              <Route path="coordinator" element={<Coordinator />} />
              <Route
                path="manage/clubs"
                element={<Management key="clubs" type="clubs" />}
              />
              <Route
                path="manage/events"
                element={<Management key="events" type="events" />}
              />
              <Route
                path="manage/announcements"
                element={
                  <Management key="announcements" type="announcements" />
                }
              />
            </Route>
            <Route element={<Guard roles={["admin"]} />}>
              <Route path="admin" element={<AdminDashboard />} />
              <Route path="admin/users" element={<AdminUsers />} />
              <Route path="admin/moderation" element={<Moderation />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </CampusProvider>
  );
}
createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
