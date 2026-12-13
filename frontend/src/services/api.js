const API_BASE_URL = 'http://127.0.0.1:8000/api'; // Update this to your backend API URL

async function request(endpoint, options = {}) {
  const token = localStorage.getItem('citracker_token');

  console.log('Citracker token exists:', !!token);
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers.Authorization = `Token ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return null;
  }

 const responseText = await response.text();

let data = {};

try {
  data = JSON.parse(responseText);
} catch {
  data = { detail: responseText.slice(0, 1000) };
}

if (!response.ok) {
  console.error('API Error:', response.status, data);

  throw new Error(
    data.detail || data.error || `HTTP Error ${response.status}`
  );
}

return data;
}

export const api = {
  // Auth
  login: (credentials) =>
    request('/auth/login/', {
      method: 'POST',
      body: JSON.stringify(credentials),
    }),

  register: (userData) =>
    request('/auth/register/', {
      method: 'POST',
      body: JSON.stringify(userData),
    }),

  // Income CRUD
  getIncomes: () => request('/incomes/'),
  createIncome: (data) =>
    request('/incomes/', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateIncome: (id, data) =>
    request(`/incomes/${id}/`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteIncome: (id) =>
    request(`/incomes/${id}/`, {
      method: 'DELETE',
    }),

  // Expenses CRUD
  getExpenses: () => request('/expenses/'),
  createExpense: (data) =>
    request('/expenses/', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateExpense: (id, data) =>
    request(`/expenses/${id}/`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteExpense: (id) =>
    request(`/expenses/${id}/`, {
      method: 'DELETE',
    }),

  // Savings Rule
  getSavings: () => request('/savings-api/'),
  updateSavings: (data) =>
    request('/savings-api/', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  // Admin Users
  getAdminUsers: () => request('/admin/users/'),
    // Admin Users CRUD
  getAdminUsers: () => request('/admin/users/'),
  createAdminUser: (data) =>
    request('/admin/users/', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getAdminUserDetail: (id) => request(`/admin/users/${id}/`),
  updateAdminUser: (id, data) =>
    request(`/admin/users/${id}/`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteAdminUser: (id) =>
    request(`/admin/users/${id}/`, {
      method: 'DELETE',
    }),

  };

export default api;
