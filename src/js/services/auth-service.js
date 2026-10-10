/**
 * MEN'S CHOICE — Authentication Service
 * Connected to live Django REST Framework backend API.
 */

const API_BASE = '/api';

const authListeners = [];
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

/**
 * Initialize auth status from Django session on startup
 */
export async function checkAuthStatus() {
  try {
    const res = await fetch(`${API_BASE}/auth/profile/`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
    });
    if (res.ok) {
      const data = await res.json();
      if (data.success && data.user) {
        currentSessionUser = {
          id: data.user.id,
          name: data.user.full_name || data.user.username,
          email: data.user.email,
          phone: data.user.profile?.phone || '',
          category: data.user.profile?.preferred_category || 'Jeans',
          is_staff: Boolean(data.user.is_staff),
          is_superuser: Boolean(data.user.is_superuser),
          isLoggedIn: true,
        };
      } else {
        currentSessionUser = null;
      }
    } else {
      currentSessionUser = null;
    }
  } catch (err) {
    console.warn('Backend connection unavailable, using guest state:', err);
    currentSessionUser = null;
  }
  notifyAuthListeners();
  return currentSessionUser;
}

// Auto-check auth on module load
checkAuthStatus();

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

export function isStaffUser() {
  return currentSessionUser !== null && (currentSessionUser.is_staff === true || currentSessionUser.is_superuser === true);
}

/**
 * Login user via Django session API: POST /api/auth/login/
 */
export async function loginUser({ email, password }) {
  const res = await fetch(`${API_BASE}/auth/login/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json();
  if (res.ok && data.success) {
    currentSessionUser = {
      id: data.user.id,
      name: data.user.full_name || data.user.username,
      email: data.user.email,
      phone: data.user.profile?.phone || '',
      category: data.user.profile?.preferred_category || 'Jeans',
      is_staff: Boolean(data.user.is_staff),
      is_superuser: Boolean(data.user.is_superuser),
      isLoggedIn: true,
    };
    notifyAuthListeners();
    return { success: true, user: currentSessionUser };
  } else {
    return {
      success: false,
      message: data.message || (data.errors ? Object.values(data.errors).flat().join(' ') : 'Invalid email or password.'),
    };
  }
}

/**
 * Register new user via Django API: POST /api/auth/register/
 */
export async function registerUser({ name, email, phone, password }) {
  const res = await fetch(`${API_BASE}/auth/register/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ name, email, phone, password }),
  });

  const data = await res.json();
  if (res.ok && data.success) {
    currentSessionUser = {
      id: data.user.id,
      name: data.user.full_name || data.user.username,
      email: data.user.email,
      phone: data.user.profile?.phone || phone,
      category: 'Jeans',
      isLoggedIn: true,
    };
    notifyAuthListeners();
    return { success: true, user: currentSessionUser };
  } else {
    let msg = data.message || 'Registration failed.';
    if (data.errors) {
      const errList = [];
      for (const key in data.errors) {
        errList.push(`${key}: ${data.errors[key].join(', ')}`);
      }
      msg = errList.join('\n');
    }
    return { success: false, message: msg };
  }
}

/**
 * Password reset request via Django API: POST /api/auth/password-reset/
 */
export async function requestPasswordReset(email) {
  const res = await fetch(`${API_BASE}/auth/password-reset/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email }),
  });

  const data = await res.json();
  return {
    success: data.success,
    message: data.message || 'If an account exists with this email, password reset instructions have been sent.',
  };
}

/**
 * Update Profile via Django API: PATCH /api/auth/profile/
 */
export async function updateProfile(updatedFields) {
  const res = await fetch(`${API_BASE}/auth/profile/`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(updatedFields),
  });

  const data = await res.json();
  if (res.ok && data.success) {
    currentSessionUser = {
      ...currentSessionUser,
      name: data.user.full_name || data.user.username,
      email: data.user.email,
      phone: data.user.profile?.phone || currentSessionUser.phone,
      category: data.user.profile?.preferred_category || currentSessionUser.category,
    };
    notifyAuthListeners();
    return { success: true, user: currentSessionUser };
  } else {
    return { success: false, message: data.message || 'Failed to update profile.' };
  }
}

/**
 * Change Password via Django API: POST /api/auth/change-password/
 */
export async function changePassword({ currentPassword, newPassword }) {
  const res = await fetch(`${API_BASE}/auth/change-password/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      old_password: currentPassword,
      new_password: newPassword,
    }),
  });

  const data = await res.json();
  if (res.ok && data.success) {
    return { success: true, message: data.message || 'Password changed successfully.' };
  } else {
    let msg = data.message || 'Failed to update password.';
    if (data.errors) {
      const errs = [];
      for (const k in data.errors) {
        errs.push(Array.isArray(data.errors[k]) ? data.errors[k].join(' ') : data.errors[k]);
      }
      if (errs.length > 0) msg = errs.join(' ');
    }
    return { success: false, message: msg };
  }
}

/**
 * Logout via Django API: POST /api/auth/logout/
 */
export async function logoutUser() {
  try {
    await fetch(`${API_BASE}/auth/logout/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
    });
  } catch (e) {
    console.error('Logout request error:', e);
  }
  currentSessionUser = null;
  notifyAuthListeners();
  return { success: true };
}
