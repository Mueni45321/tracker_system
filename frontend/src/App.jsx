import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Income from './pages/Income';
import Expenses from './pages/Expenses';
import Savings from './pages/Savings';
import Profile from './pages/Profile';
import AdminUsers from './pages/AdminUsers';
import api from './services/api';

function getSavedUser() {
  try {
    const raw = localStorage.getItem('citracker_user');
    const token = localStorage.getItem('citracker_token');
    if (!raw || !token) {
      localStorage.removeItem('citracker_user');
      localStorage.removeItem('citracker_token');
      return null;
    }
    return JSON.parse(raw);
  } catch {
    localStorage.clear();
    return null;
  }
}

export default function App() {
  const [user, setUser] = useState(getSavedUser);
  const [incomes, setIncomes] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [savings, setSavings] = useState({
    rule_type: '80/20',
    monthly_target_amount: 0,
    amount_saved: 0,
  });

  const loadFinancialData = async () => {
    try {
      const [incData, expData, savData] = await Promise.all([
        api.getIncomes().catch(() => []),
        api.getExpenses().catch(() => []),
        api.getSavings().catch(() => null),
      ]);
      setIncomes(Array.isArray(incData) ? incData : []);
      setExpenses(Array.isArray(expData) ? expData : []);
      if (savData && typeof savData === 'object') {
        setSavings({
          rule_type: savData.rule_type || '80/20',
          monthly_target_amount: Number(savData.monthly_target_amount || 0),
          amount_saved: Number(savData.amount_saved || 0),
        });
      }
    } catch (err) {
      console.error('Failed to load Citracker data:', err);
    }
  };

  useEffect(() => {
    if (user && localStorage.getItem('citracker_token')) {
      loadFinancialData();
    }
  }, [user]);

  const handleLogin = (userData) => {
    if (userData) {
      localStorage.setItem('citracker_user', JSON.stringify(userData));
      setUser(userData);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('citracker_user');
    localStorage.removeItem('citracker_token');
    setUser(null);
    setIncomes([]);
    setExpenses([]);
  };

  const safeIncomes = Array.isArray(incomes) ? incomes : [];
  const safeExpenses = Array.isArray(expenses) ? expenses : [];

  const totalIncome = safeIncomes.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const actualSaved = Number(savings.amount_saved || 0);

  return (
    <BrowserRouter>
      {!user ? (
        <Routes>
          <Route path="/login" element={<Login onLogin={handleLogin} />} />
          <Route path="/register" element={<Register onLogin={handleLogin} />} />
          <Route path="*" element={<Navigate to="/login" />} />
        </Routes>
      ) : (
        <div className="min-vh-100 d-flex flex-column">
          <Sidebar user={user} onLogout={handleLogout} />
          <main className="container-xl flex-grow-1 py-4 px-3 px-md-4">
            <Routes>
              <Route
                path="/home"
                element={
                  <Dashboard
                    user={user}
                    actualSaved={actualSaved}
                    savingsRule={savings.rule_type || '80/20'}
                    monthlyTargetAmount={savings.monthly_target_amount || 0}
                    allIncomes={safeIncomes}
                    allExpenses={safeExpenses}
                  />
                }
              />
              <Route
                path="/income/*"
                element={<Income items={safeIncomes} onRefresh={loadFinancialData} />}
              />
              <Route
                path="/expenses/*"
                element={<Expenses items={safeExpenses} onRefresh={loadFinancialData} />}
              />
              <Route
                path="/savings"
                element={
                  <Savings
                    totalIncome={totalIncome}
                    savings={savings}
                    onRefresh={loadFinancialData}
                  />
                }
              />
              <Route path="/profile" element={<Profile user={user} />} />
              <Route
                path="/admin-users/*"
                element={user?.is_staff ? <AdminUsers /> : <Navigate to="/home" />}
              />
              <Route path="*" element={<Navigate to="/home" />} />
            </Routes>
          </main>
        </div>
      )}
    </BrowserRouter>
  );
}
