# Setup Guide

## Quick Start

### 1. Install Dependencies

```bash
# Install root dependencies (concurrently)
npm install

# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

### 2. Setup MongoDB

Make sure MongoDB is running on your system. You can:
- Install MongoDB locally, or
- Use MongoDB Atlas (cloud)

Update the `MONGODB_URI` in `server/.env` file.

### 3. Configure Environment

Create a `.env` file in the `server` directory:

```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/restaurant_management
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
NODE_ENV=development
```

### 4. Create Uploads Directory

```bash
mkdir -p server/uploads
```

### 5. Create Default Admin User

```bash
cd server
npm run create-admin
```

This will create an admin user with:
- Email: `admin@restaurant.com`
- Password: `admin123`

**Important:** Change the password after first login!

### 6. Start the Application

From the root directory:

```bash
npm run dev
```

This starts both server (port 5000) and client (port 3000).

Or start them separately:

```bash
# Terminal 1 - Server
cd server
npm run dev

# Terminal 2 - Client
cd client
npm start
```

### 7. Access the Application

- Frontend: http://localhost:3000
- Backend API: http://localhost:5000

## First Steps After Setup

1. Login with the admin credentials
2. Change the admin password
3. Add menu items
4. Add inventory items
5. Register staff members
6. Start creating orders!

## Troubleshooting

### MongoDB Connection Error
- Make sure MongoDB is running
- Check the MONGODB_URI in `.env` file
- Verify MongoDB connection string format

### Port Already in Use
- Change the PORT in `.env` file
- Or stop the process using the port

### Image Upload Not Working
- Make sure `server/uploads` directory exists
- Check file permissions
- Verify multer configuration

### CORS Errors
- Check if server is running on port 5000
- Verify proxy settings in `client/package.json`

## Production Deployment

For production deployment:

1. Set `NODE_ENV=production` in `.env`
2. Use a strong `JWT_SECRET`
3. Use a secure MongoDB connection
4. Build the React app: `cd client && npm run build`
5. Serve the build folder with Express or a web server
6. Use environment variables for sensitive data
7. Enable HTTPS
8. Set up proper error logging

## Support

For issues, check the README.md or create an issue in the repository.
