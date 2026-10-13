"""
MEN'S CHOICE — API Rate Limiting & Throttling (Phase 2J)

Provides endpoint-specific and global rate limiters to protect
against credential stuffing, brute-force attacks, and API abuse.
"""
from rest_framework.throttling import SimpleRateThrottle, AnonRateThrottle, UserRateThrottle


class BurstRateThrottle(AnonRateThrottle):
    """
    Default anonymous rate throttle.
    Scope: 'anon' (default: 60 requests/minute)
    """
    scope = 'anon'


class UserBurstRateThrottle(UserRateThrottle):
    """
    Default authenticated user rate throttle.
    Scope: 'user' (default: 120 requests/minute)
    """
    scope = 'user'


class LoginRateThrottle(SimpleRateThrottle):
    """
    Strict rate throttle for login attempts to prevent credential stuffing and brute force.
    Scope: 'login' (default: 5 requests/minute)
    Identifies client by IP address.
    """
    scope = 'login'

    def get_cache_key(self, request, view):
        return self.cache_format % {
            'scope': self.scope,
            'ident': self.get_ident(request)
        }


class PasswordResetRateThrottle(SimpleRateThrottle):
    """
    Strict rate throttle for password reset requests to prevent email spamming and enumeration.
    Scope: 'password_reset' (default: 5 requests/minute)
    Identifies client by IP address.
    """
    scope = 'password_reset'

    def get_cache_key(self, request, view):
        return self.cache_format % {
            'scope': self.scope,
            'ident': self.get_ident(request)
        }


class RegisterRateThrottle(SimpleRateThrottle):
    """
    Rate throttle for user registration to prevent automated bulk account creation.
    Scope: 'register' (default: 10 requests/minute)
    Identifies client by IP address.
    """
    scope = 'register'

    def get_cache_key(self, request, view):
        return self.cache_format % {
            'scope': self.scope,
            'ident': self.get_ident(request)
        }
