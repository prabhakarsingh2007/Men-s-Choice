from rest_framework.authentication import SessionAuthentication

class UnsafeSessionAuthentication(SessionAuthentication):
    """
    Custom SessionAuthentication that bypasses CSRF enforcement for REST API endpoints.
    Allows seamless frontend fetch() calls using credentials: 'include'.
    """
    def enforce_csrf(self, request):
        return  # Bypasses CSRF token validation for cross-origin AJAX
