import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAdminDashboard } from "../../lib/adminDashboardController";
import { fetchMe } from "../../lib/api";
import Header from "../../components/Header";
import { PageTitle } from "../../components/PageTitle";
import Footer from "../../components/Footer";

/** Every admin page. Keep in step with the /admin routes in App.tsx. */
const ADMIN_PAGES = [
  { to: "/admin/marketing-request", label: "Marketing Portal" },
  { to: "/admin/tasks", label: "Task Tracker" },
  { to: "/admin/event-todo", label: "Event To-Do" },
  { to: "/admin/manage-events", label: "Manage Events" },
  { to: "/admin/event-attendees", label: "Event Attendees" },
  { to: "/admin/manage-links", label: "Links" },
  { to: "/admin/members", label: "Members" },
];

const linkClass =
  "block w-full py-4 sm:py-3 min-h-[48px] text-left font-silkscreen text-base sm:text-[1.25rem] text-white bg-transparent border-none cursor-pointer transition-colors hover:text-[#d1d1d1] hover:underline active:opacity-80 touch-manipulation";

const AdminDashboard: React.FC = () => {
  const { loading, authorized, onLogout } = useAdminDashboard();
  const [isSuperuser, setIsSuperuser] = useState(false);

  useEffect(() => {
    if (!authorized) return;
    // Only superusers can open the audit log; the API enforces it, this just hides the link.
    fetchMe()
      .then((me) => setIsSuperuser(me.is_superuser))
      .catch(() => setIsSuperuser(false));
  }, [authorized]);

  if (loading) {
    return (
      <>
        <Header />
        <PageTitle title="Admin Dashboard" className="mt-[5vh]" />
        <div className="flex items-center justify-center h-[80vh]">
          <p className="font-pixelify text-white">Loading...</p>
        </div>
        <Footer />
      </>
    );
  }

  if (!authorized) {
    return null;
  }

  const pages = isSuperuser
    ? [...ADMIN_PAGES, { to: "/admin/audit-log", label: "Audit Log" }]
    : ADMIN_PAGES;

  return (
    <>
      <Header />
      <PageTitle title="Admin Dashboard" className="mt-[5vh]" />
      <div className="flex items-center justify-center px-4 sm:px-6 pb-8 sm:pb-12">
        <nav
          aria-label="Admin pages"
          className="w-full sm:max-w-[90%] md:max-w-[75%] lg:w-[50vw] lg:max-w-[900px] px-4 sm:px-6 md:px-10 py-8 sm:py-12"
        >
          <ul className="flex flex-col gap-4 sm:gap-6">
            {pages.map((p) => (
              <li key={p.to}>
                <Link to={p.to} className={linkClass}>
                  {p.label}
                </Link>
              </li>
            ))}
            <li>
              <button type="button" onClick={onLogout} className={linkClass}>
                Logout
              </button>
            </li>
          </ul>
        </nav>
      </div>
      <Footer />
    </>
  );
};

export default AdminDashboard;
