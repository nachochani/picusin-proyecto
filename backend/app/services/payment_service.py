import os
from uuid import uuid4
from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP
from app.models.auction import Auction, EstadoAuction
from app.models.order import Order, OrderStatus
from app.models.product import Product, EstadoProducto

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.payment import (
    Payment,
    TipoPago,
    EstadoPago,
    MetodoPago
)

from app.models.reservation import (
    Reservation,
    EstadoReservation
)


def verificar_modo_demo():
    if os.getenv("MODO_PAGO", "").strip().lower() != "demo":
        raise HTTPException(
            status_code=403,
            detail="Los pagos simulados están deshabilitados"
        )


def convertir_monto(monto):
    return Decimal(str(monto)).quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP
    )

def registrar_pago_pedido(
    db: Session,
    user_id: int,
    order_id: int,
    monto,
    tipo: TipoPago
):
    verificar_modo_demo()

    if tipo not in (TipoPago.compra, TipoPago.subasta):
        raise HTTPException(
            status_code=400,
            detail="Tipo de pago no válido para un pedido"
        )

    monto = convertir_monto(monto)

    if monto < 0:
        raise HTTPException(
            status_code=400,
            detail="El importe del pago no es válido"
        )

    pago_existente = db.query(Payment).filter(
        Payment.order_id == order_id,
        Payment.estado == EstadoPago.aprobado
    ).first()

    if pago_existente:
        raise HTTPException(
            status_code=400,
            detail="Este pedido ya fue abonado"
        )

    nuevo_pago = Payment(
        user_id=user_id,
        order_id=order_id,
        tipo=tipo,
        monto=monto,
        estado=EstadoPago.aprobado,
        metodo=MetodoPago.demo,
        referencia_externa=f"DEMO-{uuid4().hex}",
        aprobado_en=datetime.now()
    )

    db.add(nuevo_pago)
    db.flush()

    return nuevo_pago

def procesar_pago_reserva(
    db: Session,
    user_id: int,
    reservation_id: int,
    tipo: TipoPago
):
    verificar_modo_demo()

    if tipo not in (TipoPago.senia, TipoPago.saldo):
        raise HTTPException(
            status_code=400,
            detail="Tipo de pago no válido para una reserva"
        )

    try:
        reserva = (
            db.query(Reservation)
            .filter(
                Reservation.id == reservation_id,
                Reservation.user_id == user_id
            )
            .with_for_update()
            .first()
        )

        if not reserva:
            raise HTTPException(
                status_code=404,
                detail="Reserva no encontrada"
            )

        if reserva.estado == EstadoReservation.cancelada:
            raise HTTPException(
                status_code=400,
                detail="La reserva está cancelada"
            )

        pago_existente = db.query(Payment).filter(
            Payment.reservation_id == reserva.id,
            Payment.tipo == tipo,
            Payment.estado == EstadoPago.aprobado
        ).first()

        if pago_existente:
            raise HTTPException(
                status_code=400,
                detail="Este pago ya fue realizado"
            )

        # PAGO DE SEÑA
        if tipo == TipoPago.senia:

            if reserva.senia_pagada:
                raise HTTPException(
                    status_code=400,
                    detail="La seña ya fue abonada"
                )

            if reserva.estado != EstadoReservation.pendiente:
                raise HTTPException(
                    status_code=400,
                    detail="La reserva no está pendiente de pago"
                )

            monto = convertir_monto(
                reserva.monto_senia
            )

        # PAGO DE SALDO
        else:

            if reserva.saldo_pagado:
                raise HTTPException(
                    status_code=400,
                    detail="El saldo ya fue abonado"
                )

            if not reserva.senia_pagada:
                raise HTTPException(
                    status_code=400,
                    detail="Primero debe abonarse la seña"
                )

            if reserva.estado != EstadoReservation.recibida:
                raise HTTPException(
                    status_code=400,
                    detail="El producto todavía no está listo para el pago del saldo"
                )

            monto = (
                convertir_monto(reserva.precio_total)
                - convertir_monto(reserva.monto_senia)
            )

        if monto < 0:
            raise HTTPException(
                status_code=400,
                detail="El importe del pago no es válido"
            )

        # Registrar el pago simulado
        nuevo_pago = Payment(
            user_id=user_id,
            reservation_id=reserva.id,
            tipo=tipo,
            monto=monto,
            estado=EstadoPago.aprobado,
            metodo=MetodoPago.demo,
            referencia_externa=f"DEMO-{uuid4().hex}",
            aprobado_en=datetime.now()
        )

        db.add(nuevo_pago)

        # Actualizar automáticamente la reserva
        if tipo == TipoPago.senia:
            reserva.senia_pagada = True
            reserva.estado = EstadoReservation.confirmada

        elif tipo == TipoPago.saldo:
            reserva.saldo_pagado = True

        db.flush()

        respuesta = {
            "mensaje": "Pago simulado aprobado correctamente",
            "pago_id": nuevo_pago.id,
            "reserva_id": reserva.id,
            "tipo": nuevo_pago.tipo.value,
            "monto": float(nuevo_pago.monto),
            "estado_pago": nuevo_pago.estado.value,
            "referencia": nuevo_pago.referencia_externa,
            "estado_reserva": reserva.estado.value,
            "senia_pagada": reserva.senia_pagada,
            "saldo_pagado": reserva.saldo_pagado
        }

        db.commit()

        return respuesta

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="No se pudo procesar el pago"
        )

def procesar_pago_subasta(
    db: Session,
    user_id: int,
    auction_id: int
):
    verificar_modo_demo()

    try:
        # Buscar y bloquear la subasta
        subasta = db.query(Auction).filter(
            Auction.id == auction_id
        ).with_for_update().first()

        if not subasta:
            raise HTTPException(
                status_code=404,
                detail="Subasta no encontrada"
            )

        # Verificar que haya finalizado
        if subasta.estado != EstadoAuction.finalizada:
            raise HTTPException(
                status_code=400,
                detail="La subasta todavía no está finalizada"
            )

        # Verificar que tenga un ganador
        if subasta.ganador_id is None:
            raise HTTPException(
                status_code=400,
                detail="La subasta no tiene un ganador"
            )

        # Solo el ganador puede realizar el pago
        if subasta.ganador_id != user_id:
            raise HTTPException(
                status_code=403,
                detail="Solo el ganador puede abonar esta subasta"
            )

        # Buscar el pedido asociado
        pedido = db.query(Order).filter(
            Order.auction_id == subasta.id
        ).with_for_update().first()

        if not pedido:
            raise HTTPException(
                status_code=409,
                detail="No existe un pedido asociado a esta subasta"
            )

        # Verificar que el pedido pertenezca al ganador
        if pedido.user_id != user_id:
            raise HTTPException(
                status_code=409,
                detail="El pedido no corresponde al ganador"
            )

        # Evitar pagos duplicados
        if pedido.estado in (
            OrderStatus.pagado,
            OrderStatus.enviado,
            OrderStatus.entregado
        ):
            raise HTTPException(
                status_code=400,
                detail="Esta subasta ya fue abonada"
            )

        if pedido.estado != OrderStatus.pendiente:
            raise HTTPException(
                status_code=400,
                detail="El pedido no está pendiente de pago"
            )

        # Buscar y bloquear el producto
        producto = db.query(Product).filter(
            Product.id == subasta.product_id
        ).with_for_update().first()

        if not producto or not producto.activo:
            raise HTTPException(
                status_code=409,
                detail="El producto no existe o está inactivo"
            )

        # Verificar disponibilidad del producto adjudicado
        if producto.estado != EstadoProducto.reservado:
            raise HTTPException(
                status_code=409,
                detail="El producto no está reservado para la subasta"
            )

        if producto.stock != 1:
            raise HTTPException(
                status_code=409,
                detail="El stock del producto no es válido"
            )

        # Verificar los artículos del pedido
        if (
            len(pedido.items) != 1
            or pedido.items[0].product_id != producto.id
            or pedido.items[0].cantidad != 1
        ):
            raise HTTPException(
                status_code=409,
                detail="Los artículos del pedido no coinciden con la subasta"
            )

        # Obtener el importe desde el pedido
        monto = convertir_monto(pedido.total)

        if not monto.is_finite() or monto <= 0:
            raise HTTPException(
                status_code=400,
                detail="El importe del pedido no es válido"
            )

        # Verificar que coincida con la oferta ganadora
        if (
            monto != convertir_monto(subasta.precio_actual)
            or monto != convertir_monto(
                pedido.items[0].precio_unitario
            )
        ):
            raise HTTPException(
                status_code=409,
                detail="El importe del pedido no coincide con la oferta ganadora"
            )

        # Registrar el pago simulado
        nuevo_pago = registrar_pago_pedido(
            db=db,
            user_id=user_id,
            order_id=pedido.id,
            monto=monto,
            tipo=TipoPago.subasta
        )

        # Actualizar el pedido
        pedido.estado = OrderStatus.pagado

        # Actualizar el producto
        producto.stock = 0
        producto.estado = EstadoProducto.vendido

        # Preparar respuesta
        respuesta = {
            "mensaje": "Subasta abonada correctamente",
            "subasta_id": subasta.id,
            "pedido_id": pedido.id,
            "pago_id": nuevo_pago.id,
            "tipo": nuevo_pago.tipo.value,
            "monto": float(nuevo_pago.monto),
            "estado_pago": nuevo_pago.estado.value,
            "referencia_pago": nuevo_pago.referencia_externa,
            "estado_pedido": pedido.estado.value,
            "estado_producto": producto.estado.value
        }

        # Confirmar todas las operaciones
        db.commit()

        return respuesta

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="No se pudo procesar el pago de la subasta"
        )
