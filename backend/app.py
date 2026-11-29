import os
import uuid
from pathlib import Path
from decimal import Decimal, InvalidOperation

from flask import Flask, jsonify, request
from flask_cors import CORS

from dotenv import load_dotenv
import psycopg2
from psycopg2.extras import RealDictCursor

from werkzeug.security import generate_password_hash, check_password_hash


# =====================================================
# FLASK CONFIGURATION
# =====================================================

app = Flask(__name__)
CORS(app)


# =====================================================
# SUPABASE DATABASE CONNECTION
# =====================================================

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

DATABASE_URL = os.getenv("DATABASE_URL")


def get_connection():
    if not DATABASE_URL:
        raise RuntimeError("DATABASE_URL is missing from .env")

    return psycopg2.connect(
        DATABASE_URL,
        cursor_factory=RealDictCursor,
        sslmode="require"
    )


# =====================================================
# HELPER FUNCTIONS
# =====================================================

def money(value, default=Decimal("0.00")):
    try:
        return Decimal(str(value)).quantize(Decimal("0.01"))
    except (InvalidOperation, TypeError, ValueError):
        return default


def generate_order_id():
    return "SM" + uuid.uuid4().hex[:10].upper()


# =====================================================
# HOME ROUTE
# =====================================================

@app.route("/")
def home():
    return jsonify({
        "status": "success",
        "message": "SmartMart AI Flask Backend is running!"
    })


# =====================================================
# HEALTH CHECK
# =====================================================

@app.route("/api/health", methods=["GET"])
def health():
    conn = None

    try:
        conn = get_connection()

        with conn.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()

        return jsonify({
            "status": "success",
            "message": "Supabase connected successfully!"
        }), 200

    except Exception:
        app.logger.exception("Health check failed")

        return jsonify({
            "status": "error",
            "message": "Database connection failed."
        }), 500

    finally:
        if conn:
            conn.close()


# =====================================================
# GET PRODUCTS
# =====================================================

@app.route("/api/products", methods=["GET"])
def get_products():
    conn = None

    try:
        conn = get_connection()

        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT
                    id,
                    name,
                    category,
                    price,
                    stock,
                    emoji,
                    image_url
                FROM products
                ORDER BY id
            """)

            products = cursor.fetchall()

        return jsonify({
            "status": "success",
            "products": products
        }), 200

    except Exception:
        app.logger.exception("Products error")

        return jsonify({
            "status": "error",
            "message": "Unable to fetch products."
        }), 500

    finally:
        if conn:
            conn.close()


# =====================================================
# REGISTER
# =====================================================

@app.route("/api/register", methods=["POST"])
def register():

    data = request.get_json(silent=True) or {}

    name = data.get("name", "").strip()
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not name or not email or not password:
        return jsonify({
            "status": "error",
            "message": "Name, email and password are required."
        }), 400

    if len(password) < 8:
        return jsonify({
            "status": "error",
            "message": "Password must contain at least 8 characters."
        }), 400

    conn = None

    try:
        conn = get_connection()

        with conn.cursor() as cursor:

            cursor.execute(
                "SELECT id FROM users WHERE email = %s",
                (email,)
            )

            existing_user = cursor.fetchone()

            if existing_user:
                return jsonify({
                    "status": "error",
                    "message": "Email already registered."
                }), 409

            password_hash = generate_password_hash(password)

            cursor.execute("""
                INSERT INTO users (name, email, password)
                VALUES (%s, %s, %s)
            """, (
                name,
                email,
                password_hash
            ))

        conn.commit()

        return jsonify({
            "status": "success",
            "message": "Registration successful."
        }), 201

    except Exception:
        if conn:
            conn.rollback()

        app.logger.exception("Registration error")

        return jsonify({
            "status": "error",
            "message": "Unable to register account."
        }), 500

    finally:
        if conn:
            conn.close()


# =====================================================
# LOGIN
# =====================================================

@app.route("/api/login", methods=["POST"])
def login():

    data = request.get_json(silent=True) or {}

    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not email or not password:
        return jsonify({
            "status": "error",
            "message": "Email and password are required."
        }), 400

    conn = None

    try:
        conn = get_connection()

        with conn.cursor() as cursor:

            cursor.execute("""
                SELECT id, name, email, password
                FROM users
                WHERE email = %s
            """, (email,))

            user = cursor.fetchone()

        if not user:
            return jsonify({
                "status": "error",
                "message": "Invalid email or password."
            }), 401

        stored_password = user["password"]

        # Check hashed passwords
        password_valid = False

        try:
            password_valid = check_password_hash(
                stored_password,
                password
            )
        except (ValueError, TypeError):
            password_valid = False

        # Compatibility for an old account that stored a plain password.
        # Upgrade that password to a hash after a successful login.
        if not password_valid and stored_password == password:

            new_hash = generate_password_hash(password)

            with conn.cursor() as cursor:
                cursor.execute("""
                    UPDATE users
                    SET password = %s
                    WHERE id = %s
                """, (
                    new_hash,
                    user["id"]
                ))

            conn.commit()
            password_valid = True

        if not password_valid:
            return jsonify({
                "status": "error",
                "message": "Invalid email or password."
            }), 401

        return jsonify({
            "status": "success",
            "message": "Login successful.",
            "user": {
                "id": user["id"],
                "name": user["name"],
                "email": user["email"]
            }
        }), 200

    except Exception:
        if conn:
            conn.rollback()

        app.logger.exception("Login error")

        return jsonify({
            "status": "error",
            "message": "Unable to process login."
        }), 500

    finally:
        if conn:
            conn.close()


# =====================================================
# PLACE ORDER
# =====================================================

@app.route("/api/orders", methods=["POST"])
def place_order():

    data = request.get_json(silent=True) or {}

    customer_name = data.get("name") or data.get("customer_name")
    phone = data.get("phone")
    email = data.get("email")
    address = data.get("address")

    cart = data.get("cart", [])

    payment_method = data.get("payment_method", "Unknown")

    user_id = data.get("user_id")

    if not customer_name or not phone or not address:
        return jsonify({
            "status": "error",
            "message": "Name, phone and address are required."
        }), 400

    if not isinstance(cart, list) or not cart:
        return jsonify({
            "status": "error",
            "message": "Your cart is empty."
        }), 400

    conn = None

    try:
        conn = get_connection()

        subtotal = Decimal("0.00")
        order_items = []

        # ---------------------------------------------
        # CHECK PRODUCT STOCK AND PRICE
        # ---------------------------------------------

        with conn.cursor() as cursor:

            for item in cart:

                product_id = item.get("product_id", item.get("id"))

                quantity = item.get("quantity", item.get("qty", 0))

                try:
                    product_id = int(product_id)
                    quantity = int(quantity)
                except (ValueError, TypeError):
                    conn.rollback()

                    return jsonify({
                        "status": "error",
                        "message": "Invalid product or quantity."
                    }), 400

                if quantity <= 0:
                    conn.rollback()

                    return jsonify({
                        "status": "error",
                        "message": "Quantity must be greater than zero."
                    }), 400

                # Lock product row while processing the order
                cursor.execute("""
                    SELECT id, name, price, stock
                    FROM products
                    WHERE id = %s
                    FOR UPDATE
                """, (product_id,))

                product = cursor.fetchone()

                if not product:
                    conn.rollback()

                    return jsonify({
                        "status": "error",
                        "message": "Product not found."
                    }), 404

                if product["stock"] < quantity:
                    conn.rollback()

                    return jsonify({
                        "status": "error",
                        "message": (
                            f"Insufficient stock for "
                            f"{product['name']}."
                        )
                    }), 400

                price = money(product["price"])

                item_total = price * quantity

                subtotal += item_total

                order_items.append({
                    "product_id": product["id"],
                    "product_name": product["name"],
                    "quantity": quantity,
                    "price": price
                })

            # ---------------------------------------------
            # CALCULATE TOTAL
            # ---------------------------------------------

            delivery_fee = money(data.get("delivery_fee", 0))
            discount = money(data.get("discount", 0))

            if delivery_fee < 0:
                delivery_fee = Decimal("0.00")

            if discount < 0:
                discount = Decimal("0.00")

            if discount > subtotal:
                discount = subtotal

            total = subtotal + delivery_fee - discount

            if total < 0:
                total = Decimal("0.00")

            external_order_id = generate_order_id()

            # ---------------------------------------------
            # INSERT ORDER
            # ---------------------------------------------

            cursor.execute("""
                INSERT INTO orders (
                    user_id,
                    order_id,
                    customer_name,
                    phone,
                    email,
                    address,
                    subtotal,
                    delivery_fee,
                    discount,
                    total,
                    status
                )
                VALUES (
                    %s, %s, %s, %s, %s,
                    %s, %s, %s, %s, %s, %s
                )
                RETURNING id
            """, (
                user_id,
                external_order_id,
                customer_name,
                phone,
                email,
                address,
                subtotal,
                delivery_fee,
                discount,
                total,
                "Pending"
            ))

            order = cursor.fetchone()

            database_order_id = order["id"]

            # ---------------------------------------------
            # INSERT ORDER ITEMS AND REDUCE STOCK
            # ---------------------------------------------

            for item in order_items:

                cursor.execute("""
                    INSERT INTO order_items (
                        order_id,
                        product_id,
                        product_name,
                        quantity,
                        price
                    )
                    VALUES (%s, %s, %s, %s, %s)
                """, (
                    database_order_id,
                    item["product_id"],
                    item["product_name"],
                    item["quantity"],
                    item["price"]
                ))

                cursor.execute("""
                    UPDATE products
                    SET stock = stock - %s
                    WHERE id = %s
                """, (
                    item["quantity"],
                    item["product_id"]
                ))

            # ---------------------------------------------
            # INSERT PAYMENT RECORD
            # ---------------------------------------------

            cursor.execute("""
                INSERT INTO payments (
                    order_id,
                    payment_method,
                    amount,
                    payment_status
                )
                VALUES (%s, %s, %s, %s)
            """, (
                database_order_id,
                payment_method,
                total,
                "Pending"
            ))

        conn.commit()

        return jsonify({
            "status": "success",
            "message": "Order placed successfully!",
            "order_id": external_order_id,
            "total": float(total)
        }), 201

    except Exception:
        if conn:
            conn.rollback()

        app.logger.exception("Order error")

        return jsonify({
            "status": "error",
            "message": "Unable to place order."
        }), 500

    finally:
        if conn:
            conn.close()


# =====================================================
# MY ORDERS
# =====================================================

@app.route("/api/my-orders", methods=["GET"])
def my_orders():

    phone = request.args.get("phone")
    user_id = request.args.get("user_id")

    if not phone and not user_id:
        return jsonify({
            "status": "error",
            "message": "Phone or user ID is required."
        }), 400

    conn = None

    try:
        conn = get_connection()

        with conn.cursor() as cursor:

            if user_id:

                cursor.execute("""
                    SELECT
                        o.id,
                        o.order_id,
                        o.customer_name,
                        o.phone,
                        o.email,
                        o.address,
                        o.subtotal,
                        o.delivery_fee,
                        o.discount,
                        o.total,
                        o.status,
                        o.created_at
                    FROM orders o
                    WHERE o.user_id = %s
                    ORDER BY o.created_at DESC
                """, (user_id,))

            else:

                cursor.execute("""
                    SELECT
                        o.id,
                        o.order_id,
                        o.customer_name,
                        o.phone,
                        o.email,
                        o.address,
                        o.subtotal,
                        o.delivery_fee,
                        o.discount,
                        o.total,
                        o.status,
                        o.created_at
                    FROM orders o
                    WHERE o.phone = %s
                    ORDER BY o.created_at DESC
                """, (phone,))

            orders = cursor.fetchall()

            # ---------------------------------------------
            # FETCH ITEMS FOR EACH ORDER
            # ---------------------------------------------

            for order in orders:

                cursor.execute("""
                    SELECT
                        product_id,
                        product_name,
                        quantity,
                        price
                    FROM order_items
                    WHERE order_id = %s
                """, (order["id"],))

                order["items"] = cursor.fetchall()

                cursor.execute("""
                    SELECT
                        payment_method,
                        amount,
                        payment_status
                    FROM payments
                    WHERE order_id = %s
                    ORDER BY id DESC
                    LIMIT 1
                """, (order["id"],))

                order["payment"] = cursor.fetchone()

        return jsonify({
            "status": "success",
            "orders": orders
        }), 200

    except Exception:
        app.logger.exception("My orders error")

        return jsonify({
            "status": "error",
            "message": "Unable to fetch orders."
        }), 500

    finally:
        if conn:
            conn.close()


# =====================================================
# CANCEL ORDER
# =====================================================

@app.route("/api/cancel-order", methods=["POST"])
def cancel_order():

    data = request.get_json(silent=True) or {}

    order_id = data.get("order_id")
    phone = data.get("phone")

    if not order_id:
        return jsonify({
            "status": "error",
            "message": "Order ID is required."
        }), 400

    conn = None

    try:
        conn = get_connection()

        with conn.cursor() as cursor:

            # ---------------------------------------------
            # FIND AND LOCK ORDER
            # ---------------------------------------------

            if phone:

                cursor.execute("""
                    SELECT id, order_id, status
                    FROM orders
                    WHERE order_id = %s
                    AND phone = %s
                    FOR UPDATE
                """, (
                    order_id,
                    phone
                ))

            else:

                cursor.execute("""
                    SELECT id, order_id, status
                    FROM orders
                    WHERE order_id = %s
                    FOR UPDATE
                """, (order_id,))

            order = cursor.fetchone()

            if not order:
                conn.rollback()

                return jsonify({
                    "status": "error",
                    "message": "Order not found."
                }), 404

            if order["status"] != "Pending":
                conn.rollback()

                return jsonify({
                    "status": "error",
                    "message": "Only pending orders can be cancelled."
                }), 400

            # ---------------------------------------------
            # FETCH ORDER ITEMS
            # ---------------------------------------------

            cursor.execute("""
                SELECT product_id, quantity
                FROM order_items
                WHERE order_id = %s
            """, (order["id"],))

            items = cursor.fetchall()

            # ---------------------------------------------
            # RESTORE PRODUCT STOCK
            # ---------------------------------------------

            for item in items:

                if item["product_id"] is not None:

                    cursor.execute("""
                        UPDATE products
                        SET stock = stock + %s
                        WHERE id = %s
                    """, (
                        item["quantity"],
                        item["product_id"]
                    ))

            # ---------------------------------------------
            # UPDATE ORDER STATUS
            # ---------------------------------------------

            cursor.execute("""
                UPDATE orders
                SET status = 'Cancelled'
                WHERE id = %s
            """, (order["id"],))

            # ---------------------------------------------
            # UPDATE PAYMENT STATUS
            # ---------------------------------------------

            cursor.execute("""
                UPDATE payments
                SET payment_status = 'Cancelled'
                WHERE order_id = %s
            """, (order["id"],))

        conn.commit()

        return jsonify({
            "status": "success",
            "message": "Order cancelled successfully."
        }), 200

    except Exception:
        if conn:
            conn.rollback()

        app.logger.exception("Cancel order error")

        return jsonify({
            "status": "error",
            "message": "Unable to cancel order."
        }), 500

    finally:
        if conn:
            conn.close()


# =====================================================
# RUN FLASK SERVER
# =====================================================

if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )