from app import db
from app.models.fountain import Fountain
from app.models.submission_cooldown import SubmissionCooldown
from flask import Blueprint, current_app, jsonify, abort, make_response, request

# INSTANIATE BLUEPRINT FOR ROUTES
# Create a blueprint for the fountain routes
fountain_bp = Blueprint('fountain', __name__, url_prefix='/fountains')

# A helper function to validate the fountain model
# In summary, this function checks if the provided model_id is a valid integer and if it exists in the database table represented by the cls model. If it exists, it returns the model, otherwise it returns a error message.


def validate_model(cls, model_id):
    # Then the function uses the cls argument, which is expected to be a SQLAlchemy model class, to query the database for a record with the same id as the model_id argument. If no such record is found, the function returns a HTTP status code of 404 (Not Found) and a JSON object containing an error message.
    try:

        model_id = int(model_id)
    except:
        # If the model id is not a valid integer, return a 400 error
        abort(make_response({"details": "Invalid Data"}, 400))
    model = db.session.get(cls, model_id)

    if not model:
        # If the model with the given id is not found, return a 404 error
        abort(make_response(
            {"details": f"{cls.__name__} {model_id} not found"}, 404))
    # If the record is found, the function returns the model, which is a SQLAlchemy object representing the record.
    return model


# BASIC NO FRILLS GET ALL

# @fountain_bp.route("", strict_slashes=False, methods=["GET"])
# def read_all_fountains():
#     fountains = Fountain.query.all()
#     fountain_response = [fountain.to_dict() for fountain in fountains]

#     return make_response(jsonify(fountain_response), 200)

# FILTER BY Type, Borough, Address (ex:  Type: Private Hose Bibb  Borough: Manhattan  Address 200 11th st, New York, NY, 10003)

@fountain_bp.route("", strict_slashes=False, methods=["GET"])
def get_all_fountain():
    type_query = request.args.get("type")
    borough_query = request.args.get("borough")
    address_query = request.args.get("address")
    fountain_query = Fountain.query
    if type_query:
        fountain_query = fountain_query.filter_by(type=type_query)

    if borough_query:
        fountain_query = fountain_query.filter_by(borough=borough_query)

    if address_query:
        fountain_query = fountain_query.filter_by(address=address_query)
    # fountains = fountain_query.all()
    # SORT
    fountains = fountain_query.order_by(Fountain.id).all()
    include_contact = current_app.config["INCLUDE_FOUNTAIN_CONTACT"]
    fountain_response = [fountain.to_dict(include_contact=include_contact) for fountain in fountains]

    return jsonify(fountain_response)


@fountain_bp.route("/<id>", strict_slashes=False, methods=["GET"])
def read_one_fountain(id):
    fountain = validate_model(Fountain, id)
    return {"fountain": fountain.to_dict()}, 200


# POST (FORM TO ADD WATER ENTITY)

def valid_position(position):
    if not isinstance(position, dict):
        return False
    latitude = position.get("latitude")
    longitude = position.get("longitude")
    return (type(latitude) in (int, float) and -90 <= latitude <= 90
            and type(longitude) in (int, float) and -180 <= longitude <= 180)


@fountain_bp.route("", strict_slashes=False, methods=["POST"])
def add_fountain():
    request_body = request.get_json()
    if not valid_position(request_body) or not valid_position(request_body.get("submitterLocation")):
        return {"details": "Water stop and submitter coordinates are required"}, 400

    for field in ("type", "details"):
        value = request_body.get(field)
        if not isinstance(value, str) or not value.strip():
            return {"details": f"Missing {field}"}, 400
        request_body[field] = value.strip()

    for field in ("name", "address", "borough", "phone", "email"):
        value = request_body.get(field)
        if value is not None and not isinstance(value, str):
            return {"details": f"Invalid {field}"}, 400
        request_body[field] = (value or "").strip()

    # The existing name column is the non-null marker title.
    request_body["name"] = request_body["name"] or request_body["address"]
    if not request_body["name"]:
        return {"details": "A location name or address is required"}, 400

    submitter = request_body["submitterLocation"]
    if not SubmissionCooldown.reserve(submitter["latitude"], submitter["longitude"]):
        db.session.commit()
        return "", 204

    new_fountain = Fountain.to_object(request_body)
    db.session.add(new_fountain)
    db.session.commit()
    include_contact = current_app.config["INCLUDE_FOUNTAIN_CONTACT"]
    return jsonify(new_fountain.to_dict(include_contact=include_contact)), 201


# UPDATE ONE

@fountain_bp.route("/<id>", strict_slashes=False, methods=["PUT"])
def update_fountain(id):
    request_body = request.get_json()
    fountain = validate_model(Fountain, id)

    if "latitude" in request_body:
        fountain.latitude = request_body["latitude"]

    if "longitude" in request_body:
        fountain.longitude = request_body["longitude"]

    if "address" in request_body:
        fountain.address = request_body["address"]

    if "name" in request_body:
        fountain.name = request_body["name"]

    if "details" in request_body:
        fountain.details = request_body["details"]

    if "borough" in request_body:
        fountain.borough = request_body["borough"]

    if "type" in request_body:
        fountain.type = request_body["type"]

    if "phone" in request_body:
        fountain.phone = request_body["phone"]

    if "email" in request_body:
        fountain.email = request_body["email"]

    db.session.commit()

    return make_response(jsonify({"fountain": fountain.to_dict()}), 200)


# DELETE ONE

@ fountain_bp.route("/<id>", strict_slashes=False, methods=["DELETE"])
def delete_fountain(id):
    fountain = validate_model(Fountain, id)
    db.session.delete(fountain)
    db.session.commit()
    return make_response(jsonify({"details": f"fountain {id} '{fountain.name}' successfully deleted"}), 200)
