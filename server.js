// server.js (Conceptual Backend using Node.js and Express)
const express = require('express');
const app = express();
// const db = require('./database-connector'); // Requires a real database

app.use(express.json()); // Middleware to parse JSON bodies

// --- MOCK DATABASE (REPLACE WITH REAL DATABASE QUERIES) ---
let mockBooks = [];
let nextBookId = 1;

// POST /api/books/upload (Donor/Reseller Action)
app.post('/api/books/upload', (req, res) => {
    // 1. Authentication check (must be logged in)
    // const userId = getUserIdFromToken(req.headers.authorization); 
    // if (!userId) return res.status(401).json({ message: 'Unauthorized' });

    const { title, standard, subject, condition, originalPrice } = req.body;

    if (!title || !originalPrice || !standard) {
        return res.status(400).json({ message: 'Missing required book details.' });
    }

    // 2. Core Business Logic: Calculate Resale Price
    // This is the critical part that ensures the 50% discount.
    const originalPriceNum = parseFloat(originalPrice);
    const resalePrice = originalPriceNum * 0.50; 

    // 3. Create Book Object and Store in "Database"
    const newBook = {
        id: nextBookId++,
        title,
        standard,
        subject,
        condition,
        originalPrice: originalPriceNum,
        resalePrice, // Stored resale price
        // donorId: userId,
        isAvailable: true,
        dateUploaded: new Date()
    };

    mockBooks.push(newBook);
    // In a real app: db.collection('books').insertOne(newBook);
    
    res.status(201).json({ 
        message: 'Book uploaded successfully and available for purchase.', 
        book: newBook 
    });
});

// GET /api/books (Available for Purchase)
app.get('/api/books', (req, res) => {
    const available = mockBooks.filter(book => book.isAvailable);
    
    if (available.length === 0) {
        // Condition for "no information available"
        return res.json({ message: 'No books available.', data: [] });
    }
    
    // Only return data needed by the frontend (no donor info for privacy)
    const publicData = available.map(book => ({
        id: book.id,
        title: book.title,
        subject: book.subject,
        resalePrice: book.resalePrice,
        condition: book.condition
    }));
    
    res.json({ data: publicData });
});

// POST /api/orders (Place Your Order)
app.post('/api/orders', (req, res) => {
    // const userId = getUserIdFromToken(req.headers.authorization); 
    // if (!userId) return res.status(401).json({ message: 'Unauthorized' });

    const { bookIds } = req.body; 

    if (!bookIds || bookIds.length === 0) {
        return res.status(400).json({ message: 'Please select at least one book.' });
    }

    // Validate that books are available and calculate the final total
    const orderedBooks = mockBooks.filter(b => bookIds.includes(b.id) && b.isAvailable);
    const totalAmount = orderedBooks.reduce((sum, book) => sum + book.resalePrice, 0);

    // 4. Finalize Order
    // In a real app: 
    // - Create a new order record in DB
    // - Initiate payment (e.g., call a payment gateway API)
    // - Update books to isAvailable: false 
    
    if (orderedBooks.length !== bookIds.length) {
         return res.status(409).json({ message: 'One or more selected books are no longer available.' });
    }

    res.json({ 
        message: 'Order received. Total amount: ₹' + totalAmount, 
        orderId: Date.now(),
        books: orderedBooks.map(b => b.title)
    });
});


const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));