
from pydantic import (
    BaseModel,
    EmailStr,
    Field,
    field_validator,
    model_validator
)


class RegistroUsuario(BaseModel):
    nombre: str = Field(min_length=1, max_length=100)
    apellido: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    confirmar_password: str = Field(min_length=8, max_length=72)

    @field_validator("nombre", "apellido", mode="before")
    @classmethod
    def limpiar_nombre(cls, valor):
        if isinstance(valor, str):
            return valor.strip()
        return valor

    @field_validator("email")
    @classmethod
    def normalizar_email(cls, valor):
        email = valor.lower()

        if len(email) > 100:
            raise ValueError(
                "El correo no puede superar los 100 caracteres"
            )

        return email

    @field_validator("password", "confirmar_password")
    @classmethod
    def validar_password(cls, valor):
        if not valor.strip():
            raise ValueError(
                "La contraseña no puede estar vacía"
            )

        if len(valor.encode("utf-8")) > 72:
            raise ValueError(
                "La contraseña supera el tamaño máximo permitido"
            )

        return valor

    @model_validator(mode="after")
    def validar_confirmacion(self):
        if self.password != self.confirmar_password:
            raise ValueError(
                "Las contraseñas no coinciden"
            )

        return self


class LoginUsuario(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)

    @field_validator("email")
    @classmethod
    def normalizar_email(cls, valor):
        return valor.lower()
