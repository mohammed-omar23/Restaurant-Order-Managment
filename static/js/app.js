// إدارة سلة طلبات زبائن مطعم الريان - كود نظيف 100% وخالي من السكربتات المدمجة
let cart = [];

document.addEventListener('DOMContentLoaded', () => {
    // استعادة السلة المخزنة سابقاً للمستخدم
    const savedCart = localStorage.getItem('rayan_restaurant_cart');
    if (savedCart) {
        cart = JSON.parse(savedCart);
        updateCartUI();
    }

    // ربط مستمعات الأحداث التفاعلية (Event Delegation & Listeners)
    bindUIEvents();
});

function bindUIEvents() {
    // 1. تبويبات التصنيفات والفلترة
    document.querySelectorAll('.category-tabs .tab-btn').forEach(btn => {
        btn.addEventListener('click', (event) => {
            document.querySelectorAll('.category-tabs .tab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            const catId = btn.getAttribute('data-category-id') || 'all';
            filterCategory(catId);
        });
    });

    // 2. تصفية الكل بالضغط على "الكل"
    const tabAll = document.getElementById('tab-all');
    if (tabAll) {
        tabAll.addEventListener('click', () => {
            document.querySelectorAll('.category-tabs .tab-btn').forEach(b => b.classList.remove('active'));
            tabAll.classList.add('active');
            filterCategory('all');
        });
    }

    // 3. أزرار إضافة الوجبات للسلة
    document.querySelectorAll('.add-to-cart-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = parseInt(btn.getAttribute('data-id'));
            const name = btn.getAttribute('data-name');
            const price = parseFloat(btn.getAttribute('data-price'));
            const unitType = btn.getAttribute('data-unit-type');
            addToCart(id, name, price, unitType);
        });
    });

    // 4. زر إرسال الطلب للمطبخ
    const checkoutBtn = document.getElementById('checkoutBtn');
    if (checkoutBtn) {
        checkoutBtn.addEventListener('click', submitOrder);
    }

    // 5. زر إغلاق نافذة النجاح المنبثقة
    const closeModalBtn = document.getElementById('closeModalBtn');
    if (closeModalBtn) {
        closeModalBtn.addEventListener('click', closeModal);
    }
}

function filterCategory(catClass) {
    const foodCards = document.querySelectorAll('.food-card');
    foodCards.forEach(card => {
        if (catClass === 'all') {
            card.style.display = 'block';
        } else {
            if (card.getAttribute('data-category') === catClass) {
                card.style.display = 'block';
            } else {
                card.style.display = 'none';
            }
        }
    });
}

function addToCart(id, name, price, unitType) {
    const qtyElement = document.getElementById(`qty-${id}`);
    if (!qtyElement) return;

    let quantity = parseFloat(qtyElement.value);
    if (isNaN(quantity) || quantity <= 0) {
        alert('يرجى تحديد كمية صالحة قبل الإضافة.');
        return;
    }

    const existingIndex = cart.findIndex(item => item.id === id);
    if (existingIndex > -1) {
        if (unitType === 'weight') {
            cart[existingIndex].quantity = quantity;
        } else {
            cart[existingIndex].quantity += quantity;
        }
    } else {
        cart.push({
            id: id,
            name: name,
            price: price,
            quantity: quantity,
            unit_type: unitType
        });
    }

    saveCart();
    updateCartUI();
}

window.removeFromCart = function(id) {
    cart = cart.filter(item => item.id !== id);
    saveCart();
    updateCartUI();
};

function saveCart() {
    localStorage.setItem('rayan_restaurant_cart', JSON.stringify(cart));
}

function updateCartUI() {
    const cartItemsContainer = document.getElementById('cartItems');
    const cartCountElement = document.getElementById('cartCount');
    const cartTotalElement = document.getElementById('cartTotal');
    const checkoutBtn = document.getElementById('checkoutBtn');

    if (!cartItemsContainer) return;

    cartCountElement.textContent = `${cart.length} عناصر`;

    if (cart.length === 0) {
        cartItemsContainer.innerHTML = `
            <p class="empty-cart-text">
                <i class="fa-solid fa-basket-shopping empty-icon"></i> 
                السلة فارغة تماماً. اختر من وجباتنا اللذيذة بالأعلى!
            </p>
        `;
        cartTotalElement.textContent = '0.00 ل.س';
        checkoutBtn.disabled = true;
        return;
    }

    let html = '';
    let grandTotal = 0.0;

    cart.forEach(item => {
        let itemTotal = item.price * item.quantity;
        grandTotal += itemTotal;

        let unitLabel = '';
        if (item.unit_type === 'sandwich') unitLabel = 'سندويش';
        else if (item.unit_type === 'meal') unitLabel = 'وجبة';
        else if (item.unit_type === 'count') unitLabel = 'عدد';
        else unitLabel = 'كيلو';

        html += `
            <div class="cart-item">
                <div class="cart-item-info">
                    <div class="cart-item-name">${item.name}</div>
                    <div class="cart-item-meta">${item.quantity} ${unitLabel} &times; ${item.price.toFixed(2)} ل.س</div>
                </div>
                <div class="cart-item-price">${itemTotal.toFixed(2)} ل.س</div>
                <button class="remove-item-btn" onclick="removeFromCart(${item.id})" title="إزالة">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </div>
        `;
    });

    cartItemsContainer.innerHTML = html;
    cartTotalElement.textContent = `${grandTotal.toFixed(2)} ل.س`;
    checkoutBtn.disabled = false;
}

function submitOrder() {
    if (cart.length === 0) return;

    const notes = document.getElementById('orderNotes').value;
    const checkoutBtn = document.getElementById('checkoutBtn');
    checkoutBtn.disabled = true;
    checkoutBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جاري إرسال الطلب...';

    fetch('/api/orders', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            items: cart,
            notes: notes
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            cart = [];
            saveCart();
            updateCartUI();
            document.getElementById('orderNotes').value = '';

            document.getElementById('modalOrderNumber').textContent = `#${data.order_number}`;
            document.getElementById('modalOrderTotal').textContent = `${data.total_price.toFixed(2)} ل.س`;
            document.getElementById('successModal').style.display = 'block';
        } else {
            alert('خطأ أثناء تقديم الطلب: ' + data.message);
        }
    })
    .catch(error => {
        console.error('Network Error:', error);
        alert('فشل في الاتصال بمخدم الكاشير، تأكد من أن السيرفر يعمل على منفذ 5000.');
    })
    .finally(() => {
        checkoutBtn.disabled = false;
        checkoutBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> إرسال الطلب للمطبخ';
    });
}

function closeModal() {
    document.getElementById('successModal').style.display = 'none';
}