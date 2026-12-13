import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { useCart } from './cart.jsx';
import { AdminLogin, ForgotPassword, Login, Register, ResetPassword, VerifyEmail } from './pages/Auth.jsx';
import { Builder, Dashboard, Summary } from './pages/Shop.jsx';
import { AdminInventory, AdminOrders } from './pages/Admin.jsx';

function Protected({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="center muted">Loading…</p>;
  if (!user) return <Navigate to={role === 'admin' ? '/admin/login' : '/login'} replace />;
  if (user.role !== role) return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />;
  return children;
}

function Nav() {
  const { user, signOut } = useAuth();
  const { count } = useCart();
  const nav = useNavigate();
  if (!user) return null;
  const out = () => {
    const wasAdmin = user.role === 'admin';
    signOut();
    nav(wasAdmin ? '/admin/login' : '/login');
  };
  return (
    <header className="nav">
      <Link to={user.role === 'admin' ? '/admin' : '/'} className="brand">🍕 Pizza Palace{user.role === 'admin' && ' · Admin'}</Link>
      <nav>
        {user.role === 'admin' ? (
          <>
            <Link to="/admin">Inventory</Link>
            <Link to="/admin/orders">Orders</Link>
          </>
        ) : (
          <>
            <Link to="/">Menu</Link>
            <Link to="/builder">Build your own</Link>
            <Link to="/summary">Cart ({count})</Link>
          </>
        )}
        <button className="link" onClick={out}>Logout</button>
      </nav>
    </header>
  );
}

export default function App() {
  return (
    <>
      <Nav />
      <main className="container">
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          {/* Admin login is a separate URL, not linked from any user page */}
          <Route path="/admin/login" element={<AdminLogin />} />

          <Route path="/" element={<Protected role="user"><Dashboard /></Protected>} />
          <Route path="/builder" element={<Protected role="user"><Builder /></Protected>} />
          <Route path="/summary" element={<Protected role="user"><Summary /></Protected>} />

          <Route path="/admin" element={<Protected role="admin"><AdminInventory /></Protected>} />
          <Route path="/admin/orders" element={<Protected role="admin"><AdminOrders /></Protected>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
