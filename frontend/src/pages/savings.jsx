
import { useState, useEffect } from 'react';
import api from '../services/api';

export default function Savings({ totalIncome = 0, savings, onRefresh }) {
  const [ruleType, setRuleType] = useState(savings?.rule_type || '80/20');
  const [customAmount, setCustomAmount] = useState(savings?.monthly_target_amount || 0);
  const [amountSaved, setAmountSaved] = useState(savings?.amount_saved || 0);
  const [savedBanner, setSavedBanner] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (savings) {
      setRuleType(savings.rule_type || '80/20');
      setCustomAmount(savings.monthly_target_amount || 0);
      setAmountSaved(savings.amount_saved || 0);
    }
  }, [savings]);

  const target =
    ruleType === 'custom'
      ? Number(customAmount)
      : totalIncome * 0.2;

  const percent =
    target > 0
      ? Math.min((Number(amountSaved) / target) * 100, 100)
      : 0;

  const belowTarget = Number(amountSaved) < target;
const handleSubmit = async (e) => {
  e.preventDefault();

  try {
    await api.updateSavings({
      rule_type: ruleType,
      monthly_target_amount: Number(customAmount),
      amount_saved: Number(amountSaved),
    });

    if (onRefresh) {
      await onRefresh();
    }

    setSavedBanner(true);
  } catch (error) {
    console.error('Savings update failed:', error);
    alert(error.message || 'Failed to save savings.');
  }
};

  return (
    <div>
      <h2 className="fw-bold mb-1">Savings Rules & Goals</h2>
      <p className="text-muted small mb-4">
        Choose your rule and update your savings goals.
      </p>

      {error && <div className="alert alert-danger">{error}</div>}

      {savedBanner && (
        <div className="alert alert-success">
          Savings successfully saved!
        </div>
      )}

      {totalIncome > 0 && (
        <div className={`alert ${belowTarget ? 'alert-warning' : 'alert-success'}`}>
          <strong>Motivation Coach:</strong>{' '}
          {belowTarget
            ? `You are KES ${(target - Number(amountSaved)).toLocaleString()} below your savings target.`
            : `Great job! You have met your savings target.`}
        </div>
      )}

      <div className="card border-0 shadow-sm p-4" style={{ maxWidth: '580px' }}>
        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label fw-semibold">Allocation Rule</label>
            <select
              className="form-select"
              value={ruleType}
              onChange={(e) => setRuleType(e.target.value)}
            >
              <option value="80/20">80/20 Rule</option>
              <option value="70/20">70/20 Rule</option>
              <option value="60/30/20">60/30/20 Rule</option>
              <option value="custom">Custom Amount</option>
            </select>
          </div>

          {ruleType === 'custom' && (
            <div className="mb-3">
              <label className="form-label fw-semibold">
                Custom Target Savings (KES)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                className="form-control"
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                required
              />
            </div>
          )}

          <div className="mb-4">
            <label className="form-label fw-semibold">
              Amount Saved So Far (KES)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              className="form-control"
              value={amountSaved}
              onChange={(e) => setAmountSaved(e.target.value)}
              required
            />
          </div>

          <div className="progress mb-2" style={{ height: '12px' }}>
            <div
              className="progress-bar bg-success"
              style={{ width: `${percent}%` }}
            />
          </div>

          <div className="small text-muted mb-4">
            Saved KES {Number(amountSaved).toLocaleString()} of KES{' '}
            {target.toLocaleString()} ({Math.round(percent)}%)
          </div>

          <button
            type="submit"
            className="btn btn-emerald fw-semibold"
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save & Update Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}
