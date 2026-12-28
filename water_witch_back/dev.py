"""Run the API locally with a dedicated, persistent development database."""
import os
from pathlib import Path

from flask_migrate import upgrade

from app import create_app, db
from app.models.fountain import Fountain
from seed import getFountains


if __name__ == "__main__":
    root = Path(__file__).resolve().parent
    os.chdir(root)
    database = root / "instance" / "waterwitch-dev.sqlite3"
    database.parent.mkdir(exist_ok=True)
    # Keep dev writes local even if the shell has a production DATABASE_URL.
    os.environ["DATABASE_URL"] = f"sqlite:///{database}"
    app = create_app()
    if os.environ.get("WERKZEUG_RUN_MAIN") != "true":
        with app.app_context():
            upgrade()
            if not Fountain.query.first():
                db.session.add_all(getFountains())
                db.session.commit()
        print(f"Using local database {database}", flush=True)

    # The factory already loaded the root file. Flask's auto-loader changes cwd.
    app.run(host="127.0.0.1", port=5000, debug=False, use_reloader=True,
            load_dotenv=False)
