from rest_framework.authentication import SessionAuthentication

class UnsafeSessionAuthentication(SessionAuthentication):
    """
    Custom SessionAuthentication that bypasses CSRF enforcement for REST API endpoints
    and supplies an authenticate_header so that unauthenticated requests return 401 Unauthorized
    rather than 403 Forbidden.
    """
    def enforce_csrf(self, request):
        return  # Bypasses CSRF token validation for cross-origin AJAX

    def authenticate_header(self, request):
        return 'Session'
