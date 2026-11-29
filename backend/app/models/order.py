
from sqlalchemy import (
    Column,
    Integer,
    Float,
    String,
    DateTime,
    ForeignKey,
    Enum
)

from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base

import enum


class OrderStatus(str, enum.Enum):
    pendiente = "pendiente"
    pagado = "pagado"
    cancelado = "cancelado"
    enviado = "enviado"
    entregado = "entregado"

class Order(Base):
    __tablename__ = "orders"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False
    )

    auction_id = Column(
        Integer,
        ForeignKey(
            "auctions.id",
            name="fk_orders_auction",
            ondelete="RESTRICT"
        ),
        nullable=True,
        unique=True
    )

    total = Column(Float, nullable=False)

    codigo_descuento = Column(
        String(50),
        nullable=True
    )

    monto_descuento = Column(
        Float,
        nullable=False,
        default=0
    )

    estado = Column(
        Enum(OrderStatus),
        default=OrderStatus.pendiente
    )

    mp_payment_id = Column(
        String(100),
        nullable=True
    )

    creado_en = Column(
        DateTime,
        default=func.now()
    )

    user = relationship(
        "User",
        backref="orders"
    )

    items = relationship(
        "OrderItem",
        backref="order"
    )

    auction = relationship(
        "Auction"
    )


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    order_id = Column(
        Integer,
        ForeignKey("orders.id"),
        nullable=False
    )

    product_id = Column(
        Integer,
        ForeignKey("products.id"),
        nullable=False
    )

    cantidad = Column(
        Integer,
        nullable=False
    )

    precio_unitario = Column(
        Float,
        nullable=False
    )

    product = relationship(
        "Product",
        backref="order_items"
    )
