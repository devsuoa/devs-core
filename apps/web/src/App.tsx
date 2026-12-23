import { Routes, Route, useLocation, useNavigate } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
import { registerNavigator } from "./lib/pageNotFoundController";
import { getAnalytics } from "./lib/posthog";
import { isAdminPage } from "./lib/analyticsPrivacy";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import CookieDisclaimer from "./components/CookiesDisclaimer";
// Most visits start here, so it comes with the first download.
import Landing from "./pages/Landing";
// import Construction from "./pages/Construction";
const Links = lazy(() => import("./pages/Links"));
const AdminLogin = lazy(() => import("./pages/admin/AdminLogin"));
const AdminResetPassword = lazy(() => import("./pages/admin/AdminResetPassword"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const MarketingPortal = lazy(() => import("./pages/admin/MarketingPortal"));
const ManageLinks = lazy(() => import("./pages/admin/ManageLinks"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const TermsAndConditions = lazy(() => import("./pages/TermsAndConditions"));
const PageNotFound = lazy(() => import("./pages/PageNotFound"));
const Signup = lazy(() => import("./pages/Signup"));
const Home = lazy(() => import("./pages/Home"));
const Events = lazy(() => import("./pages/Events"));
const ManageEvents = lazy(() => import("./pages/admin/ManageEvents"));
const Sponsors = lazy(() => import("./pages/Sponsors"));
const Team = lazy(() => import("./pages/Team"));
const Pb = lazy(() => import("./pages/hidden/Pb"));
const KartikGlazer = lazy(() => import("./pages/hidden/KartikGlazer"));
const Contact = lazy(() => import("./pages/Contact"));
const MemberRegistry = lazy(() => import("./pages/admin/MemberRegistry"));
const About = lazy(() => import("./pages/About"));
const EventsDashboard = lazy(() => import("./pages/admin/EventsDashboard"));
const TaskTracker = lazy(() => import("./pages/admin/TaskTracker"));
const QRCode = lazy(() => import("./pages/QRCode"));
const AdminCMSAuditLog = lazy(() => import("./pages/admin/AdminCMSAuditLog"));
const EventTodo = lazy(() => import("./pages/admin/EventTodo"));
const Wrapped = lazy(() => import("./pages/Wrapped"));

function PageViewTracker() {
  const location = useLocation();

  useEffect(() => {
    // Links like /team#tech go to that part of the page; everything else starts at the top.
    const target =
      location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
    const posthog = getAnalytics();
    if (posthog) {
      posthog.set_config({ disable_session_recording: isAdminPage() });
      posthog.capture("$pageview", {
        $current_url: window.location.href,
        $pathname: location.pathname,
      });
    }
  }, [location]);

  return null;
}

function App() {
  const navigate = useNavigate();

  useEffect(() => {
    registerNavigator(navigate);
  }, [navigate]);

  return (
    <>
      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="dark"
        style={{ zIndex: 100000 }}
      />
      <CookieDisclaimer />
      <main className="min-h-screen flex flex-col">
        {/* Each page downloads when first opened. The tracker sits inside so it runs once the
            page is on screen, in time to scroll to a #section on it. */}
        <Suspense fallback={null}>
          <PageViewTracker />
          <Routes>
            {/* Main pages */}
            <Route path="/" element={<Landing />} />
            <Route path="/home" element={<Home />} />
            <Route path="/join" element={<Signup />} />
            <Route path="/links" element={<Links />} />
            <Route path="/events" element={<Events />} />
            <Route path="/team" element={<Team />} />
            <Route path="/landing" element={<Landing />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/about" element={<About />} />
            <Route path="/sponsors" element={<Sponsors />} />
            <Route path="/wrapped" element={<Wrapped />} />

            {/* Admin pages */}
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin/reset-password" element={<AdminResetPassword />} />
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
            <Route path="/admin/marketing-request" element={<MarketingPortal />} />
            <Route path="/admin/manage-links" element={<ManageLinks />} />
            <Route path="/admin/manage-events" element={<ManageEvents />} />
            <Route path="/admin/members" element={<MemberRegistry />} />
            <Route path="/admin/tasks" element={<TaskTracker />} />
            <Route path="/admin/event-attendees" element={<EventsDashboard />} />
            <Route path="/admin/audit-log" element={<AdminCMSAuditLog />} />
            <Route path="/admin/event-todo" element={<EventTodo />} />
            <Route path="/admin/*" element={<AdminDashboard />} />

            {/* Utility pages */}
            <Route path="/qr-code" element={<QRCode />} />
            <Route path="/privacy-policy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<TermsAndConditions />} />
            <Route path="/404" element={<PageNotFound />} />

            {/* Hidden pages for jokes & glazing */}
            <Route path="/p/b/6/7" element={<Pb />} />
            <Route path="/p/kartik" element={<KartikGlazer />} />

            <Route path="*" element={<PageNotFound />} />
          </Routes>
        </Suspense>
      </main>
    </>
  );
}

export default App;
