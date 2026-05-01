import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Box,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  Grid,
  Chip,
  CircularProgress,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { useAuth } from '../hooks/useAuth';
import { useSocket } from '../context/SocketContext';
import {
  useGetOrdersQuery,
  useCreateOrderMutation,
  useUpdateOrderMutation,
  useDeleteOrderMutation,
  orderApi,
} from '../store/api/orderApi';
import { useGetStaffQuery } from '../store/api/staffApi';
import { useDispatch } from 'react-redux';
import { toast } from 'react-toastify';

const orderTypes = ['dining', 'takeaway', 'delivery'];
const orderStatuses = ['pending', 'preparing', 'ready', 'served', 'completed', 'cancelled'];
const paymentStatuses = ['pending', 'paid', 'refunded'];
const paymentMethods = ['cash', 'card', 'online', 'other'];

export default function OrderManagement() {
  const { user } = useAuth();
  const { socket, isConnected } = useSocket();
  const dispatch = useDispatch();
  const isAdmin = user?.role === 'owner' || user?.role === 'admin' || user?.role === 'manager';
  const canEdit = isAdmin || user?.permissions?.orders?.edit;
  const { data: orders = [], isLoading, refetch: refetchOrders } = useGetOrdersQuery();
  const { data: staff = [] } = useGetStaffQuery(undefined, {
    skip: !isAdmin, // Only fetch staff list for admins
  });
  const [createOrder] = useCreateOrderMutation();
  const [updateOrder] = useUpdateOrderMutation();
  const [deleteOrder] = useDeleteOrderMutation();

  // Find current user's staff record for auto-assignment
  const currentUserStaff = useMemo(() => {
    if (!isAdmin && staff.length > 0 && user) {
      return staff.find((s) => s.user?._id === user._id || s.user === user._id);
    }
    return null;
  }, [staff, user, isAdmin]);

  // Listen to socket events for real-time order updates
  useEffect(() => {
    if (!socket || !isConnected) {
      console.log('Socket not connected:', { socket: !!socket, isConnected });
      return;
    }
    
    console.log('Setting up order socket listeners');

    const handleOrderCreated = (newOrder) => {
      console.log('Socket event: order_created received', newOrder);
      
      // For employees, only process orders assigned to them
      if (!isAdmin) {
        const orderStaffId = newOrder.staff?._id || newOrder.staff;
        const userStaffId = currentUserStaff?._id;
        
        if (!userStaffId || orderStaffId?.toString() !== userStaffId?.toString()) {
          console.log('Order not assigned to current employee, ignoring');
          return;
        }
      }
      
      // Check if order already exists in current data (avoid duplicates)
      const currentOrders = orders || [];
      const exists = currentOrders.some((o) => o._id?.toString() === newOrder._id?.toString());
      
      if (exists) {
        console.log('Order already exists in cache, skipping update');
        return;
      }
      
      // Try to update cache directly first
      let cacheUpdated = false;
      try {
        dispatch(
          orderApi.util.updateQueryData('getOrders', undefined, (draft) => {
            if (Array.isArray(draft)) {
              const alreadyExists = draft.some((o) => o._id?.toString() === newOrder._id?.toString());
              if (!alreadyExists) {
                draft.unshift(newOrder);
                cacheUpdated = true;
                console.log('Order added to cache via updateQueryData');
              }
            }
          })
        );
      } catch (error) {
        console.log('updateQueryData failed, will refetch:', error);
      }
      
      // If cache update didn't work, refetch
      if (!cacheUpdated) {
        console.log('Refetching orders...');
        refetchOrders();
      }
      
      toast.info('New order created');
    };

    const handleOrderUpdated = (updatedOrder) => {
      console.log('Socket event: order_updated received', updatedOrder);
      
      const orderStaffId = updatedOrder.staff?._id?.toString() || updatedOrder.staff?.toString();
      const userStaffId = currentUserStaff?._id?.toString();
      
      // Check if this is the order we just updated (to avoid duplicate toasts)
      const isOwnUpdate = editingOrderRef.current && editingOrderRef.current._id?.toString() === updatedOrder._id?.toString();
      
      // For employees, check if they should have access to this order
      if (!isAdmin) {
        const isAssignedToMe = userStaffId && orderStaffId && orderStaffId === userStaffId;
        const wasAssignedToMe = orders?.some((o) => {
          const oId = o._id?.toString() === updatedOrder._id?.toString();
          const oStaffId = o.staff?._id?.toString() || o.staff?.toString();
          return oId && oStaffId === userStaffId;
        });
        
        // If order is not assigned to this employee, remove it from their list
        if (!isAssignedToMe) {
          console.log('Order not assigned to current employee, removing from list', {
            orderStaffId,
            userStaffId,
            orderNumber: updatedOrder.orderNumber
          });
          
          // Remove order from cache if it exists
          try {
            dispatch(
              orderApi.util.updateQueryData('getOrders', undefined, (draft) => {
                if (Array.isArray(draft)) {
                  const beforeLength = draft.length;
                  const filtered = draft.filter((o) => o._id?.toString() !== updatedOrder._id?.toString());
                  if (filtered.length < beforeLength) {
                    console.log('Order removed from employee list');
                  }
                  return filtered;
                }
                return draft;
              })
            );
            dispatch(
              orderApi.util.updateQueryData('getOrders', {}, (draft) => {
                if (Array.isArray(draft)) {
                  return draft.filter((o) => o._id?.toString() !== updatedOrder._id?.toString());
                }
                return draft;
              })
            );
          } catch (e) {
            console.log('Failed to remove order from cache:', e);
            dispatch(orderApi.util.invalidateTags(['Order']));
            refetchOrders();
          }
          return;
        }
        
        // If order is newly assigned to this employee (wasn't in their list before)
        if (isAssignedToMe && !wasAssignedToMe) {
          console.log('Order newly assigned to employee, adding to list', {
            orderNumber: updatedOrder.orderNumber,
            staffName: updatedOrder.staff?.name
          });
        }
      }
      
      // Update cache with updated order
      let cacheUpdated = false;
      let orderWasAdded = false;
      
      try {
        // Try updating with undefined params
        try {
          dispatch(
            orderApi.util.updateQueryData('getOrders', undefined, (draft) => {
              if (Array.isArray(draft)) {
                const index = draft.findIndex((o) => 
                  o._id?.toString() === updatedOrder._id?.toString() || 
                  o._id === updatedOrder._id
                );
                if (index !== -1) {
                  // Replace the entire order object to ensure all fields are updated (including staff assignment)
                  draft[index] = { ...updatedOrder };
                  cacheUpdated = true;
                  console.log('Order updated in cache (undefined params)');
                } else {
                  // Order not in cache - might be a new assignment, add it
                  // For admins, always add. For employees, only if assigned to them
                  const shouldAdd = isAdmin || (userStaffId && orderStaffId && orderStaffId === userStaffId);
                  if (shouldAdd) {
                    draft.unshift(updatedOrder);
                    orderWasAdded = true;
                    cacheUpdated = true;
                    console.log('Order added to cache (new assignment)', {
                      orderNumber: updatedOrder.orderNumber,
                      isAdmin,
                      userStaffId,
                      orderStaffId
                    });
                  }
                }
              } else {
                // Draft is not an array, initialize it
                const shouldAdd = isAdmin || (userStaffId && orderStaffId && orderStaffId === userStaffId);
                if (shouldAdd) {
                  return [updatedOrder];
                }
              }
            })
          );
        } catch (e) {
          console.log('Failed to update cache with undefined params:', e);
        }
        
        // Also try with empty object params
        try {
          dispatch(
            orderApi.util.updateQueryData('getOrders', {}, (draft) => {
              if (Array.isArray(draft)) {
                const index = draft.findIndex((o) => 
                  o._id?.toString() === updatedOrder._id?.toString() || 
                  o._id === updatedOrder._id
                );
                if (index !== -1) {
                  draft[index] = { ...updatedOrder };
                  if (!cacheUpdated) cacheUpdated = true;
                } else if (!cacheUpdated) {
                  // Order not in cache - might be a new assignment, add it
                  const shouldAdd = isAdmin || (userStaffId && orderStaffId && orderStaffId === userStaffId);
                  if (shouldAdd) {
                    draft.unshift(updatedOrder);
                    if (!orderWasAdded) orderWasAdded = true;
                    if (!cacheUpdated) cacheUpdated = true;
                  }
                }
              }
            })
          );
        } catch (e) {
          console.log('Failed to update cache with empty params:', e);
        }
        
        if (!cacheUpdated) {
          console.log('Cache update failed, refetching orders...');
          // Invalidate and refetch
          dispatch(orderApi.util.invalidateTags(['Order']));
          refetchOrders();
        }
        
        // Only show toast if this is not our own update (to avoid duplicate toasts)
        if (!isOwnUpdate) {
          if (orderWasAdded) {
            toast.success('New order assigned to you!');
          } else {
            toast.info('Order updated');
          }
        }
      } catch (error) {
        console.error('Error updating order cache:', error);
        dispatch(orderApi.util.invalidateTags(['Order']));
        refetchOrders();
        if (!isOwnUpdate) {
          toast.info('Order updated - refreshing list...');
        }
      }
    };

    const handleOrderDeleted = ({ id }) => {
      console.log('Socket event: order_deleted received', id);
      
      // For employees, check if the deleted order was in their list
      // If it wasn't assigned to them, they won't have it in their cache anyway
      // But we still need to check to avoid unnecessary processing
      if (!isAdmin) {
        // Check if this order exists in current orders (if it does, it's assigned to them)
        const orderExists = orders?.some((o) => o._id?.toString() === id?.toString());
        if (!orderExists) {
          console.log('Deleted order not in employee\'s list, ignoring');
          return;
        }
      }
      
      // Remove order from cache
      let cacheUpdated = false;
      try {
        dispatch(
          orderApi.util.updateQueryData('getOrders', undefined, (draft) => {
            if (Array.isArray(draft)) {
              const beforeLength = draft.length;
              const filtered = draft.filter((o) => o._id?.toString() !== id?.toString());
              if (filtered.length < beforeLength) {
                cacheUpdated = true;
                console.log('Order removed from cache');
                return filtered;
              }
            }
            return draft;
          })
        );
        
        // Also try with empty object params
        try {
          dispatch(
            orderApi.util.updateQueryData('getOrders', {}, (draft) => {
              if (Array.isArray(draft)) {
                return draft.filter((o) => o._id?.toString() !== id?.toString());
              }
              return draft;
            })
          );
        } catch (e) {
          // Ignore if this fails
        }
        
        if (!cacheUpdated) {
          console.log('Refetching orders after delete...');
          refetchOrders();
        }
        
        toast.info('Order deleted');
      } catch (error) {
        console.error('Error updating order cache:', error);
        dispatch(orderApi.util.invalidateTags(['Order']));
        refetchOrders();
      }
    };

    socket.on('order_created', handleOrderCreated);
    socket.on('order_updated', handleOrderUpdated);
    socket.on('order_deleted', handleOrderDeleted);

    return () => {
      socket.off('order_created', handleOrderCreated);
      socket.off('order_updated', handleOrderUpdated);
      socket.off('order_deleted', handleOrderDeleted);
    };
  }, [socket, isConnected, dispatch, orders, refetchOrders, isAdmin, currentUserStaff]);

  const [open, setOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState(null);
  const editingOrderRef = useRef(editingOrder);
  
  // Keep ref in sync with state
  useEffect(() => {
    editingOrderRef.current = editingOrder;
  }, [editingOrder]);
  
  const [formData, setFormData] = useState({
    orderType: 'dining',
    items: [],
    customer: { name: '', phone: '', email: '', address: '' },
    tableNumber: '',
    staff: '',
    subtotal: 0,
    tax: 0,
    discount: 0,
    deliveryCharge: 0,
    total: 0,
    paymentMethod: 'cash',
    paymentStatus: 'pending',
    status: 'pending',
  });

  const handleOpen = (order = null) => {
    if (order) {
      setEditingOrder(order);
      setFormData({
        orderType: order.orderType || 'dining',
        items: order.items || [],
        customer: order.customer || { name: '', phone: '', email: '', address: '' },
        tableNumber: order.tableNumber || '',
        staff: order.staff?._id || order.staff || '',
        subtotal: order.subtotal || 0,
        tax: order.tax || 0,
        discount: order.discount || 0,
        deliveryCharge: order.deliveryCharge || 0,
        total: order.total || 0,
        paymentMethod: order.paymentMethod || 'cash',
        paymentStatus: order.paymentStatus || 'pending',
        status: order.status || 'pending',
      });
    } else {
      setEditingOrder(null);
      // Auto-assign staff for employees
      const defaultStaff = !isAdmin && currentUserStaff ? currentUserStaff._id : '';
      setFormData({
        orderType: 'dining',
        items: [],
        customer: { name: '', phone: '', email: '', address: '' },
        tableNumber: '',
        staff: defaultStaff,
        subtotal: 0,
        tax: 0,
        discount: 0,
        deliveryCharge: 0,
        total: 0,
        paymentMethod: 'cash',
        paymentStatus: 'pending',
        status: 'pending',
      });
    }
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setEditingOrder(null);
  };

  const handleSubmit = async () => {
    try {
      // Prepare form data - convert empty string to null/undefined
      const submitData = {
        ...formData,
        staff: formData.staff || undefined, // Convert empty string to undefined
      };
      
      if (editingOrder) {
        await updateOrder({ id: editingOrder._id, ...submitData }).unwrap();
        toast.success('Order updated successfully');
      } else {
        await createOrder(submitData).unwrap();
        toast.success('Order created successfully');
      }
      handleClose();
    } catch (error) {
      toast.error(error?.data?.message || 'Failed to save order');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this order?')) {
      try {
        await deleteOrder(id).unwrap();
        toast.success('Order deleted successfully');
      } catch (error) {
        toast.error(error?.data?.message || 'Failed to delete order');
      }
    }
  };

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Order Management</Typography>
        {canEdit && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => handleOpen()}
          >
            Create Order
          </Button>
        )}
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Order Number</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Customer</TableCell>
              <TableCell>Items</TableCell>
              <TableCell>Total</TableCell>
              <TableCell>Assigned Staff</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Payment</TableCell>
              {canEdit && <TableCell>Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {orders.map((order) => (
              <TableRow key={order._id}>
                <TableCell>{order.orderNumber}</TableCell>
                <TableCell>
                  <Chip label={order.orderType} size="small" />
                </TableCell>
                <TableCell>{order.customer?.name || 'N/A'}</TableCell>
                <TableCell>{order.items?.length || 0} items</TableCell>
                <TableCell>${order.total?.toFixed(2)}</TableCell>
                <TableCell>
                  {order.staff?.name ? (
                    <Chip label={order.staff.name} size="small" variant="outlined" />
                  ) : (
                    <Typography variant="body2" color="textSecondary">Unassigned</Typography>
                  )}
                </TableCell>
                <TableCell>
                  <Chip
                    label={order.status}
                    color={order.status === 'completed' ? 'success' : 'default'}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  <Chip
                    label={order.paymentStatus}
                    color={order.paymentStatus === 'paid' ? 'success' : 'warning'}
                    size="small"
                  />
                </TableCell>
                {canEdit && (
                  <TableCell>
                    <IconButton size="small" onClick={() => handleOpen(order)}>
                      <EditIcon />
                    </IconButton>
                    <IconButton size="small" onClick={() => handleDelete(order._id)}>
                      <DeleteIcon />
                    </IconButton>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
        <DialogTitle>{editingOrder ? 'Edit Order' : 'Create Order'}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                select
                label="Order Type"
                value={formData.orderType}
                onChange={(e) => setFormData({ ...formData, orderType: e.target.value })}
                required
              >
                {orderTypes.map((type) => (
                  <MenuItem key={type} value={type}>
                    {type}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            {formData.orderType === 'dining' && (
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Table Number"
                  value={formData.tableNumber}
                  onChange={(e) => setFormData({ ...formData, tableNumber: e.target.value })}
                />
              </Grid>
            )}
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Customer Name"
                value={formData.customer.name}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    customer: { ...formData.customer, name: e.target.value },
                  })
                }
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Customer Phone"
                value={formData.customer.phone}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    customer: { ...formData.customer, phone: e.target.value },
                  })
                }
              />
            </Grid>
            {formData.orderType === 'delivery' && (
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Delivery Address"
                  value={formData.customer.address}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      customer: { ...formData.customer, address: e.target.value },
                    })
                  }
                />
              </Grid>
            )}
            {isAdmin && (
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  select
                  label="Assign to Staff"
                  value={formData.staff}
                  onChange={(e) => setFormData({ ...formData, staff: e.target.value })}
                >
                  <MenuItem value="">None</MenuItem>
                  {staff
                    .filter((s) => s.status === 'active')
                    .map((member) => (
                      <MenuItem key={member._id} value={member._id}>
                        {member.name} ({member.position})
                      </MenuItem>
                    ))}
                </TextField>
              </Grid>
            )}
            {!isAdmin && currentUserStaff && (
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Assigned to"
                  value={`${currentUserStaff.name} (${currentUserStaff.position})`}
                  disabled
                  helperText="Orders you create are automatically assigned to you"
                />
              </Grid>
            )}
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth
                label="Tax"
                type="number"
                value={formData.tax}
                onChange={(e) => setFormData({ ...formData, tax: parseFloat(e.target.value) || 0 })}
                inputProps={{ min: 0, step: 0.01 }}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth
                label="Discount"
                type="number"
                value={formData.discount}
                onChange={(e) => setFormData({ ...formData, discount: parseFloat(e.target.value) || 0 })}
                inputProps={{ min: 0, step: 0.01 }}
              />
            </Grid>
            {formData.orderType === 'delivery' && (
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  label="Delivery Charge"
                  type="number"
                  value={formData.deliveryCharge}
                  onChange={(e) =>
                    setFormData({ ...formData, deliveryCharge: parseFloat(e.target.value) || 0 })
                  }
                  inputProps={{ min: 0, step: 0.01 }}
                />
              </Grid>
            )}
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                select
                label="Status"
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              >
                {orderStatuses.map((status) => (
                  <MenuItem key={status} value={status}>
                    {status}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                select
                label="Payment Status"
                value={formData.paymentStatus}
                onChange={(e) => setFormData({ ...formData, paymentStatus: e.target.value })}
              >
                {paymentStatuses.map((status) => (
                  <MenuItem key={status} value={status}>
                    {status}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                select
                label="Payment Method"
                value={formData.paymentMethod}
                onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
              >
                {paymentMethods.map((method) => (
                  <MenuItem key={method} value={method}>
                    {method}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained">
            {editingOrder ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
