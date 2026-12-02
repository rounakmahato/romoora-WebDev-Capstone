import { Routes, Route, Navigate, Link } from "react-router-dom";
import AppLayout from "./components/AppLayout";
import GroupLayout from "./components/GroupLayout";
import Landing from "./pages/Landing";
import { Login, Signup } from "./pages/AuthPages";
import Dashboard from "./pages/Dashboard";
import Groups from "./pages/Groups";
import GroupOverview from "./pages/GroupOverview";
import Expenses from "./pages/Expenses";
import Balances from "./pages/Balances";
import Settlements from "./pages/Settlements";
import Bills from "./pages/Bills";
import Profile from "./pages/Profile";

function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center p-6 text-center">
      <div>
        <p className="font-display text-4xl font-bold">Page not found</p>
        <p className="mt-2 text-muted">That link doesn't lead anywhere.</p>
        <Link to="/" className="mt-4 inline-block font-semibold text-brand-700">Go to Roomora home</Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route element={<AppLayout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/groups" element={<Groups />} />
        <Route path="/groups/:id" element={<GroupLayout />}>
          <Route index element={<GroupOverview />} />
          <Route path="expenses" element={<Expenses />} />
          <Route path="balances" element={<Balances />} />
          <Route path="settlements" element={<Settlements />} />
          <Route path="bills" element={<Bills />} />
        </Route>
        <Route path="/profile" element={<Profile />} />
      </Route>
      <Route path="/home" element={<Navigate to="/" replace />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
