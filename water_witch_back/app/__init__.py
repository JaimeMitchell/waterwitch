from flask import Flask, abort, request
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
import os
from pathlib import Path
from dotenv import load_dotenv
from flask_cors import CORS


db = SQLAlchemy()
migrate = Migrate()
ROOT_ENV = Path(__file__).resolve().parents[2] / ".env"


def create_app(test_config=None, *, same_origin=False):
    # Use only the monorepo's file. The dev launcher and hosted settings take precedence.
    if not same_origin:
        load_dotenv(ROOT_ENV, override=False, interpolate=False)
    app = Flask(__name__)
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

    if test_config is not None:
        app.config.update(test_config)
        app.config["TESTING"] = True

    database_url = app.config.get("SQLALCHEMY_DATABASE_URI")
    if not database_url:
        database_url = os.environ.get("DATABASE_URL")
    if not database_url:
        raise RuntimeError("DATABASE_URL environment variable must be set")
    if database_url.startswith("postgres://"):
        database_url = database_url.replace("postgres://", "postgresql://", 1)
    app.config["SQLALCHEMY_DATABASE_URI"] = database_url
    app.config["INCLUDE_FOUNTAIN_CONTACT"] = not same_origin
    if same_origin:
        app.config["SQLALCHEMY_ENGINE_OPTIONS"] = {
            "pool_pre_ping": True, "hide_parameters": True,
        }

    # Import models here for Alembic setup. Why is Fountain greyed out???
    from app.models.fountain import Fountain

    # SQLAlchemy initializes with Flask and migrate/alembic initializes with flask app and database
    db.init_app(app)
    migrate.init_app(app, db)

    # Register Blueprints here and import them to my routes
    from.routes import fountain_bp
    app.register_blueprint(fountain_bp)
    from .places import places
    app.register_blueprint(places)

    if same_origin:
        # Only the three endpoints used by the UI belong on the hosted domain.
        @app.before_request
        def check_access():
            if request.path not in {"/fountains", "/places/autocomplete", "/places/reverse"}:
                abort(404)
            if request.origin and request.origin != f"https://{request.host}":
                abort(403)

        @app.after_request
        def private_response(response):
            response.headers["Cache-Control"] = "private, no-store"
            return response
    else:
        CORS(app)
        app.config['CORS_HEADERS'] = 'Content-Type'

    return app
