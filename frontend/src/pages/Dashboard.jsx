import { useState } from 'react';
import { Link } from 'react-router-dom';

export default function Dashboard({
  user,
  actualSaved = 0,
  savingsRule = '80/20',
  monthlyTargetAmount = 0,
  allIncomes = [],
  allExpenses = [],
}) {
  const [txFilter, setTxFilter] = useState('all'); // 'all' | 'Income' | 'Expense'

  const safeIncomes = Array.isArray(allIncomes) ? allIncomes : [];
  const safeExpenses = Array.isArray(allExpenses) ? allExpenses : [];

  const totalIncome = safeIncomes.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const totalExpenses = safeExpenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const saved = Number(actualSaved || 0);
  const targetSavings =
    savingsRule === 'custom' ? Number(monthlyTargetAmount || 0) : totalIncome * 0.2;
  const availableBalance = totalIncome - totalExpenses - saved;

  const savedBelowTarget = saved < targetSavings;
  const savingsRateOfIncome =
    totalIncome > 0 ? ((saved / totalIncome) * 100).toFixed(1) : 0;

  // Find highest expense category for the KPI subtext
  const categoryTotals = safeExpenses.reduce((acc, item) => {
    const cat = item.expense_type || item.category || 'Others';
    acc[cat] = (acc[cat] || 0) + Number(item.amount || 0);
    return acc;
  }, {});
  const sortedCategories = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
  const topCategory = sortedCategories.length > 0 ? sortedCategories[0] : null;

  // Combine Income & Expenses into one unified Transactions feed
  const combinedTransactions = [
    ...safeIncomes.map((inc) => ({
      id: `inc-${inc.id}`,
      type: 'Income',
      date: inc.date_received || '',
      title: inc.occupation,
      subtitle: inc.source,
      payment_mode: inc.payment_mode || 'M-Pesa',
      amount: Number(inc.amount || 0),
    })),
    ...safeExpenses.map((exp) => ({
      id: `exp-${exp.id}`,
      type: 'Expense',
      date: exp.date_spent || exp.date || '',
      title: exp.expense_type || exp.category || 'Expense',
      subtitle: exp.description,
      payment_mode: exp.payment_mode || 'M-Pesa',
      amount: Number(exp.amount || 0),
    })),
  ]
    .filter((tx) => txFilter === 'all' || tx.type === txFilter)
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  let motivationMessage =
    'Log your first income entry so Citracker can calculate your savings target!';
  if (totalIncome > 0 && savedBelowTarget) {
    const diff = targetSavings - saved;
    motivationMessage = `Heads up! This month you saved KES ${diff.toLocaleString()} lower than your ${savingsRule} target. Try trimming small daily wants to catch up!`;
  } else if (totalIncome > 0) {
    motivationMessage = `Awesome discipline! You met your ${savingsRule} savings target of KES ${targetSavings.toLocaleString()}!`;
  }

  return (
    <div>
      {/* Header & Quick Action Buttons */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h2 className="fw-bold mb-0">Dashboard</h2>
          <p className="text-muted small mb-0">
            Welcome back, <strong>{user?.username}</strong> — live KES financial overview
          </p>
        </div>
        <div className="d-flex gap-2">
          <Link to="/income/add" className="btn btn-emerald fw-semibold">
            + Add Income
          </Link>
          <Link to="/expenses/add" className="btn btn-dark fw-semibold">
            + Add Expense
          </Link>
          {user?.is_staff && (
            <Link to="/admin-users" className="btn btn-outline-primary fw-semibold">
              + Add User
            </Link>
          )}
        </div>
      </div>

      {/* Dynamic Motivation Alert */}
      <div
        className={`alert ${
          savedBelowTarget && totalIncome > 0 ? 'alert-warning' : 'alert-success'
        } border-0 shadow-sm d-flex justify-content-between align-items-center mb-4`}
      >
        <div>
          <strong>Motivation Coach ({savingsRule}):</strong> {motivationMessage}
        </div>
        <Link to="/savings" className="btn btn-sm btn-dark ms-3">
          Adjust Rule
        </Link>
      </div>

      {/* 4 KPI Cards */}
      <div className="row g-3 mb-4">
        <div className="col-md-3">
          <div className="card border-0 shadow-sm p-3 h-100">
            <div className="text-muted small fw-semibold">TOTAL INCOME</div>
            <div className="fs-4 fw-bold text-emerald mt-1">
              KES {totalIncome.toLocaleString()}
            </div>
            <div className="small text-muted mt-1">{safeIncomes.length} total entries</div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card border-0 shadow-sm p-3 h-100">
            <div className="text-muted small fw-semibold">TOTAL EXPENSES</div>
            <div className="fs-4 fw-bold text-danger mt-1">
              KES {totalExpenses.toLocaleString()}
            </div>
            <div className="small text-muted mt-1">
              {topCategory ? `Top: ${topCategory[0]}` : 'No spending yet'}
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card border-0 shadow-sm p-3 h-100">
            <div className="text-muted small fw-semibold">ACTUAL SAVED</div>
            <div className="fs-4 fw-bold text-primary mt-1">
              KES {saved.toLocaleString()}
            </div>
            <div className="small text-muted mt-1">Savings Rate: {savingsRateOfIncome}%</div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card border-0 shadow-sm p-3 h-100">
            <div className="text-muted small fw-semibold">AVAILABLE BALANCE</div>
            <div className="fs-4 fw-bold text-dark mt-1">
              KES {availableBalance.toLocaleString()}
            </div>
            <div className="small text-muted mt-1">After expenses &amp; savings</div>
          </div>
        </div>
      </div>

      {/* Unified Recent Transactions Table */}
      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <h6 className="fw-bold mb-0">Recent Transactions</h6>
            <small className="text-muted">All money in and money out with mode of payment</small>
          </div>

          <div className="btn-group btn-group-sm">
            {['all', 'Income', 'Expense'].map((type) => (
              <button
                key={type}
                type="button"
                className={`btn ${txFilter === type ? 'btn-dark' : 'btn-outline-secondary'}`}
                onClick={() => setTxFilter(type)}
              >
                {type === 'all' ? 'All' : type}
              </button>
            ))}
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Category / Occupation</th>
                <th>Description / Source</th>
                <th>Mode of Payment</th>
                <th className="text-end">Amount (KES)</th>
              </tr>
            </thead>
            <tbody>
              {combinedTransactions.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center text-muted py-4">
                    No transactions recorded yet. Add an income or expense to see your activity here.
                  </td>
                </tr>
              ) : (
                combinedTransactions.slice(0, 12).map((tx) => (
                  <tr key={tx.id}>
                    <td className="small text-muted">{tx.date}</td>
                    <td>
                      <span
                        className={`badge ${
                          tx.type === 'Income'
                            ? 'bg-success bg-opacity-10 text-success'
                            : 'bg-danger bg-opacity-10 text-danger'
                        }`}
                      >
                        {tx.type}
                      </span>
                    </td>
                    <td className="fw-semibold">{tx.title}</td>
                    <td className="text-muted small">{tx.subtitle}</td>
                    <td>
                      <span className="badge bg-light text-dark border">
                        {tx.payment_mode}
                      </span>
                    </td>
                    <td
                      className={`text-end fw-bold ${
                        tx.type === 'Income' ? 'text-emerald' : 'text-danger'
                      }`}
                    >
                      {tx.type === 'Income' ? '+' : '-'} KES {tx.amount.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
