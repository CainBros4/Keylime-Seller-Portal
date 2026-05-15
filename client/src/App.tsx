import { Switch, Route, Redirect } from "wouter";
import { useAuth } from "./lib/auth";

import Landing from "./pages/landing";
import Login from "./pages/login";
import Signup from "./pages/signup";
import AcceptInvite from "./pages/accept-invite";
import Dashboard from "./pages/dashboard";
import NewListing from "./pages/new-listing";
import ListingShell from "./pages/listing-shell";
import RolodexPage from "./pages/rolodex";

function RouteIfAuth({ component: Component }: { component: React.ComponentType }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Redirect to="/login" />;
  return <Component />;
}

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-sm text-[var(--ink-soft)]/60 animate-pulse">Loading…</div>
    </div>
  );
}

export default function App() {
  const { user, loading } = useAuth();

  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/signup" component={Signup} />
      <Route path="/invite/:token" component={AcceptInvite} />

      <Route path="/">
        {() => {
          if (loading) return <LoadingScreen />;
          if (user) return <Dashboard />;
          return <Landing />;
        }}
      </Route>

      <Route path="/dashboard">
        <RouteIfAuth component={Dashboard} />
      </Route>

      <Route path="/new-listing">
        <RouteIfAuth component={NewListing} />
      </Route>

      <Route path="/rolodex">
        <RouteIfAuth component={RolodexPage} />
      </Route>

      <Route path="/listings/:id">
        <RouteIfAuth component={ListingShell} />
      </Route>

      <Route path="/listings/:id/:section">
        <RouteIfAuth component={ListingShell} />
      </Route>

      <Route>
        <NotFound />
      </Route>
    </Switch>
  );
}

function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3">
      <div className="display text-3xl">Page not found</div>
      <a href="/" className="text-sm underline">
        Back home
      </a>
    </div>
  );
}
