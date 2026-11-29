
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload, selectinload

from app.database import get_db
from app.security import get_current_admin

from app.models.order import Order, OrderItem, OrderStatus
from app.models.payment import Payment, EstadoPago, TipoPago

from app.services.payment_service import convertir_monto


router = APIRouter(
    dependencies=[Depends(get_current_admin)]
)


@router.get("/pedidos")
def listar_pedidos(
    db: Session = Depends(get_db)
):
    pedidos = (
        db.query(Order)
        .options(
            joinedload(Order.user),
            selectinload(Order.items).joinedload(
                OrderItem.product
            ),
            selectinload(Order.payments)
        )
        .order_by(
            Order.creado_en.desc(),
            Order.id.desc()
        )
        .all()
    )

    resultado = []

    for pedido in pedidos:

        pago_aprobado = next(
            (
                pago for pago in pedido.payments
                if pago.estado == EstadoPago.aprobado
            ),
            None
        )

        subtotal = round(
            sum(
                item.cantidad * item.precio_unitario
                for item in pedido.items
            ),
            2
        )

        resultado.append({
            "id": pedido.id,
            "user_id": pedido.user_id,

            "usuario": (
                f"{pedido.user.nombre} {pedido.user.apellido}"
            ),

            "email": pedido.user.email,

            "origen": (
                "subasta"
                if pedido.auction_id is not None
                else "catalogo"
            ),

            "auction_id": pedido.auction_id,

            "subtotal": subtotal,
            "codigo_descuento": pedido.codigo_descuento,
            "monto_descuento": pedido.monto_descuento,
            "total": pedido.total,

            "estado": pedido.estado.value,

            "creado_en": pedido.creado_en,

            "pago_confirmado": pago_aprobado is not None,

            "pago": {
                "id": pago_aprobado.id,
                "tipo": pago_aprobado.tipo.value,
                "monto": float(pago_aprobado.monto),
                "estado": pago_aprobado.estado.value,
                "metodo": pago_aprobado.metodo.value,
                "referencia": pago_aprobado.referencia_externa,
                "aprobado_en": pago_aprobado.aprobado_en
            } if pago_aprobado else None,

            "items": [
                {
                    "product_id": item.product_id,
                    "nombre": item.product.nombre,
                    "cantidad": item.cantidad,
                    "precio_unitario": item.precio_unitario,
                    "subtotal": round(
                        item.cantidad * item.precio_unitario,
                        2
                    )
                }
                for item in pedido.items
            ]
        })

    return resultado


@router.put("/pedidos/{order_id}/estado")
def actualizar_estado_pedido(
    order_id: int,
    estado: str,
    db: Session = Depends(get_db)
):
    try:
        # Buscar y bloquear el pedido
        pedido = db.query(Order).filter(
            Order.id == order_id
        ).with_for_update().first()

        if not pedido:
            raise HTTPException(
                status_code=404,
                detail="Pedido no encontrado"
            )

        # Validar el nuevo estado
        try:
            nuevo_estado = OrderStatus(estado)

        except ValueError:
            raise HTTPException(
                status_code=400,
                detail="Estado no válido"
            )

        estado_anterior = pedido.estado

        # Evitar modificaciones innecesarias
        if estado_anterior == nuevo_estado:
            return {
                "mensaje": "El pedido ya tiene ese estado",
                "id": pedido.id,
                "estado": pedido.estado.value
            }

        # Transiciones permitidas
        transiciones_validas = {
            OrderStatus.pendiente: [],
            OrderStatus.pagado: [
                OrderStatus.enviado
            ],
            OrderStatus.enviado: [
                OrderStatus.entregado
            ],
            OrderStatus.entregado: [],
            OrderStatus.cancelado: []
        }

        if nuevo_estado not in transiciones_validas.get(
            estado_anterior, []
        ):
            raise HTTPException(
                status_code=400,
                detail="No se permite ese cambio de estado"
            )

        # Determinar el tipo de pago esperado
        tipo_pago = (
            TipoPago.subasta
            if pedido.auction_id is not None
            else TipoPago.compra
        )

        # Verificar que exista un pago aprobado
        pagos_aprobados = db.query(Payment).filter(
            Payment.order_id == pedido.id,
            Payment.estado == EstadoPago.aprobado
        ).all()

        if len(pagos_aprobados) != 1:
            raise HTTPException(
                status_code=409,
                detail="El pedido debe tener un único pago aprobado"
            )

        pago = pagos_aprobados[0]

        # Verificar que el pago corresponda al pedido
        if (
            pago.user_id != pedido.user_id
            or pago.tipo != tipo_pago
            or convertir_monto(pago.monto)
            != convertir_monto(pedido.total)
        ):
            raise HTTPException(
                status_code=409,
                detail="El pago registrado no coincide con el pedido"
            )

        # Actualizar únicamente el estado del pedido
        pedido.estado = nuevo_estado

        db.commit()
        db.refresh(pedido)

        return {
            "mensaje": "Estado del pedido actualizado correctamente",
            "id": pedido.id,
            "estado": pedido.estado.value
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="No se pudo actualizar el estado del pedido"
        )
