from rest_framework.authentication import SessionAuthentication

class SafeSessionAuthentication(SessionAuthentication):
    """
    Production-grade SessionAuthentication that strictly enforces Django CSRF
    validation on unsafe HTTP methods (POST, PUT, PATCH, DELETE) for session-authenticated
    users, while providing an authenticate_header so that unauthenticated requests
    return 401 Unauthorized rather than 403 Forbidden.
    """
    def enforce_csrf(self, request):
        return super().enforce_csrf(request)

    def authenticate_header(self, request):
        return 'Session'


# Backward compatibility alias
UnsafeSessionAuthentication = SafeSessionAuthentication
