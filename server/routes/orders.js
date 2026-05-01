const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const Menu = require('../models/Menu');
const Staff = require('../models/Staff');
const { auth, checkPermission } = require('../middleware/auth');
const { emitToOrganization } = require('../socket');

// Get all orders
router.get('/', auth, checkPermission('orders', 'view'), async (req, res) => {
  try {
    const { status, orderType, startDate, endDate } = req.query;
    const organizationId = req.user.organization?._id || req.user.organization;
    const query = { organization: organizationId };
    
    // Check if user is an employee (not owner/admin/manager)
    const isAdmin = req.user.role === 'owner' || req.user.role === 'admin' || req.user.role === 'manager';
    
    // If user is an employee, only show orders assigned to them
    if (!isAdmin) {
      // Find the Staff record for the current user
      const userStaff = await Staff.findOne({
        user: req.user.id,
        organization: organizationId
      });
      
      if (userStaff) {
        // Only show orders assigned to this staff member
        query.staff = userStaff._id;
      } else {
        // If employee doesn't have a Staff record, return empty array
        return res.json([]);
      }
    }
    
    // Apply filters
    if (status) query.status = status;
    if (orderType) query.orderType = orderType;
    if (startDate || endDate) {
      query.orderDate = {};
      if (startDate) query.orderDate.$gte = new Date(startDate);
      if (endDate) query.orderDate.$lte = new Date(endDate);
    }

    const orders = await Order.find(query)
      .populate('items.menuItem', 'name price')
      .populate('staff', 'name position')
      .sort({ orderDate: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get single order
router.get('/:id', auth, checkPermission('orders', 'view'), async (req, res) => {
  try {
    const organizationId = req.user.organization?._id || req.user.organization;
    const isAdmin = req.user.role === 'owner' || req.user.role === 'admin' || req.user.role === 'manager';
    
    const query = {
      _id: req.params.id,
      organization: organizationId
    };
    
    // If user is an employee, only allow access to orders assigned to them
    if (!isAdmin) {
      const userStaff = await Staff.findOne({
        user: req.user.id,
        organization: organizationId
      });
      
      if (userStaff) {
        query.staff = userStaff._id;
      } else {
        return res.status(403).json({ message: 'Access denied. Order not assigned to you.' });
      }
    }
    
    const order = await Order.findOne(query)
      .populate('items.menuItem')
      .populate('staff');
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create order
router.post('/', auth, checkPermission('orders', 'edit'), async (req, res) => {
  try {
    const { items, orderType, customer, tableNumber, staff, notes } = req.body;
    
    // Determine staff assignment
    let assignedStaff = staff;
    const isAdmin = req.user.role === 'owner' || req.user.role === 'admin' || req.user.role === 'manager';
    
    // Get organization ID (handle both object and string)
    const organizationId = req.user.organization?._id || req.user.organization;
    
    // If no staff provided and user is an employee (not admin), auto-assign to themselves
    if (!assignedStaff && !isAdmin) {
      // Find the Staff record for the current user
      const userStaff = await Staff.findOne({
        user: req.user.id,
        organization: organizationId
      });
      
      if (userStaff) {
        assignedStaff = userStaff._id;
      }
    }
    
    // Validate staff if provided (for admins)
    if (assignedStaff && isAdmin) {
      const staffMember = await Staff.findOne({
        _id: assignedStaff,
        organization: organizationId
      });
      if (!staffMember) {
        return res.status(400).json({ message: 'Invalid staff member selected' });
      }
    }
    
    // Generate unique order number
    const orderCount = await Order.countDocuments({ organization: req.user.organization });
    const orderNumber = `ORD${String(orderCount + 1).padStart(6, '0')}`;
    
    // Ensure uniqueness (in case of race condition)
    let existingOrder = await Order.findOne({ 
      organization: req.user.organization, 
      orderNumber 
    });
    let counter = 1;
    let finalOrderNumber = orderNumber;
    while (existingOrder) {
      finalOrderNumber = `ORD${String(orderCount + 1 + counter).padStart(6, '0')}`;
      existingOrder = await Order.findOne({ 
        organization: req.user.organization, 
        orderNumber: finalOrderNumber 
      });
      counter++;
    }
    
    const orderItems = await Promise.all(items.map(async (item) => {
      const menuItem = await Menu.findOne({
        _id: item.menuItem,
        organization: req.user.organization
      });
      if (!menuItem) {
        throw new Error(`Menu item ${item.menuItem} not found`);
      }
      return {
        menuItem: item.menuItem,
        name: menuItem.name,
        quantity: item.quantity,
        price: menuItem.price,
        subtotal: menuItem.price * item.quantity
      };
    }));
    
    const subtotal = orderItems.reduce((sum, item) => sum + item.subtotal, 0);
    const tax = subtotal * 0.1; // 10% tax
    const deliveryCharge = orderType === 'delivery' ? 50 : 0;
    const total = subtotal + tax + deliveryCharge;
    
    const order = new Order({
      organization: req.user.organization,
      orderNumber: finalOrderNumber,
      orderType,
      items: orderItems,
      customer,
      tableNumber,
      staff: assignedStaff,
      notes,
      subtotal,
      tax,
      deliveryCharge,
      total
    });
    
    await order.save();
    const populatedOrder = await Order.findById(order._id)
      .populate('items.menuItem')
      .populate('staff');
    
    // Emit socket event for new order
    const orgId = req.user.organization?._id?.toString() || req.user.organization?.toString() || req.user.organization;
    if (orgId) {
      emitToOrganization(orgId, 'order_created', populatedOrder);
      console.log(`Emitted order_created to org:${orgId}`, populatedOrder.orderNumber);
    }
    
    res.status(201).json(populatedOrder);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update order
router.put('/:id', auth, checkPermission('orders', 'edit'), async (req, res) => {
  try {
    const organizationId = req.user.organization?._id || req.user.organization;
    const isAdmin = req.user.role === 'owner' || req.user.role === 'admin' || req.user.role === 'manager';
    
    const query = {
      _id: req.params.id,
      organization: organizationId
    };
    
    // If user is an employee, only allow updating orders assigned to them
    if (!isAdmin) {
      const userStaff = await Staff.findOne({
        user: req.user.id,
        organization: organizationId
      });
      
      if (userStaff) {
        query.staff = userStaff._id;
      } else {
        return res.status(403).json({ message: 'Access denied. You can only update orders assigned to you.' });
      }
    }
    
    const order = await Order.findOne(query);
    
    if (!order) {
      return res.status(404).json({ message: 'Order not found or access denied' });
    }
    
    // Handle staff assignment similar to create
    const { staff } = req.body;
    let assignedStaff = staff;
    
    // If no staff provided and user is an employee (not admin), auto-assign to themselves
    if (!assignedStaff && !isAdmin && !order.staff) {
      const userStaff = await Staff.findOne({
        user: req.user.id,
        organization: organizationId
      });
      if (userStaff) {
        assignedStaff = userStaff._id;
      }
    }
    
    // Store old staff assignment to detect changes (before updating)
    const oldStaffId = order.staff?.toString() || (order.staff ? order.staff.toString() : null);
    
    // Update order fields
    Object.assign(order, req.body);
    
    // Update staff if provided or auto-assigned
    if (assignedStaff !== undefined) {
      order.staff = assignedStaff || null;
    }
    
    if (order.status === 'completed' && !order.completedAt) {
      order.completedAt = Date.now();
    }
    
    await order.save();
    
    // Populate the order with all related data before emitting
    const updatedOrder = await Order.findById(order._id)
      .populate('items.menuItem', 'name price')
      .populate('staff', 'name position employeeId');
    
    // Check if staff assignment changed
    const newStaffId = updatedOrder.staff?._id?.toString() || (updatedOrder.staff ? updatedOrder.staff.toString() : null);
    const staffChanged = oldStaffId !== newStaffId;
    
    // Ensure staff data is properly populated (handle both populated and non-populated cases)
    if (updatedOrder.staff && typeof updatedOrder.staff === 'object' && !updatedOrder.staff.name) {
      // Staff is an ObjectId, need to populate
      const staffMember = await Staff.findById(updatedOrder.staff);
      if (staffMember) {
        updatedOrder.staff = {
          _id: staffMember._id,
          name: staffMember.name,
          position: staffMember.position,
          employeeId: staffMember.employeeId
        };
      }
    }
    
    // Emit socket event for order update - emit to entire organization
    const orgId = organizationId?._id?.toString() || organizationId?.toString() || organizationId;
    if (orgId) {
      emitToOrganization(orgId, 'order_updated', updatedOrder);
      if (staffChanged) {
        console.log(`Emitted order_updated to org:${orgId}`, updatedOrder.orderNumber, 
          `Staff changed from ${oldStaffId || 'Unassigned'} to ${updatedOrder.staff?.name || 'Unassigned'}`);
      } else {
        console.log(`Emitted order_updated to org:${orgId}`, updatedOrder.orderNumber, 
          'Staff:', updatedOrder.staff?.name || 'Unassigned');
      }
    }
    
    res.json(updatedOrder);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Delete order
router.delete('/:id', auth, checkPermission('orders', 'edit'), async (req, res) => {
  try {
    const organizationId = req.user.organization?._id || req.user.organization;
    const isAdmin = req.user.role === 'owner' || req.user.role === 'admin' || req.user.role === 'manager';
    
    const query = {
      _id: req.params.id,
      organization: organizationId
    };
    
    // If user is an employee, only allow deleting orders assigned to them
    if (!isAdmin) {
      const userStaff = await Staff.findOne({
        user: req.user.id,
        organization: organizationId
      });
      
      if (userStaff) {
        query.staff = userStaff._id;
      } else {
        return res.status(403).json({ message: 'Access denied. You can only delete orders assigned to you.' });
      }
    }
    
    const order = await Order.findOneAndDelete(query);
    if (!order) {
      return res.status(404).json({ message: 'Order not found or access denied' });
    }
    
    // Emit socket event for order deletion
    const orgId = organizationId?._id?.toString() || organizationId?.toString() || organizationId;
    if (orgId) {
      emitToOrganization(orgId, 'order_deleted', { id: order._id });
      console.log(`Emitted order_deleted to org:${orgId}`, order.orderNumber);
    }
    
    res.json({ message: 'Order deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
