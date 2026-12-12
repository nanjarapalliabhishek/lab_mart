
import os
import uuid
from datetime import datetime

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_jwt_extended import (
    JWTManager,
    create_access_token,
    get_jwt_identity,
    jwt_required,
)

from config import Config
from models import (
    db,
    Department,
    User,
    Product,
    PurchaseRequest,
    PurchaseRequestItem,
    ApprovalHistory,
)


# --------------------------------------------------
# APPLICATION CONFIGURATION
# --------------------------------------------------

load_dotenv()

app = Flask(__name__)
app.config.from_object(Config)

CORS(
    app,
    resources={
        r"/api/*": {
            "origins": ["http://localhost:5173"]
        }
    },
)

db.init_app(app)
jwt = JWTManager(app)


# --------------------------------------------------
# COMMON HELPER FUNCTIONS
# --------------------------------------------------

def error(message, status_code=400):
    return jsonify({
        "success": False,
        "message": message,
    }), status_code


def current_user():
    identity = get_jwt_identity()

    if not identity:
        return None

    try:
        return db.session.get(User, int(identity))
    except (TypeError, ValueError):
        return None


def user_json(user):
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "department_id": user.department_id,
        "department": (
            user.department.name if user.department else None
        ),
    }


def product_json(product):
    return {
        "id": product.id,
        "name": product.name,
        "category": product.category,
        "description": product.description,
        "unit": product.unit,
        "price": product.price,
        "stock": product.stock,
        "image_url": product.image_url,
        "active": product.active,
    }


def request_json(purchase_request):
    items = []

    for item in purchase_request.items:
        items.append({
            "id": item.id,
            "product_id": item.product_id,
            "product_name": (
                item.product.name if item.product else None
            ),
            "quantity": item.quantity,
            "unit_price": item.unit_price,
            "subtotal": item.quantity * item.unit_price,
        })

    requester = purchase_request.requester

    return {
        "id": purchase_request.id,
        "request_number": purchase_request.request_number,
        "requester_id": purchase_request.requester_id,
        "requester_name": requester.name if requester else None,
        "department_id": purchase_request.department_id,
        "department": (
            requester.department.name
            if requester and requester.department
            else None
        ),
        "purpose": purchase_request.purpose,
        "status": purchase_request.status,
        "created_at": (
            purchase_request.created_at.isoformat()
            if purchase_request.created_at else None
        ),
        "hod_comment": purchase_request.hod_comment,
        "hod_approved_at": (
            purchase_request.hod_approved_at.isoformat()
            if purchase_request.hod_approved_at else None
        ),
        "admin_comment": purchase_request.admin_comment,
        "admin_approved_at": (
            purchase_request.admin_approved_at.isoformat()
            if purchase_request.admin_approved_at else None
        ),
        "items": items,
        "total": sum(
            item["subtotal"] for item in items
        ),
    }


def save_approval(request_id, approver_id, action, comments):
    history = ApprovalHistory(
        request_id=request_id,
        approver_id=approver_id,
        action=action,
        comments=comments,
    )

    db.session.add(history)


# --------------------------------------------------
# HEALTH CHECK
# --------------------------------------------------

@app.get("/api/health")
def health():
    return jsonify({
        "success": True,
        "message": "LabMart API is running",
        "database": "SQLite",
    })


# --------------------------------------------------
# AUTHENTICATION
# --------------------------------------------------

@app.post("/api/auth/login")
def login():
    data = request.get_json(silent=True) or {}

    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return error("Email and password are required.")

    user = User.query.filter_by(email=email).first()

    if not user or not user.check_password(password):
        return error("Invalid email or password.", 401)

    if not user.active:
        return error("Your account is inactive.", 403)

    token = create_access_token(
        identity=str(user.id)
    )

    return jsonify({
        "success": True,
        "message": "Login successful.",
        "access_token": token,
        "user": user_json(user),
    })


@app.get("/api/auth/me")
@jwt_required()
def get_me():
    user = current_user()

    if not user:
        return error("User not found.", 404)

    return jsonify({
        "success": True,
        "user": user_json(user),
    })


# --------------------------------------------------
# PRODUCT CATALOG
# --------------------------------------------------

@app.get("/api/products")
def get_products():
    products = Product.query.filter_by(
        active=True
    ).order_by(Product.id.desc()).all()

    return jsonify({
        "success": True,
        "products": [
            product_json(product) for product in products
        ],
    })


@app.post("/api/products")
@jwt_required()
def add_product():
    user = current_user()

    if not user or user.role != "Admin":
        return error("Only Admin can add products.", 403)

    data = request.get_json(silent=True) or {}

    name = (data.get("name") or "").strip()

    if not name:
        return error("Product name is required.")

    try:
        price = float(data.get("price", 0))
        stock = int(data.get("stock", 0))
    except (TypeError, ValueError):
        return error("Price and stock must be valid numbers.")

    if price < 0 or stock < 0:
        return error("Price and stock cannot be negative.")

    product = Product(
        name=name,
        category=data.get("category"),
        description=data.get("description"),
        unit=data.get("unit", "Piece"),
        price=price,
        stock=stock,
        image_url=data.get("image_url"),
        active=True,
    )

    try:
        db.session.add(product)
        db.session.commit()
    except Exception:
        db.session.rollback()
        app.logger.exception("Product creation failed.")
        return error("Could not create product.", 500)

    return jsonify({
        "success": True,
        "message": "Product created successfully.",
        "product": product_json(product),
    }), 201


# --------------------------------------------------
# PURCHASE REQUESTS
# --------------------------------------------------

@app.post("/api/requests")
@jwt_required()
def create_request():
    user = current_user()

    if not user:
        return error("User not found.", 404)

    if user.role not in ["Faculty", "Lab Assistant"]:
        return error(
            "Only Faculty and Lab Assistants can create requests.",
            403,
        )

    data = request.get_json(silent=True) or {}

    purpose = (data.get("purpose") or "").strip()
    items_data = data.get("items", [])

    if not purpose:
        return error("Purchase purpose is required.")

    if not isinstance(items_data, list) or not items_data:
        return error("Add at least one product to the request.")

    purchase_request = PurchaseRequest(
        request_number=(
            "LM-"
            + datetime.now().strftime("%Y%m%d")
            + "-"
            + uuid.uuid4().hex[:6].upper()
        ),
        requester_id=user.id,
        department_id=user.department_id,
        purpose=purpose,
        status="Pending HOD",
    )

    try:
        db.session.add(purchase_request)
        db.session.flush()

        for entry in items_data:
            if not isinstance(entry, dict):
                raise ValueError("Invalid product entry.")

            product_id = int(entry.get("product_id"))
            quantity = int(entry.get("quantity"))

            product = db.session.get(Product, product_id)

            if not product or not product.active:
                raise ValueError(
                    "One of the selected products is unavailable."
                )

            if quantity <= 0:
                raise ValueError(
                    "Product quantity must be greater than zero."
                )

            db.session.add(
                PurchaseRequestItem(
                    request_id=purchase_request.id,
                    product_id=product.id,
                    quantity=quantity,
                    unit_price=product.price,
                )
            )

        db.session.commit()

    except (TypeError, ValueError) as exc:
        db.session.rollback()
        return error(str(exc))

    except Exception:
        db.session.rollback()
        app.logger.exception("Purchase request creation failed.")
        return error("Could not create purchase request.", 500)

    return jsonify({
        "success": True,
        "message": "Purchase request submitted to HOD.",
        "request": request_json(purchase_request),
    }), 201


@app.get("/api/requests")
@jwt_required()
def get_requests():
    user = current_user()

    if not user:
        return error("User not found.", 404)

    query = PurchaseRequest.query

    if user.role == "Admin":
        pass

    elif user.role == "HOD":
        query = query.filter_by(
            department_id=user.department_id
        )

    elif user.role in ["Faculty", "Lab Assistant"]:
        query = query.filter_by(
            requester_id=user.id
        )

    else:
        return error("You are not authorized to view requests.", 403)

    requests_list = query.order_by(
        PurchaseRequest.created_at.desc()
    ).all()

    return jsonify({
        "success": True,
        "requests": [
            request_json(item) for item in requests_list
        ],
    })


# --------------------------------------------------
# HOD APPROVAL
# --------------------------------------------------

@app.post("/api/requests/<int:request_id>/hod-decision")
@jwt_required()
def hod_decision(request_id):
    user = current_user()

    if not user or user.role != "HOD":
        return error("Only HOD can make this decision.", 403)

    purchase_request = db.session.get(
        PurchaseRequest,
        request_id,
    )

    if not purchase_request:
        return error("Purchase request not found.", 404)

    if purchase_request.department_id != user.department_id:
        return error(
            "You cannot approve requests from another department.",
            403,
        )

    if purchase_request.status != "Pending HOD":
        return error(
            "This request is not waiting for HOD approval."
        )

    data = request.get_json(silent=True) or {}

    decision = (data.get("decision") or "").strip().lower()
    comments = (data.get("comments") or "").strip()

    if decision not in ["approve", "reject"]:
        return error("Decision must be approve or reject.")

    purchase_request.hod_comment = comments
    purchase_request.hod_approved_at = datetime.utcnow()

    if decision == "approve":
        purchase_request.status = "Pending Admin"
    else:
        purchase_request.status = "Rejected by HOD"

    try:
        save_approval(
            request_id,
            user.id,
            decision,
            comments,
        )
        db.session.commit()

    except Exception:
        db.session.rollback()
        app.logger.exception("HOD approval failed.")
        return error("Could not save HOD decision.", 500)

    return jsonify({
        "success": True,
        "message": (
            "Request approved by HOD."
            if decision == "approve"
            else "Request rejected by HOD."
        ),
        "request": request_json(purchase_request),
    })


# --------------------------------------------------
# ADMIN APPROVAL
# --------------------------------------------------

@app.post("/api/requests/<int:request_id>/admin-decision")
@jwt_required()
def admin_decision(request_id):
    user = current_user()

    if not user or user.role != "Admin":
        return error("Only Admin can make this decision.", 403)

    purchase_request = db.session.get(
        PurchaseRequest,
        request_id,
    )

    if not purchase_request:
        return error("Purchase request not found.", 404)

    if purchase_request.status != "Pending Admin":
        return error(
            "This request is not waiting for Admin approval."
        )

    data = request.get_json(silent=True) or {}

    decision = (data.get("decision") or "").strip().lower()
    comments = (data.get("comments") or "").strip()

    if decision not in ["approve", "reject"]:
        return error("Decision must be approve or reject.")

    purchase_request.admin_comment = comments
    purchase_request.admin_approved_at = datetime.utcnow()

    if decision == "approve":
        purchase_request.status = "Approved"
    else:
        purchase_request.status = "Rejected by Admin"

    try:
        save_approval(
            request_id,
            user.id,
            decision,
            comments,
        )
        db.session.commit()

    except Exception:
        db.session.rollback()
        app.logger.exception("Admin approval failed.")
        return error("Could not save Admin decision.", 500)

    return jsonify({
        "success": True,
        "message": (
            "Request approved by Admin."
            if decision == "approve"
            else "Request rejected by Admin."
        ),
        "request": request_json(purchase_request),
    })


# --------------------------------------------------
# DATABASE INITIALIZATION AND DEMO DATA
# --------------------------------------------------

@app.cli.command("init-db")
def init_db():
    db.create_all()

    department = Department.query.filter_by(
        name="Computer Science"
    ).first()

    if not department:
        department = Department(
            name="Computer Science"
        )
        db.session.add(department)
        db.session.commit()

    demo_users = [
        {
            "name": "LabMart Admin",
            "email": "admin@labmart.edu",
            "password": "Admin@123",
            "role": "Admin",
        },
        {
            "name": "Computer Science HOD",
            "email": "hod@labmart.edu",
            "password": "Hod@123",
            "role": "HOD",
        },
        {
            "name": "Faculty Member",
            "email": "faculty@labmart.edu",
            "password": "Faculty@123",
            "role": "Faculty",
        },
        {
            "name": "Lab Assistant",
            "email": "labassistant@labmart.edu",
            "password": "Lab@123",
            "role": "Lab Assistant",
        },
    ]

    for details in demo_users:
        existing_user = User.query.filter_by(
            email=details["email"]
        ).first()

        if not existing_user:
            new_user = User(
                name=details["name"],
                email=details["email"],
                role=details["role"],
                department_id=department.id,
                active=True,
            )

            new_user.set_password(details["password"])
            db.session.add(new_user)

    demo_products = [
        {
            "name": "Compound Microscope",
            "category": "Optical Equipment",
            "description": "Laboratory compound microscope.",
            "unit": "Piece",
            "price": 8500,
            "stock": 10,
        },
        {
            "name": "Glass Beaker Set",
            "category": "Glassware",
            "description": "Laboratory glass beaker set.",
            "unit": "Set",
            "price": 1200,
            "stock": 50,
        },
        {
            "name": "Digital Multimeter",
            "category": "Electrical Equipment",
            "description": "Digital electrical measurement device.",
            "unit": "Piece",
            "price": 1800,
            "stock": 15,
        },
        {
            "name": "Laboratory Test Tubes",
            "category": "Glassware",
            "description": "Laboratory test tube pack.",
            "unit": "Pack",
            "price": 450,
            "stock": 100,
        },
        {
            "name": "Safety Goggles",
            "category": "Safety Equipment",
            "description": "Protective laboratory safety goggles.",
            "unit": "Piece",
            "price": 250,
            "stock": 75,
        },
        {
            "name": "Digital Weighing Balance",
            "category": "Measuring Equipment",
            "description": "Precision digital weighing balance.",
            "unit": "Piece",
            "price": 4200,
            "stock": 8,
        },
    ]

    for details in demo_products:
        existing_product = Product.query.filter_by(
            name=details["name"]
        ).first()

        if not existing_product:
            db.session.add(
                Product(
                    **details,
                    active=True,
                )
            )

    db.session.commit()

    print("LabMart database initialized successfully!")
    print("Demo department: Computer Science")
    print("Demo users and products created.")


# --------------------------------------------------
# RUN APPLICATION
# --------------------------------------------------

if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True,
    )
