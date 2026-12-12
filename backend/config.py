
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "labmart-development-secret")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "labmart-jwt-development-secret")

    SQLALCHEMY_DATABASE_URI = (
        f"sqlite:///{BASE_DIR / 'labmart.db'}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    JWT_ACCESS_TOKEN_EXPIRES = 60 * 60 * 8
