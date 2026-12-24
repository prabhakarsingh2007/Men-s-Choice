from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from store.views import HealthCheckView, SitemapXMLView

urlpatterns = [
    path('health/', HealthCheckView.as_view(), name='root_health_check'),
    path('sitemap.xml', SitemapXMLView.as_view(), name='root_sitemap_xml'),
    path('admin/', admin.site.urls),
    path('api/', include('store.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
