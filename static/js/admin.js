// لوحة تحكم وإدارة مبيعات مطعم الريان - شفرة مستقلة ومحميّة بالكامل
let lastOrderId = 0;

document.addEventListener('DOMContentLoaded', () => {
    const firstCard = document.querySelector('.order-card');
    if (firstCard) {
        lastOrderId = parseInt(firstCard.getAttribute('data-id'));
    }
    updateSummaryCounts();
    
    // المزامنة التلقائية الآمنة كل 15 ثانية للطلب الجديد
    if (document.getElementById('ordersContainer')) {
        setInterval(fetchNewOrders, 15000);
    }

    // ربط الأحداث ميكانيكياً بدون الحاجة إلى أكواد جافاسكريبت مدمجة في الـ HTML
    bindAdminEvents();
});

function bindAdminEvents() {
    // 1. البحث الحي الفوري برقم الطلب
    const searchInput = document.getElementById('orderSearchInput');
    if (searchInput) {
        searchInput.addEventListener('input', filterOrdersByNumber);
    }

    // 2. زر حذف كافة الطلبات من اللوحة
    const delAllBtn = document.getElementById('deleteAllOrdersBtn');
    if (delAllBtn) {
        delAllBtn.addEventListener('click', confirmDeleteAllOrders);
    }

    // 3. أزرار حذف الطلب وعمليات الحالات
    document.addEventListener('click', (e) => {
        const delBtn = e.target.closest('.delete-single-order-btn');
        if (delBtn) {
            const id = delBtn.getAttribute('data-id');
            confirmDeleteSingleOrder(id);
        }

        // أزرار الطباعة للطلب
        const printBtn = e.target.closest('.print-order-btn');
        if (printBtn) {
            const id = printBtn.getAttribute('data-id');
            printReceipt(id);
        }

        // أزرار تغيير حالة الطلب
        const statusBtn = e.target.closest('.change-status-btn');
        if (statusBtn) {
            const id = statusBtn.getAttribute('data-id');
            const status = statusBtn.getAttribute('data-status');
            updateStatus(id, status);
        }
    });

    // 4. إدارة النوافذ المنبثقة (Modals)
    document.querySelectorAll('[data-modal]').forEach(btn => {
        btn.addEventListener('click', () => {
            const modalId = btn.getAttribute('data-modal');
            openModal(modalId);
        });
    });

    document.querySelectorAll('[data-close]').forEach(btn => {
        btn.addEventListener('click', () => {
            const modalId = btn.getAttribute('data-close');
            closeModal(modalId);
        });
    });

    // 5. زر تعديل المجموعة
    document.querySelectorAll('.edit-cat-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-id');
            const name = btn.getAttribute('data-name');
            openEditCatModal(id, name);
        });
    });

    // 6. زر تعديل الوجبة
    document.querySelectorAll('.edit-item-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            openEditItemModalFromData(btn);
        });
    });

    // 7. زر طباعة تقرير الجرد
    const printSalesBtn = document.getElementById('printSalesReportBtn');
    if (printSalesBtn) {
        printSalesBtn.addEventListener('click', () => {
            const period = printSalesBtn.getAttribute('data-period');
            printSalesReport(period);
        });
    }

    // إغلاق النوافذ عند الضغط خارج المربع
    window.addEventListener('click', (event) => {
        if (event.target.classList.contains('admin-modal')) {
            event.target.style.display = "none";
        }
    });
}

function openModal(id) {
    const m = document.getElementById(id);
    if (m) m.style.display = "block";
}

function closeModal(id) {
    const m = document.getElementById(id);
    if (m) m.style.display = "none";
}

function openEditCatModal(id, name) {
    document.getElementById('editCatForm').action = "/admin/categories/edit/" + id;
    document.getElementById('edit_cat_name').value = name;
    openModal('editCatModal');
}

function openEditItemModalFromData(btn) {
    const id = btn.getAttribute('data-id');
    const name = btn.getAttribute('data-name');
    const desc = btn.getAttribute('data-description');
    const price = btn.getAttribute('data-price');
    const cat_id = btn.getAttribute('data-category');
    const unit_type = btn.getAttribute('data-unit');
    const is_available = btn.getAttribute('data-available');
    
    document.getElementById('editItemForm').action = "/admin/items/edit/" + id;
    document.getElementById('edit_item_name').value = name;
    document.getElementById('edit_item_desc').value = desc;
    document.getElementById('edit_item_price').value = price;
    document.getElementById('edit_item_cat').value = cat_id;
    document.getElementById('edit_item_unit').value = unit_type;
    document.getElementById('edit_item_available').checked = (is_available === "1");
    openModal('editItemModal');
}

function filterOrdersByNumber() {
    const query = document.getElementById('orderSearchInput').value.trim();
    const cards = document.querySelectorAll('.order-card');
    
    cards.forEach(card => {
        const orderNum = card.getAttribute('data-number');
        if (!query || orderNum.includes(query)) {
            card.style.display = 'flex';
        } else {
            card.style.display = 'none';
        }
    });
}

function confirmDeleteSingleOrder(id) {
    if (confirm('هل أنت متأكد من حذف هذا الطلب نهائياً من اللوحة وقاعدة البيانات؟')) {
        fetch(`/admin/orders/delete/${id}`, {
            method: 'POST'
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                const card = document.getElementById(`order-card-${id}`);
                if (card) card.remove();
                updateSummaryCounts();
                checkIfEmpty();
            } else {
                alert('فشل الحذف: ' + data.message);
            }
        })
        .catch(err => console.error('Error deleting order:', err));
    }
}

function confirmDeleteAllOrders() {
    if (confirm('تنبيه هام جداً!\nهل أنت متأكد من حذف كافة الطلبات من اللوحة نهائياً؟\nسيؤدي هذا إلى تصفير كافة طلباتك الحية والمبيعات والجرد.')) {
        fetch('/admin/orders/delete-all', {
            method: 'POST'
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                const container = document.getElementById('ordersContainer');
                if (container) {
                    container.innerHTML = `
                        <div class="no-orders" id="noOrdersMsg">
                            <i class="fa-regular fa-clock clock-icon"></i>
                            <h3>لا توجد أي طلبات حالياً</h3>
                            <p>بمجرد قيام أي زبون بإرسال طلب من الموقع، سيظهر هنا فوراً مرفقاً بصوت تنبيه.</p>
                        </div>
                    `;
                }
                updateSummaryCounts();
            } else {
                alert('فشل حذف كافة الطلبات: ' + data.message);
            }
        })
        .catch(err => console.error('Error deleting all orders:', err));
    }
}

function checkIfEmpty() {
    const container = document.getElementById('ordersContainer');
    if (!container) return;
    const remainingCards = container.querySelectorAll('.order-card');
    if (remainingCards.length === 0 && !document.getElementById('noOrdersMsg')) {
        container.innerHTML = `
            <div class="no-orders" id="noOrdersMsg">
                <i class="fa-regular fa-clock clock-icon"></i>
                <h3>لا توجد أي طلبات حالياً</h3>
                <p>بمجرد قيام أي زبون بإرسال طلب من الموقع، سيظهر هنا فوراً مرفقاً بصوت تنبيه.</p>
            </div>
        `;
    }
}

function updateSummaryCounts() {
    const pendingCount = document.querySelectorAll('.order-card.status-pending').length;
    const preparingCount = document.querySelectorAll('.order-card.status-preparing').length;
    
    const pendingElement = document.getElementById('count-pending');
    const preparingElement = document.getElementById('count-preparing');
    
    if (pendingElement) pendingElement.textContent = pendingCount;
    if (preparingElement) preparingElement.textContent = preparingCount;
}

function playBeepAlert() {
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc1 = audioCtx.createOscillator();
        const gain1 = audioCtx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
        gain1.gain.setValueAtTime(0.12, audioCtx.currentTime);
        gain1.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        osc1.connect(gain1);
        gain1.connect(audioCtx.destination);
        osc1.start();
        osc1.stop(audioCtx.currentTime + 0.3);
        
        setTimeout(() => {
            const osc2 = audioCtx.createOscillator();
            const gain2 = audioCtx.createGain();
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(880, audioCtx.currentTime); // A5
            gain2.gain.setValueAtTime(0.12, audioCtx.currentTime);
            gain2.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
            osc2.connect(gain2);
            gain2.connect(audioCtx.destination);
            osc2.start();
            osc2.stop(audioCtx.currentTime + 0.4);
        }, 150);
    } catch (e) {
        console.log("صوت تنبيه محظور.");
    }
}

function fetchNewOrders() {
    fetch(`/admin/orders/check-new?last_id=${lastOrderId}`)
    .then(response => response.json())
    .then(data => {
        if (data.orders && data.orders.length > 0) {
            const container = document.getElementById('ordersContainer');
            const noOrdersMsg = document.getElementById('noOrdersMsg');
            
            if (noOrdersMsg) noOrdersMsg.remove();
            
            playBeepAlert();

            data.orders.forEach(order => {
                if (order.id > lastOrderId) lastOrderId = order.id;
                
                const card = document.createElement('div');
                card.className = `order-card status-pending`;
                card.id = `order-card-${order.id}`;
                card.setAttribute('data-id', order.id);
                card.setAttribute('data-number', order.order_number);
                card.setAttribute('data-status', 'pending');
                
                let itemsHtml = '';
                order.items.forEach(item => {
                    let unitLabel = 'وجبة';
                    if (item.unit_type === 'sandwich') unitLabel = 'سندويش';
                    else if (item.unit_type === 'count') unitLabel = 'عدد';
                    else if (item.unit_type === 'weight') unitLabel = 'كيلو';

                    itemsHtml += `
                        <li>
                            <span class="item-name">${item.name}</span>
                            <span class="item-qty-price">
                                <span class="qty">${item.quantity} ${unitLabel}</span>
                                <span class="price">${item.total.toFixed(2)} ل.س</span>
                            </span>
                        </li>
                    `;
                });

                let notesHtml = '';
                if (order.notes) {
                    notesHtml = `
                        <div class="order-card-notes">
                            <span class="notes-lbl"><i class="fa-regular fa-comment-dots"></i> ملاحظات الزبون:</span>
                            <p class="notes-txt">${order.notes}</p>
                        </div>
                    `;
                }

                card.innerHTML = `
                    <div class="order-card-header">
                        <div class="order-num-time">
                            <span class="order-badge">طلب #${order.order_number}</span>
                            <span class="order-time"><i class="fa-regular fa-clock"></i> وصل للتو</span>
                        </div>
                        <div class="order-status-badge-wrapper">
                            <div class="order-status-badge">
                                <span class="badge yellow">قيد الانتظار</span>
                            </div>
                            <button class="delete-single-order-btn" data-id="${order.id}" title="حذف الطلب نهائياً">
                                <i class="fa-solid fa-trash-can"></i>
                            </button>
                        </div>
                    </div>
                    <div class="order-card-body">
                        <ul class="order-items-list">
                            ${itemsHtml}
                        </ul>
                        ${notesHtml}
                    </div>
                    <div class="order-card-footer">
                        <div class="order-total-price">
                            <span class="total-lbl">المجموع:</span>
                            <span class="total-val">${order.total_price.toFixed(2)} ل.س</span>
                        </div>
                        <div class="order-actions-buttons">
                            <button class="action-btn print print-order-btn" data-id="${order.id}">
                                <i class="fa-solid fa-print"></i> طباعة الفاتورة
                            </button>
                            <div class="status-change-btns">
                                <button class="status-btn preparing-btn change-status-btn" data-id="${order.id}" data-status="preparing">
                                    <i class="fa-solid fa-fire-burner"></i> تحضير
                                </button>
                                <button class="status-btn cancel-btn change-status-btn" data-id="${order.id}" data-status="cancelled">
                                    <i class="fa-solid fa-xmark"></i> إلغاء
                                </button>
                            </div>
                        </div>
                    </div>
                `;
                
                container.insertBefore(card, container.firstChild);
            });
            
            filterOrdersByNumber();
            updateSummaryCounts();
        }
    })
    .catch(err => console.error('Error fetching new orders:', err));
}

function updateStatus(id, newStatus) {
    const formData = new FormData();
    formData.append('status', newStatus);

    fetch(`/admin/orders/update/${id}`, {
        method: 'POST',
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            const card = document.getElementById(`order-card-${id}`);
            if (!card) return;

            card.className = `order-card status-${newStatus}`;
            card.setAttribute('data-status', newStatus);

            const badgeContainer = card.querySelector('.order-status-badge');
            const actionsContainer = card.querySelector('.status-change-btns');

            if (newStatus === 'preparing') {
                badgeContainer.innerHTML = `<span class="badge blue">قيد التحضير</span>`;
                actionsContainer.innerHTML = `
                    <button class="status-btn complete-btn change-status-btn" data-id="${id}" data-status="completed">
                        <i class="fa-solid fa-check"></i> جاهز
                    </button>
                    <button class="status-btn cancel-btn change-status-btn" data-id="${id}" data-status="cancelled">
                        <i class="fa-solid fa-xmark"></i> إلغاء
                    </button>
                `;
            } else if (newStatus === 'completed') {
                badgeContainer.innerHTML = `<span class="badge green">جاهز للتسليم</span>`;
                actionsContainer.innerHTML = '';
                card.style.opacity = '0.7';
            } else if (newStatus === 'cancelled') {
                badgeContainer.innerHTML = `<span class="badge red">ملغي</span>`;
                actionsContainer.innerHTML = '';
                card.style.opacity = '0.5';
            }

            updateSummaryCounts();
        } else {
            alert('خطأ أثناء التحديث: ' + data.message);
        }
    })
    .catch(err => console.error('Error updating status:', err));
}

function printReceipt(id) {
    const iframe = document.getElementById('printFrame');
    if (iframe) {
        iframe.src = `/admin/orders/print/${id}`;
    }
}

function printSalesReport(period) {
    const iframe = document.getElementById('printFrame');
    if (iframe) {
        iframe.src = `/admin/sales/print?period=${period}`;
    }
}