"""Central API v1 router."""

from fastapi import APIRouter

from app.ai_engine.router import router as agent_router
from app.api.v1.endpoints import health, protected, system
from app.auth.router import router as auth_router
from app.billing.router import router as billing_router
from app.employees.router import router as employees_router
from app.inventory.router import router as inventory_router
from app.onboarding.router import router as onboarding_router
from app.parties.router import router as parties_router
from app.platform.router import router as platform_router
from app.products.router import router as products_router
from app.public.router import router as public_router
from app.purchases.router import router as purchases_router
from app.sales.router import router as sales_router
from app.scanner.router import router as scanner_router
from app.tenancy.router import router as tenancy_router

api_v1_router = APIRouter()
api_v1_router.include_router(health.router)
api_v1_router.include_router(system.router)
api_v1_router.include_router(auth_router)
api_v1_router.include_router(onboarding_router)
api_v1_router.include_router(employees_router)
api_v1_router.include_router(platform_router)
api_v1_router.include_router(tenancy_router)
api_v1_router.include_router(protected.router)

for _router in (
    products_router,
    inventory_router,
    parties_router,
    purchases_router,
    sales_router,
    scanner_router,
    agent_router,
    billing_router,
    public_router,
):
    api_v1_router.include_router(_router)
