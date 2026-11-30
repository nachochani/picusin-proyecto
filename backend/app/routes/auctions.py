from datetime import datetime

from app.services.fecha_hora import (
    ahora_argentina,
    normalizar_fecha_argentina
)
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func

from app.models.reservation import Reservation, EstadoReservation
from app.models.order import Order, OrderItem, OrderStatus
from app.models.product import Product, EstadoProducto

from app.database import get_db
from app.models.auction import Auction, EstadoAuction
from app.models.auction_bid import Auction_bid
from app.models.user import User
from app.security import get_current_admin, get_current_user
import math

router = APIRouter()



@router.get("/subastas")
def listar_subastas(db: Session = Depends(get_db)):

    # Contar las pujas de cada subasta
    conteo_pujas = (
        db.query(
            Auction_bid.auction_id.label("auction_id"),
            func.count(Auction_bid.id).label("cantidad_pujas")
        )
        .group_by(Auction_bid.auction_id)
        .subquery()
    )

    # Consultar las subastas junto con sus pujas y pedidos
    subastas = (
        db.query(
            Auction,
            func.coalesce(
                conteo_pujas.c.cantidad_pujas, 0
            ).label("cantidad_pujas"),
            Order.id.label("pedido_id")
        )
        .outerjoin(
            conteo_pujas,
            conteo_pujas.c.auction_id == Auction.id
        )
        .outerjoin(
            Order,
            Order.auction_id == Auction.id
        )
        .options(
            joinedload(Auction.producto),
            joinedload(Auction.ganador)
        )
        .order_by(Auction.fecha_fin.asc())
        .all()
    )

    ahora = ahora_argentina()

    resultado = []

    for subasta, cantidad_pujas, pedido_id in subastas:

        pendiente_finalizacion = (
            subasta.estado == EstadoAuction.activa
            and ahora >= subasta.fecha_fin
        )

        puede_eliminar = (
            cantidad_pujas == 0
            and subasta.ganador_id is None
            and pedido_id is None
            and not pendiente_finalizacion
        )

        puede_cancelar = (
            subasta.estado == EstadoAuction.activa
            and ahora < subasta.fecha_fin
        )

        resultado.append({
            "id": subasta.id,
            "product_id": subasta.product_id,
            "producto": subasta.producto.nombre,
            "imagen": subasta.producto.imagen,
            "precio_base": subasta.precio_base,
            "precio_actual": subasta.precio_actual,
            "fecha_inicio": subasta.fecha_inicio.isoformat(),
            "fecha_fin": subasta.fecha_fin.isoformat(),
            "estado": subasta.estado.value,
            "ganador_id": subasta.ganador_id,
            "ganador_nombre": (
                f"{subasta.ganador.nombre} {subasta.ganador.apellido}"
                if subasta.ganador
                else None
            ),
            "cantidad_pujas": cantidad_pujas,
            "puede_eliminar": puede_eliminar,
            "puede_cancelar": puede_cancelar
        })

    return resultado



@router.post("/subastas", dependencies=[Depends(get_current_admin)])
def crear_subasta(
    product_id: int,
    precio_base: float,
    fecha_inicio: datetime,
    fecha_fin: datetime,
    db: Session = Depends(get_db),
):
    if not math.isfinite(precio_base) or precio_base <= 0:
        raise HTTPException(
            status_code=400,
            detail="El precio base debe ser mayor que cero",
        )

    fecha_inicio = normalizar_fecha_argentina(
        fecha_inicio
    )

    fecha_fin = normalizar_fecha_argentina(
        fecha_fin
    )

    ahora = ahora_argentina()

    if fecha_inicio < ahora:
        raise HTTPException(
            status_code=400,
            detail="La fecha y hora de inicio no pueden ser anteriores al momento actual"
        )

    if fecha_fin <= fecha_inicio:
        raise HTTPException(
            status_code=400,
            detail="La fecha y hora de finalización deben ser posteriores al inicio"
        )

    producto = db.query(Product).filter(
        Product.id == product_id
    ).with_for_update().first()

    if producto is None:
        raise HTTPException(
            status_code=404,
            detail="Producto no encontrado",
        )
    
    if not producto.activo:
        raise HTTPException(
            status_code=400,
            detail="No se puede subastar un producto inactivo"
        )

    if producto.es_novedad or producto.es_preventa:
        raise HTTPException(
            status_code=400,
            detail="Solo se pueden subastar productos del catálogo"
        )

    if producto.stock != 1:
        raise HTTPException(
            status_code=400,
            detail="El producto debe tener stock físico disponible para subastarse"
        )

    if producto.estado != EstadoProducto.disponible:
        raise HTTPException(
            status_code=400,
            detail="El producto no está disponible para subasta"
        )

    subasta_existente = db.query(Auction).filter(
        Auction.product_id == product_id,
        (
            (Auction.estado == EstadoAuction.activa)
            | (
                (Auction.estado == EstadoAuction.finalizada)
                & (Auction.ganador_id.isnot(None))
            )
        )
    ).first()

    if subasta_existente:
        raise HTTPException(
            status_code=400,
            detail="El producto ya tiene una subasta activa o adjudicada"
        )

    reserva_existente = db.query(Reservation).filter(
        Reservation.product_id == product_id,
        Reservation.estado.in_([
            EstadoReservation.pendiente,
            EstadoReservation.confirmada,
            EstadoReservation.solicitada,
            EstadoReservation.recibida,
            EstadoReservation.enviada
        ])
    ).first()

    if reserva_existente:
        raise HTTPException(
            status_code=400,
            detail="No se puede subastar un producto con una reserva vigente"
        )


    nueva_subasta = Auction(
        product_id=product_id,
        precio_base=precio_base,
        precio_actual=precio_base,
        fecha_inicio=fecha_inicio,
        fecha_fin=fecha_fin,
        estado=EstadoAuction.activa,
    )

    db.add(nueva_subasta)
    db.commit()
    db.refresh(nueva_subasta)

    return {
        "mensaje": "Subasta creada correctamente",
        "id": nueva_subasta.id,
    }


@router.put(
    "/subastas/{auction_id}/extender",
    dependencies=[Depends(get_current_admin)],
)
def extender_subasta(
    auction_id: int,
    fecha_fin: datetime,
    db: Session = Depends(get_db),
):
    subasta = db.query(Auction).filter(
        Auction.id == auction_id
    ).with_for_update().first()

    if subasta is None:
        raise HTTPException(
            status_code=404,
            detail="Subasta no encontrada"
        )

    if subasta.estado != EstadoAuction.activa:
        raise HTTPException(
            status_code=400,
            detail="Solo se pueden extender subastas activas"
        )

    ahora = ahora_argentina()

    if ahora >= subasta.fecha_fin:
        raise HTTPException(
            status_code=400,
            detail="No se puede extender una subasta vencida"
        )

    fecha_fin = normalizar_fecha_argentina(
        fecha_fin
    )

    if fecha_fin <= subasta.fecha_fin:
        raise HTTPException(
            status_code=400,
            detail="La nueva fecha y hora deben ser posteriores a la finalización actual"
        )

    subasta.fecha_fin = fecha_fin

    db.commit()

    return {
        "mensaje": "Fecha y hora de finalización actualizadas correctamente",
        "id": subasta.id,
        "fecha_fin": fecha_fin.isoformat()
    }



@router.put(
    "/subastas/{auction_id}/cancelar",
    dependencies=[Depends(get_current_admin)],
)
def cancelar_subasta(
    auction_id: int,
    db: Session = Depends(get_db),
):
    subasta = db.query(Auction).filter(
        Auction.id == auction_id
    ).with_for_update().first()

    if subasta is None:
        raise HTTPException(
            status_code=404,
            detail="Subasta no encontrada"
        )

    if subasta.estado != EstadoAuction.activa:
        raise HTTPException(
            status_code=400,
            detail="Solo se pueden cancelar subastas activas"
        )

    if ahora_argentina() >= subasta.fecha_fin:
        raise HTTPException(
            status_code=400,
            detail="No se puede cancelar una subasta vencida"
        )

    try:
        producto = subasta.producto

        subasta.estado = EstadoAuction.cancelada
        subasta.ganador_id = None

        if producto:
            producto.estado = EstadoProducto.disponible

        db.commit()

        return {
            "mensaje": "Subasta cancelada correctamente",
            "id": subasta.id
        }

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="No se pudo cancelar la subasta"
        )


@router.delete(
    "/subastas/{auction_id}",
    dependencies=[Depends(get_current_admin)],
)
def eliminar_subasta(
    auction_id: int,
    db: Session = Depends(get_db),
):
    try:
        subasta = db.query(Auction).filter(
            Auction.id == auction_id
        ).with_for_update().first()

        if subasta is None:
            raise HTTPException(
                status_code=404,
                detail="Subasta no encontrada"
            )

        # No eliminar subastas adjudicadas
        if subasta.ganador_id is not None:
            raise HTTPException(
                status_code=400,
                detail="No se puede eliminar una subasta adjudicada"
            )

        # No eliminar subastas con pedidos asociados
        pedido_asociado = db.query(Order).filter(
            Order.auction_id == auction_id
        ).first()

        if pedido_asociado:
            raise HTTPException(
                status_code=400,
                detail="La subasta tiene un pedido asociado"
            )

        # No eliminar subastas vencidas pendientes de procesar
        if (
            subasta.estado == EstadoAuction.activa
            and ahora_argentina() >= subasta.fecha_fin
        ):
            raise HTTPException(
                status_code=400,
                detail="La subasta está pendiente de finalización"
            )

        # Preservar el historial de participación
        puja_existente = db.query(Auction_bid).filter(
            Auction_bid.auction_id == auction_id
        ).first()

        if puja_existente:
            raise HTTPException(
                status_code=400,
                detail="No se puede eliminar una subasta que tiene pujas registradas"
            )

        db.delete(subasta)
        db.commit()

        return {
            "mensaje": "Subasta eliminada correctamente",
            "id": auction_id
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="No se pudo eliminar la subasta"
        )


@router.post("/subastas/{auction_id}/pujas")
def realizar_puja(
    auction_id: int,
    monto: float,
    usuario: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    subasta = db.query(Auction).filter(
        Auction.id == auction_id
    ).with_for_update().first()

    if subasta is None:
        raise HTTPException(
            status_code=404,
            detail="Subasta no encontrada",
        )

    ahora = ahora_argentina()

    if subasta.estado != EstadoAuction.activa:
        raise HTTPException(
            status_code=400,
            detail="La subasta no está activa"
        )

    if ahora < subasta.fecha_inicio:
        raise HTTPException(
            status_code=400,
            detail="La subasta todavía no comenzó"
        )

    if ahora >= subasta.fecha_fin:
        raise HTTPException(
            status_code=400,
            detail="La subasta ya finalizó"
        )

    if not math.isfinite(monto) or monto <= 0:
        raise HTTPException(
            status_code=400,
            detail="El monto de la puja no es válido"
        )

    puja_minima = subasta.precio_actual + 1000

    if monto < puja_minima:
        raise HTTPException(
            status_code=400,
            detail=f"La puja mínima es de ${puja_minima}"
        )

    nueva_puja = Auction_bid(
        auction_id=subasta.id,
        user_id=usuario.id,
        monto=monto,
    )

    subasta.precio_actual = monto

    try:
        db.add(nueva_puja)
        db.commit()
        db.refresh(nueva_puja)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="No se pudo registrar la puja",
        )

    return {
        "mensaje": "Puja registrada correctamente",
        "puja_id": nueva_puja.id,
        "auction_id": subasta.id,
        "monto": nueva_puja.monto,
        "precio_actual": subasta.precio_actual,
        "usuario_id": usuario.id,
    }

@router.get(
    "/subastas/productos-disponibles",
    dependencies=[Depends(get_current_admin)],
)
def listar_productos_para_subasta(
    db: Session = Depends(get_db),
):
    reservas_vigentes = db.query(
        Reservation.product_id
    ).filter(
        Reservation.estado.in_([
            EstadoReservation.pendiente,
            EstadoReservation.confirmada,
            EstadoReservation.solicitada,
            EstadoReservation.recibida,
            EstadoReservation.enviada
        ])
    )

    subastas_bloqueantes = db.query(
        Auction.product_id
    ).filter(
        (
            (Auction.estado == EstadoAuction.activa)
            | (
                (Auction.estado == EstadoAuction.finalizada)
                & (Auction.ganador_id.isnot(None))
            )
        )
    )

    productos = db.query(Product).filter(
        Product.activo == True,
        Product.es_novedad == False,
        Product.es_preventa == False,
        Product.stock == 1,
        Product.estado == EstadoProducto.disponible,
        ~Product.id.in_(reservas_vigentes),
        ~Product.id.in_(subastas_bloqueantes)
    ).order_by(Product.nombre.asc()).all()

    return [
        {
            "id": producto.id,
            "nombre": producto.nombre,
            "precio": producto.precio,
            "categoria": producto.categoria,
            "imagen": producto.imagen,
            "stock": producto.stock
        }
        for producto in productos
    ]


@router.get("/subastas/{auction_id}")
def obtener_subasta(
    auction_id: int,
    db: Session = Depends(get_db),
):
    subasta = db.query(Auction).filter(
        Auction.id == auction_id
    ).first()

    if subasta is None:
        raise HTTPException(
            status_code=404,
            detail="Subasta no encontrada",
        )

    pujas = (
        db.query(Auction_bid)
        .filter(Auction_bid.auction_id == auction_id)
        .order_by(
            Auction_bid.monto.desc(),
            Auction_bid.creado_en.desc(),
        )
        .all()
    )

    return {
        "id": subasta.id,
        "product_id": subasta.product_id,
        "producto": subasta.producto.nombre,
        "imagen": subasta.producto.imagen,
        "precio_base": subasta.precio_base,
        "precio_actual": subasta.precio_actual,
        "fecha_inicio": subasta.fecha_inicio,
        "fecha_fin": subasta.fecha_fin,
        "estado": subasta.estado.value,
        "ganador_id": subasta.ganador_id,
        "ganador_nombre": (
            f"{subasta.ganador.nombre} {subasta.ganador.apellido}"
            if subasta.ganador
            else None
        ),
        "pujas": [
            {
                "id": puja.id,
                "usuario_id": puja.user_id,
                "usuario_nombre": (
                    f"{puja.user.nombre} {puja.user.apellido}"
                    if puja.user
                    else "Usuario"
                ),
                "monto": puja.monto,
                "creado_en": puja.creado_en,
            }
            for puja in pujas
        ],
    }



@router.get("/mis-subastas")
def obtener_mis_subastas(
    usuario: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pujas = (
        db.query(Auction_bid)
        .filter(Auction_bid.user_id == usuario.id)
        .order_by(
            Auction_bid.creado_en.desc(),
            Auction_bid.id.desc()
        )
        .all()
    )

    subastas_usuario = {}

    for puja in pujas:
        subasta = puja.auction

        if subasta is None:
            continue

        if subasta.id not in subastas_usuario:
            subastas_usuario[subasta.id] = {
                "id": subasta.id,
                "product_id": subasta.product_id,
                "producto": subasta.producto.nombre,
                "imagen": subasta.producto.imagen,
                "precio_base": subasta.precio_base,
                "precio_actual": subasta.precio_actual,
                "fecha_inicio": subasta.fecha_inicio.isoformat(),
                "fecha_fin": subasta.fecha_fin.isoformat(),
                "estado": subasta.estado.value,
                "ganador_id": subasta.ganador_id,
                "ganador_nombre": (
                    f"{subasta.ganador.nombre} {subasta.ganador.apellido}"
                    if subasta.ganador
                    else None
                ),
                "mi_ultima_puja": puja.monto,
                "fecha_mi_ultima_puja": puja.creado_en.isoformat(),
                "cantidad_pujas": 1,
                "pedido_id": None,
                "estado_pedido": None,
                "monto_a_pagar": None,
                "puede_pagar": False,
            }

        else:
            subastas_usuario[subasta.id]["cantidad_pujas"] += 1

    # Obtener los pedidos de subastas del usuario
    pedidos = db.query(Order).filter(
        Order.user_id == usuario.id,
        Order.auction_id.in_(list(subastas_usuario.keys()))
    ).all()

    pedidos_por_subasta = {
        pedido.auction_id: pedido
        for pedido in pedidos
    }

    resultado = []

    for subasta in subastas_usuario.values():

        if subasta["estado"] == "cancelada":
            subasta["resultado"] = "Cancelada"

        elif subasta["estado"] == "activa":
            subasta["resultado"] = (
                "Vas ganando"
                if subasta["mi_ultima_puja"] == subasta["precio_actual"]
                else "Superado"
            )

        elif (
            subasta["estado"] == "finalizada"
            and subasta["ganador_id"] == usuario.id
        ):
            subasta["resultado"] = "Ganada"

            pedido = pedidos_por_subasta.get(subasta["id"])

            if pedido:
                subasta["pedido_id"] = pedido.id
                subasta["estado_pedido"] = pedido.estado.value
                subasta["monto_a_pagar"] = pedido.total

                subasta["puede_pagar"] = (
                    pedido.estado == OrderStatus.pendiente
                )

        else:
            subasta["resultado"] = "Finalizada"

        resultado.append(subasta)

    return resultado

