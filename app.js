/*
  app.js (externalized browser script)
  - Centralized frontend logic for Educycle (moved from inline <script> in index.html)
  - Safer event binding with null checks
*/

// Global State
let isAuthenticated = false;
let currentUser = null;
let availableBooks = [];
let shoppingCart = [];
let userCount = 0;

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    loadBooksFromStorage();
    updateAuthUI();
    renderBookList();
    renderOrderSummary();
    updateStats();

    // Event Listeners (guarded)
    const signInForm = document.getElementById('sign-in-form');
    const uploadForm = document.getElementById('book-upload-form');
    const placeOrderBtn = document.getElementById('place-order-btn');

    if (signInForm) signInForm.addEventListener('submit', handleLogin);
    if (uploadForm) uploadForm.addEventListener('submit', handleBookUpload);
    if (placeOrderBtn) placeOrderBtn.addEventListener('click', handlePlaceOrder);
});

// Section Navigation
function showSection(id) {
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active');
    });
    const el = document.getElementById(id);
    if (el) el.classList.add('active');

    const authColumn = document.getElementById('auth-column');
    if (authColumn) authColumn.style.display = (id === 'home' && !isAuthenticated) ? 'block' : 'none';

    if (id === 'purchase') renderBookList();
    if (id === 'order') renderOrderSummary();

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Auth Functions
function updateAuthUI() {
    const statusContainer = document.getElementById('user-status-container');
    const loggedInOptions = document.getElementById('logged-in-options');

    if (!statusContainer || !loggedInOptions) return;

    if (isAuthenticated) {
        statusContainer.innerHTML = `\n            <span class="hidden sm:inline text-gray-700 mr-2 font-medium">Hi, ${escapeHtml(currentUser?.name || '')}!</span>\n            <button class="bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-4 rounded-lg transition" onclick="handleLogout()">Logout</button>\n        `;
        loggedInOptions.classList.remove('hidden');
    } else {
        statusContainer.innerHTML = '';
        loggedInOptions.classList.add('hidden');
    }
}

function handleLogin(event) {
    event.preventDefault();
    const nameInput = document.getElementById('name-input');
    const emailInput = document.getElementById('email-input');
    const name = nameInput ? nameInput.value.trim() : '';
    const email = emailInput ? emailInput.value.trim() : '';

    if (!email || !name) {
        alert('Please enter your name and email.');
        return;
    }

    isAuthenticated = true;
    currentUser = { name, email };
    userCount++;

    alert(`Welcome, ${name}! Your account has been created successfully.`);
    updateAuthUI();
    updateStats();
    showSection('home');
}

function handleLogout() {
    if (confirm('Are you sure you want to logout?')) {
        isAuthenticated = false;
        currentUser = null;
        shoppingCart = [];
        alert('You have been logged out.');
        updateAuthUI();
        showSection('home');
        renderBookList();
        renderOrderSummary();
        saveCartToStorage();
    }
}

// Book Upload
function handleBookUpload(event) {
    event.preventDefault();

    if (!isAuthenticated) {
        alert('Please log in to upload a book.');
        showSection('home');
        return;
    }

    const standard = document.getElementById('book-standard')?.value || '';
    const subject = document.getElementById('book-subject')?.value || '';
    const title = document.getElementById('book-title')?.value || '';
    const originalPrice = parseFloat(document.getElementById('original-price')?.value || '0');
    const condition = document.getElementById('book-condition')?.value || '';
    const photoInput = document.getElementById('book-photo');

    if (!title || !standard || !originalPrice) {
        alert('Please fill in the required fields: Standard, Title and Original Price.');
        return;
    }

    const newBook = {
        id: Date.now(),
        title,
        standard,
        subject,
        condition: parseInt(condition) || 0,
        originalPrice,
        resalePrice: Math.round(originalPrice * 0.50),
        donor: currentUser?.name || 'Anonymous',
        photo: null
    };

    // Handle photo upload
    if (photoInput && photoInput.files && photoInput.files[0]) {
        const reader = new FileReader();
        reader.onload = function(e) {
            newBook.photo = e.target.result;
            availableBooks.push(newBook);
            saveBooksToStorage();
            completeUpload(newBook);
        };
        reader.readAsDataURL(photoInput.files[0]);
    } else {
        availableBooks.push(newBook);
        saveBooksToStorage();
        completeUpload(newBook);
    }
}

function completeUpload(book) {
    alert(`Book "${book.title}" uploaded successfully!\nResale price: ₹${book.resalePrice} (50% of ₹${book.originalPrice})`);
    const uploadForm = document.getElementById('book-upload-form');
    if (uploadForm) uploadForm.reset();
    updateStats();
    renderBookList();
    showSection('purchase');
}

// Book Listing
function renderBookList() {
    const listElement = document.getElementById('book-list');
    const noBooksMessage = document.getElementById('no-books-message');

    if (!listElement || !noBooksMessage) return;

    listElement.innerHTML = '';

    if (availableBooks.length === 0) {
        noBooksMessage.classList.remove('hidden');
        listElement.classList.add('hidden');
        return;
    }

    noBooksMessage.classList.add('hidden');
    listElement.classList.remove('hidden');

    availableBooks.forEach(book => {
        const isInCart = shoppingCart.some(item => item.id === book.id);
        const buttonHtml = isAuthenticated ? 
            `<button class="w-full bg-green-500 hover:bg-green-600 text-white font-bold py-3 px-4 rounded-lg transition disabled:bg-gray-400 disabled:cursor-not-allowed" onclick="addToCart(${book.id})" ${isInCart ? 'disabled' : ''}>${isInCart ? '✓ Added to Cart' : '🛒 Add to Cart'}</button>` :
            `<button class="w-full bg-gray-400 text-white font-bold py-3 px-4 rounded-lg cursor-not-allowed" disabled>Login to Order</button>`;

        const photoHtml = book.photo ? `<img src="${book.photo}" alt="${escapeHtml(book.title)}" class="w-full h-48 object-cover rounded-lg mb-4">` : `<div class="w-full h-48 bg-gradient-to-br from-green-100 to-blue-100 rounded-lg mb-4 flex items-center justify-center text-5xl">📚</div>`;

        listElement.innerHTML += `
        <div class="bg-white p-6 rounded-xl shadow-lg hover:shadow-2xl transition duration-300 border-l-4 border-green-500">
            ${photoHtml}
            <h3 class="text-xl font-bold text-gray-900 mb-2">${escapeHtml(book.title)}</h3>
            <div class="space-y-1 mb-4">
                <p class="text-sm text-gray-600"><strong>Grade:</strong> ${escapeHtml(book.standard)}</p>
                <p class="text-sm text-gray-600"><strong>Subject:</strong> ${escapeHtml(book.subject)}</p>
                <p class="text-sm text-gray-600"><strong>Condition:</strong> ${escapeHtml(String(book.condition))}/5 ⭐</p>
                <p class="text-sm text-gray-600"><strong>Seller:</strong> ${escapeHtml(book.donor)}</p>
            </div>
            <div class="border-t pt-4 mb-4">
                <p class="text-sm text-gray-500">Original: <span class="line-through">₹${book.originalPrice}</span></p>
                <p class="text-3xl font-extrabold text-green-600">₹${book.resalePrice}</p>
                <p class="text-sm text-gray-500">Price includes a 50% discount</p>
            </div>
            <div class="flex gap-2">
                ${buttonHtml}
                ${isAuthenticated && currentUser?.name === book.donor 
                    ?`<button class="w-full bg-red-500 hover:bg-red-600 text-white font-bold py-3 px-4 rounded-lg transition" onclick="deleteBook(${book.id})">🗑 Delete</button>` 
                    : ''}
            </div>
        </div>
    `;
 });
 }
            

// Add to Cart
function addToCart(bookId) {
    const selectedBook = availableBooks.find(b => b.id === bookId);
    if (!selectedBook) return;
    shoppingCart.push(selectedBook);
    saveCartToStorage();
    renderBookList();
    updateOrderButtonState();
    alert(`"${selectedBook.title}" added to your order.`);
}

// Render Order Summary
function renderOrderSummary() {
    const cartItems = document.getElementById('cart-items');
    const totalPriceElement = document.getElementById('total-price');
    const placeOrderBtn = document.getElementById('place-order-btn');
    if (!cartItems || !totalPriceElement || !placeOrderBtn) return;

    cartItems.innerHTML = '';

    if (shoppingCart.length === 0) {
        cartItems.innerHTML = `\n            <div class="text-center py-12 text-gray-500">\n                <div class="text-5xl mb-3">🛒</div>\n                <p>Your cart is empty. Browse books to get started!</p>\n            </div>\n        `;
        totalPriceElement.textContent = "₹0";
        placeOrderBtn.disabled = true;
        return;
    }

    let total = 0;

    shoppingCart.forEach(book => {
        total += book.resalePrice;
        cartItems.innerHTML += `
            <div class="flex items-center justify-between bg-gray-50 p-4 rounded-lg shadow-sm">
                <div>
                    <h4 class="text-lg font-semibold text-gray-800">${escapeHtml(book.title)}</h4>
                    <p class="text-sm text-gray-600">${escapeHtml(book.standard)} | ${escapeHtml(book.subject)}</p>
                </div>
                <div class="flex items-center space-x-4">
                    <span class="text-xl font-bold text-green-600">₹${book.resalePrice}</span>
                    <button class="text-red-500 hover:text-red-700 font-bold" onclick="removeFromCart(${book.id})">✕</button>
                </div>
            </div>
        `;
    });

    totalPriceElement.textContent = `₹${total}`;
    placeOrderBtn.disabled = false;
}

// Remove from Cart
function removeFromCart(bookId) {
    shoppingCart = shoppingCart.filter(item => item.id !== bookId);
    saveCartToStorage();
    renderOrderSummary();
    renderBookList();
}
// Delete Book
function deleteBook(bookId) {
    if (!confirm('Are you sure you want to delete this book?')) return;
    availableBooks = availableBooks.filter(book => book.id !== bookId);
    saveBooksToStorage();
    renderBookList();
    updateStats();
    alert('Book deleted successfully.');
}

// Place Order
function handlePlaceOrder() {
    if (shoppingCart.length === 0) return;
    const total = shoppingCart.reduce((sum, b) => sum + b.resalePrice, 0);
    alert(`✅ Order placed successfully!\nTotal amount: ₹${total}\n\nThank you for using Educycle.`);
    shoppingCart = [];
    saveCartToStorage();
    renderOrderSummary();
    renderBookList();
    showSection('home');
}

// Save & Load from Local Storage
function saveBooksToStorage() {
    try { localStorage.setItem('availableBooks', JSON.stringify(availableBooks)); } catch (e) { /* ignore */ }
}

function loadBooksFromStorage() {
    try {
        const storedBooks = localStorage.getItem('availableBooks');
        if (storedBooks) availableBooks = JSON.parse(storedBooks);
        const storedCart = localStorage.getItem('shoppingCart');
        if (storedCart) shoppingCart = JSON.parse(storedCart);
    } catch (e) { console.warn('Failed to load storage', e); }
}

function saveCartToStorage() {
    try { localStorage.setItem('shoppingCart', JSON.stringify(shoppingCart)); } catch (e) { /* ignore */ }
}

// Stats
function updateStats() {
    const booksCountEl = document.getElementById('books-count');
    const usersCountEl = document.getElementById('users-count');
    if (booksCountEl) booksCountEl.textContent = availableBooks.length;
    if (usersCountEl) usersCountEl.textContent = userCount;
}

function updateOrderButtonState() {
    const placeOrderBtn = document.getElementById('place-order-btn');
    if (!placeOrderBtn) return;
    placeOrderBtn.disabled = shoppingCart.length === 0;
}

// Small utility to avoid raw HTML injection
function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/[&<>"']/g, function (s) {
        return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;"})[s];
    });
}
