from datetime import datetime, timezone, timedelta


ZONA_HORARIA_ARGENTINA = timezone(
    timedelta(hours=-3)
)


def ahora_argentina() -> datetime:
    return datetime.now(
        ZONA_HORARIA_ARGENTINA
    ).replace(tzinfo=None)


def normalizar_fecha_argentina(
    fecha: datetime
) -> datetime:
    if fecha.tzinfo is None:
        return fecha

    return fecha.astimezone(
        ZONA_HORARIA_ARGENTINA
    ).replace(tzinfo=None)