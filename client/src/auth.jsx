import { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken } from './api';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken());

  useEffect(() => {
    if (!getToken()) return;
    api('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false));
  }, []);

  const signIn = ({ token, user }) => {
    localStorage.setItem('token', token);
    setUser(user);
  };
  const signOut = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('cart');
    setUser(null);
  };

  return <AuthCtx.Provider value={{ user, loading, signIn, signOut }}>{children}</AuthCtx.Provider>;
}
