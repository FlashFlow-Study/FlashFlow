import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
// Add page imports here
import Home from './pages/Home';
import CreateDeck from './pages/CreateDeck';
import DeckDetail from './pages/DeckDetail';
import Study from './pages/Study';
import Account from './pages/Account';
import AccountStanding from './pages/AccountStanding';
import About from './pages/About';
import Contact from './pages/Contact';
import Status from './pages/Status';
import EditDeck from './pages/EditDeck';
import Search from './pages/Search';
import ImportSet from './pages/ImportSet';
import Mocks from './pages/Mocks';
import Discover from './pages/Discover';
import MyDecks from './pages/MyDecks';
import Classrooms from './pages/Classrooms';
import ClassroomDetail from './pages/ClassroomDetail';
import Groups from './pages/Groups';
import GroupDetail from './pages/GroupDetail';
import Join from './pages/Join';
import LiveJoin from './pages/LiveJoin';
import LiveCreate from './pages/LiveCreate';
import LiveHost from './pages/LiveHost';
import LivePlay from './pages/LivePlay';
import CreateAssignment from './pages/CreateAssignment';
import Profile from './pages/Profile';
import Creator from './pages/Creator';
import AdminDataPrivacy from './pages/AdminDataPrivacy';
import AdminVerify from './pages/AdminVerify';
import Verify from './pages/Verify';
import TeacherDashboard from './pages/TeacherDashboard';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import Admin from './pages/Admin';
import AdminBanland from './pages/AdminBanland';
import Blog from './pages/Blog';
import BlogPost from './pages/BlogPost';
import AdminBlog from './pages/AdminBlog';
import AdminModeration from './pages/AdminModeration';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import OAuthConsent from './pages/OAuthConsent';
import Maintenance from './pages/Maintenance';
import ExamPractice from './pages/ExamPractice';
import Progress from './pages/Progress';
import Review from './pages/Review';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppLayout from '@/components/AppLayout';
import BannedScreen from '@/components/BannedScreen';
import BlogSite from '@/components/BlogSite';
import { isBlogHost } from '@/lib/blogHost';
import PlannedDowntimeBanner from '@/components/PlannedDowntimeBanner';

const MAINTENANCE_BYPASS = new Set([
  '/maintenance', '/admin', '/admin/verify', '/admin/data-privacy',
  '/oauth-consent', '/oauth/consent', '/terms', '/privacy', '/status'
]);

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin, ban, user } = useAuth();
  const location = useLocation();
  const [maintenanceRecord, setMaintenanceRecord] = useState(null);
  // The mocks subdomain serves the mock-exam hub directly at its root.
  const mocksHost =
    typeof window !== "undefined" && window.location.hostname.startsWith("mocks.");

  // Read the maintenance record on load and every few minutes after. The entity
  // is public-read so this works while signed out. A missing record or a fetch
  // error fails open (maintenance stays false) so a glitch can never lock
  // everyone out.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const items = await base44.entities.MaintenanceMode.list(undefined, 1);
        const rec = Array.isArray(items) ? items[0] : null;
        if (!cancelled) setMaintenanceRecord(rec || null);
      } catch {
        if (!cancelled) setMaintenanceRecord(null);
      }
    };
    load();
    // Also picks up a downtime banner an admin schedules while people browse.
    const timer = setInterval(load, 5 * 60 * 1000);
    return () => { cancelled = true; clearInterval(timer); };
  }, []);

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Block banned users from using the app.
  if (ban) return <BannedScreen ban={ban} />;

  // Maintenance gate: when enabled, every path except the bypass list shows the
  // maintenance page. Admins always bypass so the owner can get in to switch it
  // off. This is an in-app gate (not a redirect) so search ranking is unaffected.
  const bypassed =
    MAINTENANCE_BYPASS.has(location.pathname) || location.pathname.startsWith('/oauth');
  const isAdmin = user?.role === 'admin';
  const maintenance = maintenanceRecord?.enabled ? maintenanceRecord : false;
  if (maintenance && !bypassed && !isAdmin) {
    return <Maintenance record={maintenance} />;
  }

  // Render the main app
  return (
    <>
      <PlannedDowntimeBanner record={maintenanceRecord} />
      <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/maintenance" element={<Maintenance />} />
      <Route path="/oauth/consent" element={<OAuthConsent />} />
      <Route element={<AppLayout />}>
        <Route path="/" element={mocksHost ? <Mocks /> : <Home />} />
        <Route path="/mocks" element={<Mocks />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/status" element={<Status />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/search" element={<Search />} />
        <Route path="/import" element={<ImportSet />} />
        <Route path="/live" element={<LiveJoin />} />
        <Route path="/deck/:id" element={<DeckDetail />} />
        <Route path="/profile/:userId" element={<Profile />} />
        <Route path="/creator/:userId" element={<Creator />} />
        <Route path="/blog" element={<Blog />} />
        <Route path="/blog/:id" element={<BlogPost />} />
        <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
          <Route path="/create" element={<CreateDeck />} />
          <Route path="/edit/:id" element={<EditDeck />} />
          <Route path="/my-decks" element={<MyDecks />} />
          <Route path="/discover" element={<Discover />} />
          <Route path="/classrooms" element={<Classrooms />} />
          <Route path="/classroom/:id" element={<ClassroomDetail />} />
          <Route path="/groups" element={<Groups />} />
          <Route path="/group/:id" element={<GroupDetail />} />
          <Route path="/join" element={<Join />} />
          <Route path="/live/create" element={<LiveCreate />} />
          <Route path="/assign/:classroomId" element={<CreateAssignment />} />
          <Route path="/exam/:deckId" element={<ExamPractice />} />
          <Route path="/account" element={<Account />} />
          <Route path="/progress" element={<Progress />} />
          <Route path="/standing" element={<AccountStanding />} />
          <Route path="/verify" element={<Verify />} />
          <Route path="/admin/data-privacy" element={<AdminDataPrivacy />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/banland" element={<AdminBanland />} />
          <Route path="/admin/blog" element={<AdminBlog />} />
          <Route path="/admin/moderation" element={<AdminModeration />} />
          <Route path="/admin/verify" element={<AdminVerify />} />
          <Route path="/teacher" element={<TeacherDashboard />} />
          </Route>
      </Route>
      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route path="/live/host/:gameId" element={<LiveHost />} />
        <Route path="/review" element={<Review />} />
      </Route>
      <Route path="/live/play/:gameId/:playerId" element={<LivePlay />} />
      <Route path="/study/:id/:mode" element={<Study />} />
      <Route path="*" element={<PageNotFound />} />
      </Routes>
    </>
  );
};


function App() {
  // Host-based routing: the blog subdomain serves the blog (BlogSite), the
  // main domain serves the full app (AuthenticatedApp). Logged once so the
  // branch can be verified in the browser console on the live subdomain.
  const blogHost = isBlogHost();
  if (typeof window !== "undefined") {
    // eslint-disable-next-line no-console
    console.info("[FlashFlow routing]", window.location.hostname, "→", blogHost ? "BlogSite" : "AuthenticatedApp");
  }

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          {blogHost ? <BlogSite /> : <AuthenticatedApp />}
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App