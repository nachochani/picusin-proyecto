
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.database import get_db
from app.models.user import User
from app.schemas.auth import RegistroUsuario, LoginUsuario

from passlib.context import CryptContext
from jose import jwt
from datetime import datetime, timedelta, timezone

import os


router = APIRouter()

pwd_context = CryptContext(
    schemes=["bcrypt"],
    deprecated="auto"
)

SECRET_KEY = os.getenv("SECRET_KEY")
ALGORITHM = os.getenv("ALGORITHM", "HS256")


# Generar el token de autenticación
def generar_token(usuario: User):

    if not SECRET_KEY:
        raise HTTPException(
            status_code=500,
            detail="Falta configurar SECRET_KEY"
        )

    expiracion = (
        datetime.now(timezone.utc)
        + timedelta(hours=24)
    )

    datos = {
        "sub": str(usuario.id),
        "es_admin": usuario.es_admin,
        "exp": expiracion
    }

    token = jwt.encode(
        datos,
        SECRET_KEY,
        algorithm=ALGORITHM
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "es_admin": usuario.es_admin
    }


# Registrar un nuevo usuario
@router.post("/register", status_code=201)
def register(
    datos: RegistroUsuario,
    db: Session = Depends(get_db)
):

    usuario_existente = db.query(User).filter(
        User.email == datos.email
    ).first()

    if usuario_existente:
        raise HTTPException(
            status_code=400,
            detail="El correo electrónico ya está registrado"
        )

    try:
        password_encriptado = pwd_context.hash(
            datos.password
        )

        nuevo_usuario = User(
            nombre=datos.nombre,
            apellido=datos.apellido,
            email=datos.email,
            password=password_encriptado,
            es_admin=False
        )

        db.add(nuevo_usuario)
        db.flush()

        respuesta = generar_token(nuevo_usuario)

        db.commit()

        return {
            "mensaje": "Usuario registrado correctamente",
            **respuesta
        }

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=400,
            detail="No se pudo registrar el usuario. El correo puede estar en uso."
        )

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="No se pudo crear la cuenta"
        )


# Iniciar sesión
@router.post("/login")
def login(
    datos: LoginUsuario,
    db: Session = Depends(get_db)
):

    usuario = db.query(User).filter(
        User.email == datos.email
    ).first()

    if not usuario:
        raise HTTPException(
            status_code=400,
            detail="Email o contraseña incorrectos"
        )

    try:
        password_correcto = pwd_context.verify(
            datos.password,
            usuario.password
        )

    except (ValueError, TypeError):
        password_correcto = False

    if not password_correcto:
        raise HTTPException(
            status_code=400,
            detail="Email o contraseña incorrectos"
        )

    return generar_token(usuario)
