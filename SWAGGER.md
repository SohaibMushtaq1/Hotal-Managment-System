# Swagger API Documentation

This project includes comprehensive Swagger/OpenAPI documentation for all API endpoints.

## Accessing Swagger UI

Once the server is running, you can access the Swagger documentation at:

**http://localhost:5001/api-docs**

## Features

- ✅ Interactive API documentation
- ✅ Try out endpoints directly from the browser
- ✅ Authentication support (JWT Bearer tokens)
- ✅ Request/Response schemas
- ✅ Error responses documented
- ✅ Query parameters and filters documented

## Using Swagger UI

### 1. Authentication

Most endpoints require authentication. To authenticate:

1. Click the **"Authorize"** button at the top of the Swagger UI
2. Enter your JWT token in the format: `Bearer <your-token>`
3. Click **"Authorize"** and then **"Close"**

You can get a token by:
- Registering a new user: `POST /api/auth/register`
- Logging in: `POST /api/auth/login`

### 2. Testing Endpoints

1. Find the endpoint you want to test
2. Click on it to expand
3. Click **"Try it out"**
4. Fill in the required parameters/body
5. Click **"Execute"**
6. View the response below

### 3. API Endpoints Documented

#### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user

#### Menu Management
- `GET /api/menu` - Get all menu items (with filters)
- `GET /api/menu/{id}` - Get single menu item
- `POST /api/menu` - Create menu item (with image upload)
- `PUT /api/menu/{id}` - Update menu item
- `DELETE /api/menu/{id}` - Delete menu item

#### Other Endpoints
Additional endpoints for Inventory, Orders, Staff, Salary, Sales, and Analytics are available and can be documented similarly.

## Swagger Configuration

The Swagger configuration is located in:
- `server/config/swagger.js` - Main Swagger configuration
- Route files contain JSDoc comments for each endpoint

## Adding Documentation to New Endpoints

To add Swagger documentation to a new endpoint, add JSDoc comments above the route handler:

```javascript
/**
 * @swagger
 * /api/endpoint:
 *   get:
 *     summary: Brief description
 *     tags: [TagName]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: param
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Success response
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 */
router.get('/endpoint', async (req, res) => {
  // Route handler
});
```

## Benefits

1. **Interactive Testing** - Test APIs without Postman or curl
2. **Auto-generated Documentation** - Always up-to-date with code
3. **Schema Validation** - See expected request/response formats
4. **Team Collaboration** - Share API docs with frontend team
5. **Client Code Generation** - Can generate client SDKs from OpenAPI spec

## Exporting OpenAPI Spec

The OpenAPI specification is available at:
- JSON: `http://localhost:5001/api-docs.json`
- YAML: Can be exported from Swagger UI

## Troubleshooting

If Swagger UI doesn't load:
1. Ensure server is running
2. Check that `swagger-jsdoc` and `swagger-ui-express` are installed
3. Verify the route `/api-docs` is accessible
4. Check browser console for errors

## Next Steps

To add more comprehensive documentation:
1. Add JSDoc comments to remaining route files
2. Define more schemas in `server/config/swagger.js`
3. Add examples for all endpoints
4. Document error codes and messages
