
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models.auction import Auction, EstadoAuction
from app.models.auction_bid import Auction_bid
from app.models.order import Order, OrderItem, OrderStatus
from app.models.product import EstadoProducto

from app.services.fecha_hora import ahora_argentina


def finalizar_subastas_vencidas():
    db: Session = SessionLocal()

    try:
        ahora = ahora_argentina()

        subastas = db.query(Auction).filter(
            Auction.estado == EstadoAuction.activa,
            Auction.fecha_fin <= ahora
        ).with_for_update().all()

        for subasta in subastas:

            puja_ganadora = (
                db.query(Auction_bid)
                .filter(
                    Auction_bid.auction_id == subasta.id
                )
                .order_by(
                    Auction_bid.monto.desc(),
                    Auction_bid.creado_en.asc(),
                    Auction_bid.id.asc()
                )
                .first()
            )

            producto = subasta.producto

            # Subasta finalizada sin pujas
            if puja_ganadora is None:
                subasta.ganador_id = None
                subasta.estado = EstadoAuction.finalizada

                if producto:
                    producto.estado = EstadoProducto.disponible

                continue

            # Crear el pedido pendiente del ganador
            pedido = Order(
                user_id=puja_ganadora.user_id,
                auction_id=subasta.id,
                total=puja_ganadora.monto,
                codigo_descuento=None,
                monto_descuento=0,
                estado=OrderStatus.pendiente
            )

            db.add(pedido)
            db.flush()

            db.add(
                OrderItem(
                    order_id=pedido.id,
                    product_id=subasta.product_id,
                    cantidad=1,
                    precio_unitario=puja_ganadora.monto
                )
            )

            # Adjudicar la subasta
            subasta.ganador_id = puja_ganadora.user_id
            subasta.estado = EstadoAuction.finalizada

            # Reservar el producto hasta confirmar el pago
            if producto:
                producto.estado = EstadoProducto.reservado

        db.commit()

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


