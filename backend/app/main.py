from fastapi import FastAPI
from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
from app.models import user, product, order, weekly_catalog, catalog_product, reservation, discount_code, auction, auction_bid, payment
from app.routes import auth, products, reservations, admin, auctions, orders, discount_code, payments
from app.auction_tasks import finalizar_subastas_vencidas
from contextlib import asynccontextmanager
from apscheduler.schedulers.background import BackgroundScheduler

Base.metadata.create_all(bind=engine)

scheduler = BackgroundScheduler()

@asynccontextmanager
async def lifespan(app: FastAPI):
    scheduler.add_job(
        finalizar_subastas_vencidas,
        "interval",
        seconds=5,
        id="finalizar_subastas",
        replace_existing=True,
        max_instances=1,
        coalesce=True,
    )
    scheduler.start()

    # Revisar también al iniciar el backend
    finalizar_subastas_vencidas()

    yield

    scheduler.shutdown()

app = FastAPI(lifespan=lifespan)


# Evitar exponer datos sensibles en errores de validación
@app.exception_handler(RequestValidationError)
async def manejar_error_validacion(
    request: Request,
    exc: RequestValidationError
):
    errores = []

    for error in exc.errors():
        errores.append({
            "loc": error["loc"],
            "msg": error["msg"],
            "type": error["type"]
        })

    return JSONResponse(
        status_code=422,
        content={"detail": errores}
    )


app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/auth", tags=["auth"])
app.include_router(products.router, prefix="/api", tags=["products"])
app.include_router(reservations.router, prefix="/api", tags=["reservations"])
app.include_router(admin.router, prefix="/admin", tags=["admin"])
app.include_router(auctions.router, prefix="/api", tags=["auctions"])
app.include_router(orders.router, prefix="/api", tags=["orders"])
app.include_router(discount_code.router, prefix="/api", tags=["codigo"])
app.include_router(payments.router, prefix="/api", tags=["payments"])

@app.get("/")
def root():
    return {"mensaje": "Backend funcionando ✅"}