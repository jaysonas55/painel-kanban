from django.contrib import admin
from django.urls import include, path

from boards.views import IndexView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("boards.urls")),
    path("", IndexView.as_view(), name="index"),
]
