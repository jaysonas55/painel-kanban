from rest_framework.routers import DefaultRouter

from .views import BoardViewSet, ColumnViewSet, CardViewSet, SubtaskViewSet

router = DefaultRouter()
router.register("boards", BoardViewSet)
router.register("columns", ColumnViewSet)
router.register("cards", CardViewSet)
router.register("subtasks", SubtaskViewSet)

urlpatterns = router.urls
