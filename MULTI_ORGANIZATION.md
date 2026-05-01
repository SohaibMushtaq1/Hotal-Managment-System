# Multi-Organization System Documentation

## Overview

The system has been upgraded to support multi-organization (multi-tenant) architecture with role-based access control and granular permissions.

## Key Features

### 1. Organization Management
- **Owner Registration**: When a person signs up, they create an organization and become the owner
- **Organization Serial Number**: Each organization gets a unique serial number (e.g., ORG000001)
- **Multiple Organizations**: Owners can create and manage multiple organizations
- **Organization Settings**: Customizable settings per organization (currency, timezone, tax rate)

### 2. User Management & Permissions
- **Owner Creates Users**: Only owners/admins can register new users
- **Email + Organization**: Users are identified by email + organization (same email can exist in different organizations)
- **Granular Permissions**: Each user can have view-only or view+edit access for:
  - Menu Management
  - Inventory Management
  - Order Management
  - Staff Management
  - Salary Management
  - Sales Reports
  - Analytics
  - Invoices

### 3. Role Hierarchy
- **Owner**: Full access to everything, can create organizations and users
- **Admin**: Full access within organization (set by owner)
- **Manager**: Custom permissions (set by owner)
- **Staff**: Limited permissions (set by owner)

### 4. Invoice System
- Generate invoices from orders
- Track payment status
- Organization-specific invoice numbering
- Customer information management

## API Changes

### Authentication

#### Register (Creates Organization)
```http
POST /api/auth/register
Content-Type: application/json

{
  "name": "John Doe",
  "email": "owner@restaurant.com",
  "password": "password123",
  "organizationName": "My Restaurant",
  "phone": "+1234567890"
}
```

Response includes organization serial number that users need for login.

#### Login (Requires Organization Serial)
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@restaurant.com",
  "password": "password123",
  "organizationSerial": "ORG000001"
}
```

### Organization Management

```http
GET /api/organizations - Get user's organizations
POST /api/organizations - Create new organization (owner only)
GET /api/organizations/:id - Get organization details
PUT /api/organizations/:id - Update organization (owner only)
```

### User Management (Owner/Admin Only)

```http
GET /api/users - Get all users in organization
POST /api/users - Create new user
GET /api/users/:id - Get user details
PUT /api/users/:id - Update user (including permissions)
DELETE /api/users/:id - Delete user (owner only)
```

**Create User Example:**
```json
{
  "name": "Staff Member",
  "email": "staff@restaurant.com",
  "password": "password123",
  "role": "staff",
  "phone": "+1234567890",
  "permissions": {
    "orders": {
      "view": true,
      "edit": true
    },
    "menu": {
      "view": true,
      "edit": false
    },
    "inventory": {
      "view": false,
      "edit": false
    }
  }
}
```

### Invoice Management

```http
GET /api/invoices - Get all invoices
POST /api/invoices - Create invoice from order
GET /api/invoices/:id - Get invoice details
PUT /api/invoices/:id - Update invoice
DELETE /api/invoices/:id - Delete invoice
```

## Database Schema Changes

All models now include:
- `organization`: Reference to Organization
- Data is automatically filtered by organization
- Unique constraints are organization-scoped

### Models Updated
- ✅ User (with permissions)
- ✅ Organization (new)
- ✅ Menu
- ✅ Inventory
- ✅ Order
- ✅ Staff
- ✅ Salary
- ✅ Sales
- ✅ Invoice (new)

## Permission System

### Permission Structure
```javascript
permissions: {
  menu: { view: boolean, edit: boolean },
  inventory: { view: boolean, edit: boolean },
  orders: { view: boolean, edit: boolean },
  staff: { view: boolean, edit: boolean },
  salary: { view: boolean, edit: boolean },
  sales: { view: boolean, edit: boolean },
  analytics: { view: boolean, edit: boolean },
  invoices: { view: boolean, edit: boolean }
}
```

### Access Control
- **View Permission**: Allows reading/viewing data
- **Edit Permission**: Allows creating, updating, deleting data
- **Owner/Admin**: Automatically have all permissions
- **Middleware**: `checkPermission(resource, action)` enforces permissions

## Frontend Updates Needed

1. **Login Page**: Add organization serial number field
2. **Registration**: Add organization name field
3. **User Management Page**: 
   - Create users with permissions
   - Edit user permissions
   - Show organization serial number
4. **Organization Switcher**: Allow owners to switch between organizations
5. **Permission-Based UI**: Hide/show features based on permissions
6. **Invoice Page**: New page for invoice management

## Migration Notes

### Existing Data
- Existing users need to be migrated to organizations
- Run migration script to create default organization for existing data
- Update all existing records with organization reference

### Breaking Changes
- Login now requires organization serial number
- All API endpoints filter by organization automatically
- User email uniqueness is now per-organization

## Security Features

1. **Organization Isolation**: Users can only access their organization's data
2. **Permission Enforcement**: Middleware checks permissions on every request
3. **Owner Protection**: Owner role cannot be changed or deleted
4. **Token Validation**: JWT includes organization for validation

## Next Steps

1. Update frontend to support new authentication flow
2. Add organization switcher for owners
3. Create user management UI with permission editor
4. Add invoice generation and management UI
5. Update all existing routes to use permission middleware
6. Add organization settings page
