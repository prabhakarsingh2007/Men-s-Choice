/**
 * MEN'S CHOICE — Decoupled Authentication Service
 * Integration-ready service layer for Django REST authentication.
 * 
 * Note: Real secure authentication requires Django backend connection
 * (Session Cookies / JWT Tokens). Passwords and tokens are NEVER stored in localStorage.
 */

const authListeners = [];

// Session user state (defaults to null for unauthenticated state)
let currentSessionUser = null;

function notifyAuthListeners() {
  authListeners.forEach(cb => {
    try {
      cb(currentSessionUser);
    } catch (e) {
      console.error('Error in auth listener:', e);
    }
  });
}

export function onAuthChange(callback) {
  if (typeof callback === 'function') {
    authListeners.push(callback);
    callback(currentSessionUser);
  }
}

export function getCurrentUser() {
  return currentSessionUser;
}

export function isAuthenticated() {
  return currentSessionUser !== null && currentSessionUser.isLoggedIn === true;
}

/**
 * Login integration point (Future endpoint: POST /api/auth/login/)
 */
export async function loginUser({ email, password, remember }) {
  if (!email || !password) {
    throw new Error('Email and password are required.');
  }

  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 500));

  // Generates clean demo user object
  currentSessionUser = {
    id: 'mc-usr-' + Math.floor(100000 + Math.random() * 900000),
    name: email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
    email: email,
    phone: '+91 98765 43210',
    category: 'Jeans',
    isLoggedIn: true,
    createdAt: new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
  };

  notifyAuthListeners();
  return { success: true, user: currentSessionUser };
}

/**
 * Register integration point (Future endpoint: POST /api/auth/register/)
 */
export async function registerUser({ name, email, phone, password }) {
  if (!name || !email || !phone || !password) {
    throw new Error('All registration fields are required.');
  }

  await new Promise(resolve => setTimeout(resolve, 600));

  currentSessionUser = {
    id: 'mc-usr-' + Math.floor(100000 + Math.random() * 900000),
    name,
    email,
    phone,
    category: 'Jeans',
    isLoggedIn: true,
    createdAt: new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
  };

  notifyAuthListeners();
  return { success: true, user: currentSessionUser };
}

/**
 * Password Reset request (Future endpoint: POST /api/auth/password-reset/)
 */
export async function requestPasswordReset(email) {
  if (!email) throw new Error('Email address is required.');
  await new Promise(resolve => setTimeout(resolve, 500));
  return {
    success: true,
    message: 'Password reset request submitted. When Django backend integration is complete, a reset token email will be dispatched.'
  };
}

/**
 * Profile update (Future endpoint: PATCH /api/auth/profile/)
 */
export async function updateProfile(updatedFields) {
  await new Promise(resolve => setTimeout(resolve, 400));
  if (!currentSessionUser) throw new Error('No active user session.');

  currentSessionUser = {
    ...currentSessionUser,
    ...updatedFields
  };

  notifyAuthListeners();
  return { success: true, user: currentSessionUser };
}

/**
 * Change Password (Future endpoint: POST /api/auth/password-change/)
 */
export async function changePassword({ currentPassword, newPassword }) {
  if (!currentPassword || !newPassword) {
    throw new Error('Current and new password are required.');
  }
  await new Promise(resolve => setTimeout(resolve, 500));
  return {
    success: true,
    message: 'Password update requested. Requires Django backend for secure password hashing and session re-authentication.'
  };
}

/**
 * Logout integration point (Future endpoint: POST /api/auth/logout/)
 */
export async function logoutUser() {
  await new Promise(resolve => setTimeout(resolve, 300));
  currentSessionUser = null;
  notifyAuthListeners();
  return { success: true };
}
