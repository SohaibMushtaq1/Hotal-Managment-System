# Redux Toolkit, Redux Persist & RTK Query Integration

This project has been successfully integrated with Redux Toolkit, Redux Persist, and RTK Query for state management and API calls.

## What's Been Integrated

### 1. Redux Toolkit Store
- **Location**: `client/src/store/store.js`
- Configured with Redux Persist for state persistence
- Auth state is persisted across page refreshes
- RTK Query middleware integrated

### 2. Redux Persist
- **Configuration**: Only `auth` state is persisted
- Token and user data survive page refreshes
- Automatic rehydration on app load

### 3. RTK Query API Slices
All API endpoints have been converted to RTK Query:

- **Auth API** (`store/api/authApi.js`)
  - Login, Register, Get Current User

- **Menu API** (`store/api/menuApi.js`)
  - CRUD operations for menu items
  - Supports file uploads (FormData)

- **Inventory API** (`store/api/inventoryApi.js`)
  - CRUD operations for inventory
  - Low stock alerts query

- **Order API** (`store/api/orderApi.js`)
  - CRUD operations for orders
  - Auto-invalidates Sales and Analytics on changes

- **Staff API** (`store/api/staffApi.js`)
  - CRUD operations for staff members

- **Salary API** (`store/api/salaryApi.js`)
  - CRUD operations for salary records

- **Sales API** (`store/api/salesApi.js`)
  - Sales records and summary queries

- **Analytics API** (`store/api/analyticsApi.js`)
  - Dashboard data and revenue charts

## Benefits

### 1. Automatic Caching
- RTK Query automatically caches API responses
- Reduces unnecessary network requests
- Improves app performance

### 2. Automatic Refetching
- Data refetches when cache is invalidated
- No manual refetch needed after mutations
- Optimistic updates supported

### 3. Loading States
- Built-in loading states from RTK Query hooks
- No need to manually manage loading state

### 4. Error Handling
- Centralized error handling
- Automatic token refresh on 401 errors
- Automatic logout on authentication failure

### 5. State Persistence
- Auth state persists across sessions
- User stays logged in after page refresh
- Seamless user experience

## Usage Examples

### Using Queries
```javascript
import { useGetMenuItemsQuery } from '../store/api/menuApi';

function MenuComponent() {
  const { data: menuItems = [], isLoading, error } = useGetMenuItemsQuery();
  
  if (isLoading) return <Loading />;
  if (error) return <Error />;
  
  return <MenuList items={menuItems} />;
}
```

### Using Mutations
```javascript
import { useCreateMenuItemMutation } from '../store/api/menuApi';

function AddMenuForm() {
  const [createMenuItem, { isLoading }] = useCreateMenuItemMutation();
  
  const handleSubmit = async (formData) => {
    try {
      await createMenuItem(formData).unwrap();
      toast.success('Menu item created!');
    } catch (error) {
      toast.error('Failed to create menu item');
    }
  };
}
```

### Using Auth Hook
```javascript
import { useAuth } from '../hooks/useAuth';

function MyComponent() {
  const { user, isAuthenticated, login, logout } = useAuth();
  
  // Use auth state and methods
}
```

## Migration Notes

All pages have been updated to use RTK Query:
- ✅ Dashboard
- ✅ Menu Management
- ✅ Inventory Management
- ✅ Order Management
- ✅ Staff Management
- ✅ Salary Management
- ✅ Sales Reports
- ✅ Analytics

The old `api.js` utility file is no longer needed but kept for reference.

## File Uploads

For file uploads (like menu item images), RTK Query handles FormData automatically. Just pass the FormData object directly:

```javascript
const formData = new FormData();
formData.append('name', 'Item Name');
formData.append('image', file);

await createMenuItem(formData).unwrap();
```

## Cache Invalidation

RTK Query automatically invalidates related caches when mutations occur. For example:
- Creating an order invalidates Order, Sales, and Analytics caches
- This ensures data stays fresh without manual refetching

## Next Steps

1. Install dependencies:
   ```bash
   cd client
   npm install
   ```

2. The app will automatically use Redux for state management

3. All API calls now go through RTK Query with automatic caching

4. Auth state persists across page refreshes

Enjoy the improved performance and developer experience! 🚀
