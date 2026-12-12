import sqlite3
import json
import os
import datetime
from flask import Flask, render_template, request, jsonify, redirect, url_for, flash, session

app = Flask(__name__)

# مفتاح تشفير آمن لضمان حماية جلسات العمل والمستخدمين
app.secret_key = os.environ.get('SECRET_KEY', 'secure_rayan_restaurant_key_9988776655')

# بيانات الدخول للوحة التحكم
ADMIN_USERNAME = 'Muslim715'
ADMIN_PASSWORD = 'Muslim.alomar715669!'

DATABASE = 'restaurant.db'

def get_db():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn

def init_db():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS categories (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE NOT NULL
        )
    ''')
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT,
            price REAL NOT NULL,
            category_id INTEGER,
            unit_type TEXT NOT NULL, -- 'sandwich', 'meal', 'weight', 'count'
            is_available INTEGER DEFAULT 1,
            FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE CASCADE
        )
    ''')
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_number INTEGER NOT NULL,
            items_json TEXT NOT NULL,
            notes TEXT,
            total_price REAL NOT NULL,
            status TEXT DEFAULT 'pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    cursor.execute("SELECT COUNT(*) FROM categories")
    if cursor.fetchone() == 0:
        cursor.execute("INSERT INTO categories (name) VALUES (?)", ("مشاوي",))
        cursor.execute("INSERT INTO categories (name) VALUES (?)", ("شاورما",))
        cursor.execute("INSERT INTO categories (name) VALUES (?)", ("مقبلات وحمص",))
        cursor.execute("INSERT INTO categories (name) VALUES (?)", ("مشروبات باردة",))
        conn.commit()
        
    cursor.execute("SELECT COUNT(*) FROM items")
    if cursor.fetchone() == 0:
        cursor.execute("SELECT id, name FROM categories")
        cats = {row['name']: row['id'] for row in cursor.fetchall()}
        
        cursor.execute("""
            INSERT INTO items (name, description, price, category_id, unit_type, is_available) 
            VALUES (?, ?, ?, ?, ?, ?)
        """, ("كباب لحم مشكل بلدي", "سيخ لحم كباب مفروم متبل بالبهارات والخلطة الخاصة مشوي على الفحم", 450.0, cats["مشاوي"], "weight", 1))
        
        cursor.execute("""
            INSERT INTO items (name, description, price, category_id, unit_type, is_available) 
            VALUES (?, ?, ?, ?, ?, ?)
        """, ("سندويش شاورما سوبر دبل", "سندويش شاورما دجاج بخبز الصاج المميز مع زيادة ثوم ومخلل", 45.0, cats["شاورما"], "sandwich", 1))
        
        cursor.execute("""
            INSERT INTO items (name, description, price, category_id, unit_type, is_available) 
            VALUES (?, ?, ?, ?, ?, ?)
        """, ("وجبة شاورما عربي فرط دبل", "وجبة شاورما عربي مقطعة مع بطاطس مقلية، صوص ثومية متبل ومخلل", 110.0, cats["شاورما"], "meal", 1))
        
        cursor.execute("""
            INSERT INTO items (name, description, price, category_id, unit_type, is_available) 
            VALUES (?, ?, ?, ?, ?, ?)
        """, ("صحن حمص ناعم باللحمة", "حمص شامي ناعم مضاف إليه قطع لحم العجل المقلية مع المكسرات", 75.0, cats["مقبلات وحمص"], "meal", 1))
        
        cursor.execute("""
            INSERT INTO items (name, description, price, category_id, unit_type, is_available) 
            VALUES (?, ?, ?, ?, ?, ?)
        """, ("كوكا كولا علبة", "مشروب غازي بارد ومنعش 330 مل", 15.0, cats["مشروبات باردة"], "count", 1))
        conn.commit()
    conn.close()

init_db()

@app.after_request
def add_header(r):
    r.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    r.headers["Pragma"] = "no-cache"
    r.headers["Expires"] = "0"
    return r

def is_in_period(created_at_str, period):
    try:
        dt = datetime.datetime.strptime(created_at_str, "%Y-%m-%d %H:%M:%S")
    except Exception:
        try:
            dt = datetime.datetime.strptime(created_at_str.split("."), "%Y-%m-%d %H:%M:%S")
        except Exception:
            return True
    
    now = datetime.datetime.now()
    if period == 'daily':
        return dt.date() == now.date()
    elif period == 'weekly':
        return now.date() - dt.date() <= datetime.timedelta(days=7)
    elif period == 'monthly':
        return dt.year == now.year and dt.month == now.month
    elif period == 'yearly':
        return dt.year == now.year
    return True

@app.route('/login', methods=['GET', 'POST'])
def login():
    if session.get('logged_in'):
        return redirect(url_for('admin_orders'))
        
    if request.method == 'POST':
        username = request.form.get('username')
        password = request.form.get('password')
        
        if username == ADMIN_USERNAME and password == ADMIN_PASSWORD:
            session['logged_in'] = True
            flash('تم تسجيل الدخول بنجاح.', 'success')
            return redirect(url_for('admin_orders'))
        else:
            flash('خطأ في اسم المستخدم أو كلمة المرور!', 'danger')
            
    return render_template('login.html')

@app.route('/logout')
def logout():
    session.pop('logged_in', None)
    flash('تم تسجيل الخروج بنجاح.', 'success')
    return redirect(url_for('login'))

@app.route('/')
def index():
    conn = get_db()
    cursor = conn.cursor()
    categories = cursor.execute("SELECT * FROM categories").fetchall()
    items = cursor.execute("SELECT * FROM items").fetchall()
    conn.close()
    
    menu = {}
    for cat in categories:
        cat_items = [item for item in items if item['category_id'] == cat['id']]
        menu[cat['id']] = {
            'id': cat['id'],
            'name': cat['name'],
            'items': cat_items
        }
    return render_template('index.html', menu=menu)

@app.route('/api/orders', methods=['POST'])
def create_order():
    try:
        data = request.json
        items = data.get('items', [])
        notes = data.get('notes', '')
        
        if not items:
            return jsonify({'success': False, 'message': 'السلة فارغة.'}), 400
            
        conn = get_db()
        cursor = conn.cursor()
        
        cursor.execute("SELECT MAX(order_number) AS max_num FROM orders")
        row = cursor.fetchone()
        max_val = row['max_num'] if row else None
        
        if max_val is None or max_val >= 999:
            order_number = 100
        else:
            order_number = max_val + 1
            
        total_price = 0.0
        validated_items = []
        
        for cart_item in items:
            item_id = cart_item['id']
            qty = float(cart_item['quantity'])
            
            db_item = cursor.execute("SELECT * FROM items WHERE id = ? AND is_available = 1", (item_id,)).fetchone()
            if not db_item:
                conn.close()
                return jsonify({'success': False, 'message': f"عذراً، المنتج '{cart_item.get('name', '')}' أصبح غير متوفر حالياً."}), 400
            
            unit_price = db_item['price']
            item_total = unit_price * qty
            total_price += item_total
            
            validated_items.append({
                'id': db_item['id'],
                'name': db_item['name'],
                'price': db_item['price'],
                'quantity': qty,
                'unit_type': db_item['unit_type'],
                'total': item_total
            })
            
        items_json = json.dumps(validated_items, ensure_ascii=False)
        
        cursor.execute("""
            INSERT INTO orders (order_number, items_json, notes, total_price, status)
            VALUES (?, ?, ?, ?, 'pending')
        """, (order_number, items_json, notes, total_price))
        
        conn.commit()
        conn.close()
        
        return jsonify({
            'success': True, 
            'order_number': order_number, 
            'total_price': total_price
        })
    except Exception as e:
        return jsonify({'success': False, 'message': f'حدث خطأ في النظام: {str(e)}'}), 500

@app.route('/admin')
def admin_orders():
    if not session.get('logged_in'):
        return redirect(url_for('login'))
        
    conn = get_db()
    orders = conn.execute("SELECT * FROM orders ORDER BY id DESC LIMIT 100").fetchall()
    parsed_orders = []
    for ord in orders:
        ord_dict = dict(ord)
        ord_dict['items'] = json.loads(ord_dict['items_json'])
        parsed_orders.append(ord_dict)
    conn.close()
    return render_template('admin_orders.html', orders=parsed_orders)

@app.route('/admin/orders/delete/<int:id>', methods=['POST'])
def delete_order(id):
    if not session.get('logged_in'):
        return jsonify({'success': False, 'message': 'غير مصرح'}), 403
    conn = get_db()
    conn.execute("DELETE FROM orders WHERE id = ?", (id,))
    conn.commit()
    conn.close()
    return jsonify({'success': True})

@app.route('/admin/orders/delete-all', methods=['POST'])
def delete_all_orders():
    if not session.get('logged_in'):
        return jsonify({'success': False, 'message': 'غير مصرح'}), 403
    conn = get_db()
    conn.execute("DELETE FROM orders")
    conn.commit()
    conn.close()
    return jsonify({'success': True})

@app.route('/admin/menu')
def admin_menu():
    if not session.get('logged_in'):
        return redirect(url_for('login'))
        
    conn = get_db()
    categories = conn.execute("SELECT * FROM categories").fetchall()
    items = conn.execute("""
        SELECT items.*, categories.name as category_name 
        FROM items 
        LEFT JOIN categories ON items.category_id = categories.id
    """).fetchall()
    conn.close()
    return render_template('admin_menu.html', categories=categories, items=items)

@app.route('/admin/categories/add', methods=['POST'])
def add_category():
    if not session.get('logged_in'): return redirect(url_for('login'))
    name = request.form.get('name', '').strip()
    if name:
        try:
            conn = get_db()
            conn.execute("INSERT INTO categories (name) VALUES (?)", (name,))
            conn.commit()
            conn.close()
            flash('تم إضافة مجموعة جديدة بنجاح.', 'success')
        except sqlite3.IntegrityError:
            flash('فشل في الإضافة، اسم المجموعة مكرر.', 'danger')
    return redirect(url_for('admin_menu'))

@app.route('/admin/categories/edit/<int:id>', methods=['POST'])
def edit_category(id):
    if not session.get('logged_in'): return redirect(url_for('login'))
    name = request.form.get('name', '').strip()
    if name:
        try:
            conn = get_db()
            conn.execute("UPDATE categories SET name = ? WHERE id = ?", (name, id))
            conn.commit()
            conn.close()
            flash('تم تعديل اسم المجموعة بنجاح.', 'success')
        except sqlite3.IntegrityError:
            flash('فشل التعديل، الاسم الجديد مكرر في المجموعات.', 'danger')
    return redirect(url_for('admin_menu'))

@app.route('/admin/categories/delete/<int:id>', methods=['POST'])
def delete_category(id):
    if not session.get('logged_in'): return redirect(url_for('login'))
    conn = get_db()
    conn.execute("DELETE FROM categories WHERE id = ?", (id,))
    conn.commit()
    conn.close()
    flash('تم حذف المجموعة وكل الوجبات المرتبطة بها بنجاح.', 'success')
    return redirect(url_for('admin_menu'))

@app.route('/admin/items/add', methods=['POST'])
def add_item():
    if not session.get('logged_in'): return redirect(url_for('login'))
    name = request.form.get('name', '').strip()
    description = request.form.get('description', '').strip()
    try:
        price = float(request.form.get('price', 0))
    except ValueError:
        price = 0.0
    category_id = int(request.form.get('category_id', 0))
    unit_type = request.form.get('unit_type', 'meal')
    is_available = 1 if request.form.get('is_available') else 0
    
    if name and price > 0 and category_id > 0:
        conn = get_db()
        conn.execute("""
            INSERT INTO items (name, description, price, category_id, unit_type, is_available)
            VALUES (?, ?, ?, ?, ?, ?)
        """, (name, description, price, category_id, unit_type, is_available))
        conn.commit()
        conn.close()
        flash('تمت إضافة المنتج الجديد بنجاح.', 'success')
    else:
        flash('خطأ في المدخلات. يرجى ملء الحقول المطلوبة.', 'danger')
    return redirect(url_for('admin_menu'))

@app.route('/admin/items/edit/<int:id>', methods=['POST'])
def edit_item(id):
    if not session.get('logged_in'): return redirect(url_for('login'))
    name = request.form.get('name', '').strip()
    description = request.form.get('description', '').strip()
    try:
        price = float(request.form.get('price', 0))
    except ValueError:
        price = 0.0
    category_id = int(request.form.get('category_id', 0))
    unit_type = request.form.get('unit_type', 'meal')
    is_available = 1 if request.form.get('is_available') else 0
    
    if name and price > 0 and category_id > 0:
        conn = get_db()
        conn.execute("""
            UPDATE items 
            SET name = ?, description = ?, price = ?, category_id = ?, unit_type = ?, is_available = ?
            WHERE id = ?
        """, (name, description, price, category_id, unit_type, is_available, id))
        conn.commit()
        conn.close()
        flash('تم تحديث تفاصيل المنتج بنجاح.', 'success')
    return redirect(url_for('admin_menu'))

@app.route('/admin/items/delete/<int:id>', methods=['POST'])
def delete_item(id):
    if not session.get('logged_in'): return redirect(url_for('login'))
    conn = get_db()
    conn.execute("DELETE FROM items WHERE id = ?", (id,))
    conn.commit()
    conn.close()
    flash('تم حذف المنتج بنجاح.', 'success')
    return redirect(url_for('admin_menu'))

@app.route('/admin/orders/update/<int:id>', methods=['POST'])
def update_order_status(id):
    if not session.get('logged_in'):
        return jsonify({'success': False, 'message': 'غير مصرح بالدخول'}), 403
    status = request.form.get('status', 'pending')
    if status in ['pending', 'preparing', 'completed', 'cancelled']:
        conn = get_db()
        conn.execute("UPDATE orders SET status = ? WHERE id = ?", (status, id))
        conn.commit()
        conn.close()
        return jsonify({'success': True, 'status': status})
    return jsonify({'success': False, 'message': 'حالة غير معروفة'}), 400

@app.route('/admin/orders/check-new', methods=['GET'])
def check_new_orders():
    if not session.get('logged_in'):
        return jsonify({'success': False, 'message': 'غير مصرح'}), 403
    last_id = request.args.get('last_id', 0, type=int)
    conn = get_db()
    new_orders = conn.execute("SELECT * FROM orders WHERE id > ? ORDER BY id DESC", (last_id,)).fetchall()
    parsed_orders = []
    for ord in new_orders:
        ord_dict = dict(ord)
        ord_dict['items'] = json.loads(ord_dict['items_json'])
        parsed_orders.append(ord_dict)
    conn.close()
    return jsonify({'orders': parsed_orders})

@app.route('/admin/orders/print/<int:id>')
def print_receipt(id):
    if not session.get('logged_in'):
        return redirect(url_for('login'))
    conn = get_db()
    order = conn.execute("SELECT * FROM orders WHERE id = ?", (id,)).fetchone()
    conn.close()
    if order:
        order_dict = dict(order)
        order_dict['items'] = json.loads(order_dict['items_json'])
        return render_template('print_receipt.html', order=order_dict)
    return "عذراً، الطلب غير موجود.", 404

def calculate_sales_report(period='daily'):
    conn = get_db()
    orders = conn.execute("SELECT * FROM orders ORDER BY id DESC").fetchall()
    conn.close()
    
    filtered_orders = []
    total_sales = 0.0
    
    for ord in orders:
        if is_in_period(ord['created_at'], period):
            filtered_orders.append(ord)
            total_sales += ord['total_price']
            
    items_sales = {}
    
    for ord in filtered_orders:
        items = json.loads(ord['items_json'])
        for it in items:
            name = it['name']
            unit_type = it['unit_type']
            qty = it['quantity']
            total = it['total']
            
            if unit_type == 'weight':
                key = (name, 'weight', qty)
                single_price = it['price'] * qty
                if key not in items_sales:
                    items_sales[key] = {
                        'name': name,
                        'unit_type': 'weight',
                        'portion': qty,
                        'times_sold': 0,
                        'single_price': single_price,
                        'total_price': 0.0
                    }
                items_sales[key]['times_sold'] += 1
                items_sales[key]['total_price'] += total
            else:
                key = (name, unit_type, None)
                single_price = it['price']
                if key not in items_sales:
                    items_sales[key] = {
                        'name': name,
                        'unit_type': unit_type,
                        'portion': None,
                        'times_sold': 0,
                        'single_price': single_price,
                        'total_price': 0.0
                    }
                items_sales[key]['times_sold'] += qty
                items_sales[key]['total_price'] += total
                
    sales_list = list(items_sales.values())
    sales_list.sort(key=lambda x: x['total_price'], reverse=True)
    
    return sales_list, total_sales, len(filtered_orders)

@app.route('/admin/sales')
def admin_sales():
    if not session.get('logged_in'):
        return redirect(url_for('login'))
    period = request.args.get('period', 'daily')
    sales_list, total_sales, orders_count = calculate_sales_report(period)
    
    period_label = 'يومي'
    if period == 'weekly': period_label = 'أسبوعي'
    elif period == 'monthly': period_label = 'شهري'
    elif period == 'yearly': period_label = 'سنوي'
    
    return render_template('admin_sales.html', 
                           sales_list=sales_list, 
                           total_sales=total_sales, 
                           orders_count=orders_count, 
                           period=period,
                           period_label=period_label)

@app.route('/admin/sales/print')
def print_sales():
    if not session.get('logged_in'):
        return redirect(url_for('login'))
    period = request.args.get('period', 'daily')
    sales_list, total_sales, orders_count = calculate_sales_report(period)
    
    period_label = 'يومي'
    if period == 'weekly': period_label = 'أسبوعي'
    elif period == 'monthly': period_label = 'شهري'
    elif period == 'yearly': period_label = 'سنوي'
    
    current_time = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    
    return render_template('print_sales.html', 
                           sales_list=sales_list, 
                           total_sales=total_sales, 
                           orders_count=orders_count, 
                           period=period,
                           period_label=period_label,
                           current_time=current_time)

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)