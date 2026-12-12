
from datetime import datetime
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash

db = SQLAlchemy()


class Department(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), unique=True, nullable=False)

    users = db.relationship("User", backref="department", lazy=True)


class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(150), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)

    role = db.Column(db.String(30), nullable=False)
    department_id = db.Column(db.Integer, db.ForeignKey("department.id"))

    active = db.Column(db.Boolean, default=True)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)


class Product(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(150), nullable=False)
    category = db.Column(db.String(100))
    description = db.Column(db.Text)
    unit = db.Column(db.String(30), default="Piece")
    price = db.Column(db.Float, nullable=False, default=0)
    stock = db.Column(db.Integer, default=0)
    image_url = db.Column(db.String(500))
    active = db.Column(db.Boolean, default=True)


class PurchaseRequest(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    request_number = db.Column(db.String(50), unique=True, nullable=False)

    requester_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    department_id = db.Column(db.Integer, db.ForeignKey("department.id"))

    purpose = db.Column(db.Text, nullable=False)
    status = db.Column(db.String(40), default="Pending HOD")

    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    hod_comment = db.Column(db.Text)
    hod_approved_at = db.Column(db.DateTime)

    admin_comment = db.Column(db.Text)
    admin_approved_at = db.Column(db.DateTime)

    requester = db.relationship("User", backref="purchase_requests")
    items = db.relationship(
        "PurchaseRequestItem",
        backref="purchase_request",
        cascade="all, delete-orphan"
    )


class PurchaseRequestItem(db.Model):
    id = db.Column(db.Integer, primary_key=True)

    request_id = db.Column(
        db.Integer,
        db.ForeignKey("purchase_request.id"),
        nullable=False
    )

    product_id = db.Column(db.Integer, db.ForeignKey("product.id"))
    quantity = db.Column(db.Integer, nullable=False)
    unit_price = db.Column(db.Float, nullable=False)

    product = db.relationship("Product")


class ApprovalHistory(db.Model):
    id = db.Column(db.Integer, primary_key=True)

    request_id = db.Column(
        db.Integer,
        db.ForeignKey("purchase_request.id"),
        nullable=False
    )

    approver_id = db.Column(db.Integer, db.ForeignKey("user.id"))
    action = db.Column(db.String(30), nullable=False)
    comments = db.Column(db.Text)

    created_at = db.Column(db.DateTime, default=datetime.utcnow)
