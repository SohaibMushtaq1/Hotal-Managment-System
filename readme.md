# Restaurant Management System

A comprehensive, professional Restaurant Management System built with the MERN stack (MongoDB, Express, React, Node.js). This system includes complete inventory management, order management, menu management, staff management, salary management, sales reporting, and analytics.

## Features

### 🍽️ Menu Management
- Add, edit, and delete menu items
- Upload images for menu items
- Set prices and costs for profit calculation
- Categorize items (appetizer, main course, dessert, etc.)
- Track availability and featured items

### 📦 Inventory Management
- Complete inventory tracking
- Low stock alerts
- Expiry date tracking
- Multiple units (kg, liter, piece, pack, box, bottle)
- Supplier information
- Location tracking

### 🛒 Order Management
- Support for three order types:
  - **Dining**: Table-based orders
  - **Takeaway**: Pickup orders
  - **Delivery**: Home delivery orders
- Real-time order status updates
- Payment tracking
- Customer information management

### 👥 Staff Management
- Complete staff records
- Employee ID generation
- Position and department tracking
- Hire date and salary management
- Emergency contact information
- Status tracking (active, inactive, terminated)

### 💰 Salary Management
- Monthly salary records
- Base salary, bonuses, and deductions
- Overtime calculation
- Payment status tracking
- Multiple payment methods

### 📊 Sales & Analytics
- Comprehensive dashboard with key metrics
- Revenue trends and charts
- Profit/loss calculations
- Sales reports by date range
- Revenue breakdown by order type
- Top selling items analysis
- Calendar integration

### 📈 Dashboard
- Today's revenue and orders
- Monthly statistics
- Revenue charts (line and bar charts)
- Order type distribution (pie chart)
- Top selling items
- Order status overview

## Technology Stack

### Backend
- **Node.js** with Express.js
- **MongoDB** with Mongoose
- **JWT** for authentication
- **Multer** for file uploads
- **bcryptjs** for password hashing

### Frontend
- **React 18** with Hooks
- **Material-UI (MUI)** for professional UI components
- **React Router** for navigation
- **Recharts** for data visualization
- **React Big Calendar** for calendar functionality
- **Axios** for API calls
- **React Toastify** for notifications

## Installation

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (local or cloud instance)
- npm or yarn

### Setup Instructions

1. **Clone the repository**
   ```bash
   cd "Hotal Managment System"
   ```

2. **Install dependencies**
   ```bash
   # Install root dependencies
   npm install
   
   # Install server dependencies
   cd server
   npm install
   
   # Install client dependencies
   cd ../client
   npm install
   ```

3. **Configure environment variables**
   
   Create a `.env` file in the `server` directory:
   ```env
   PORT=5000
   MONGODB_URI=mongodb://localhost:27017/restaurant_management
   JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
   NODE_ENV=development
   ```

4. **Create uploads directory**
   ```bash
   mkdir -p server/uploads
   ```

5. **Start the application**
   
   From the root directory:
   ```bash
   npm run dev
   ```
   
   This will start both the server (port 5000) and client (port 3000) concurrently.
   
   Or start them separately:
   ```bash
   # Terminal 1 - Start server
   cd server
   npm run dev
   
   # Terminal 2 - Start client
   cd client
   npm start
   ```

6. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5000

## Default Login

After starting the application, you'll need to register a user first. Use the registration endpoint or create a user directly in MongoDB.

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user

### Menu
- `GET /api/menu` - Get all menu items
- `POST /api/menu` - Create menu item
- `PUT /api/menu/:id` - Update menu item
- `DELETE /api/menu/:id` - Delete menu item

### Inventory
- `GET /api/inventory` - Get all inventory items
- `POST /api/inventory` - Create inventory item
- `PUT /api/inventory/:id` - Update inventory item
- `DELETE /api/inventory/:id` - Delete inventory item
- `GET /api/inventory/alerts/low-stock` - Get low stock items

### Orders
- `GET /api/orders` - Get all orders
- `POST /api/orders` - Create order
- `PUT /api/orders/:id` - Update order
- `DELETE /api/orders/:id` - Delete order

### Staff
- `GET /api/staff` - Get all staff
- `POST /api/staff` - Create staff member
- `PUT /api/staff/:id` - Update staff member
- `DELETE /api/staff/:id` - Delete staff member

### Salary
- `GET /api/salary` - Get all salary records
- `POST /api/salary` - Create salary record
- `PUT /api/salary/:id` - Update salary record
- `DELETE /api/salary/:id` - Delete salary record

### Sales
- `GET /api/sales` - Get all sales records
- `GET /api/sales/summary` - Get sales summary
- `POST /api/sales/daily` - Create daily sales record

### Analytics
- `GET /api/analytics/dashboard` - Get dashboard analytics
- `GET /api/analytics/revenue-chart` - Get revenue chart data

## Project Structure

```
restaurant-management-system/
├── server/
│   ├── models/          # MongoDB models
│   ├── routes/          # API routes
│   ├── middleware/      # Auth and upload middleware
│   ├── uploads/         # Uploaded images
│   └── index.js         # Server entry point
├── client/
│   ├── src/
│   │   ├── components/  # Reusable components
│   │   ├── pages/       # Page components
│   │   ├── context/     # React context
│   │   ├── utils/       # Utility functions
│   │   └── App.js       # Main app component
│   └── public/          # Public assets
└── README.md
```

## Features Highlights

### Responsive Design
- Fully responsive layout that works on desktop, tablet, and mobile devices
- Material-UI components ensure consistent design across all screen sizes

### Image Upload
- Support for menu item images
- Images stored in server/uploads directory
- Automatic image validation (jpeg, jpg, png, gif, webp)

### Profit/Loss Calculation
- Automatic profit calculation for menu items
- Sales profit/loss tracking
- Profit margin calculations
- Cost tracking for inventory

### Record Management
- Complete CRUD operations for all entities
- Search and filter capabilities
- Status tracking for orders, staff, and inventory
- Historical data retention

## Development

### Adding New Features
1. Create model in `server/models/`
2. Create routes in `server/routes/`
3. Add route to `server/index.js`
4. Create page component in `client/src/pages/`
5. Add route in `client/src/App.js`

### Code Style
- Use ES6+ JavaScript
- Follow React best practices
- Use Material-UI for UI components
- Maintain consistent naming conventions

## Security Features
- JWT-based authentication
- Password hashing with bcrypt
- Protected API routes
- File upload validation
- Input validation and sanitization

## Future Enhancements
- Real-time notifications
- Advanced reporting and exports
- Multi-restaurant support
- Mobile app
- Integration with payment gateways
- Email notifications
- SMS alerts for low stock

## License

This project is open source and available for educational and commercial use.

## Support

For issues and questions, please create an issue in the repository.

---

Built with ❤️ using MERN Stack
