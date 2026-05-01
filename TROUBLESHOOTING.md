# Troubleshooting Guide

## Port Already in Use Error

If you see the error:
```
Error: listen EADDRINUSE: address already in use :::5000
```

### Quick Fix

**Option 1: Kill the process using the port**
```bash
# From the server directory
npm run kill-port

# Or manually
lsof -ti:5000 | xargs kill -9
```

**Option 2: Use a different port**
1. Create or edit `.env` file in `server/` directory:
   ```env
   PORT=5001
   ```
2. Update `client/package.json` proxy:
   ```json
   "proxy": "http://localhost:5001"
   ```
3. Restart the server

**Option 3: Find and kill manually**
```bash
# Find the process
lsof -i:5000

# Kill it (replace PID with actual process ID)
kill -9 <PID>
```

## MongoDB Connection Warnings

The warnings about `useNewUrlParser` and `useUnifiedTopology` have been fixed. These options are deprecated in newer versions of Mongoose and are no longer needed.

## Common Issues

### 1. Server won't start
- Check if MongoDB is running
- Verify `.env` file exists and has correct values
- Check if port is available

### 2. Client can't connect to server
- Verify server is running on the correct port
- Check `proxy` setting in `client/package.json`
- Verify CORS is enabled on server

### 3. Authentication issues
- Check JWT_SECRET in `.env`
- Verify token is being sent in headers
- Check token expiration

### 4. File upload issues
- Ensure `server/uploads` directory exists
- Check file permissions
- Verify multer configuration

## Getting Help

If you encounter other issues:
1. Check the console logs for error messages
2. Verify all dependencies are installed
3. Check MongoDB connection
4. Review the README.md for setup instructions
