const express = require('express');
const router = express.Router();
const Sales = require('../models/Sales');
const Order = require('../models/Order');
const Menu = require('../models/Menu');
const { auth, checkPermission } = require('../middleware/auth');

// Get all sales records
router.get('/', auth, checkPermission('sales', 'view'), async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const query = { organization: req.user.organization };
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }
    
    const sales = await Sales.find(query)
      .populate('orders')
      .sort({ date: -1 });
    res.json(sales);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get sales summary
router.get('/summary', auth, checkPermission('sales', 'view'), async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const query = { 
      organization: req.user.organization,
      paymentStatus: 'paid' 
    };
    if (startDate || endDate) {
      query.orderDate = {};
      if (startDate) query.orderDate.$gte = new Date(startDate);
      if (endDate) query.orderDate.$lte = new Date(endDate);
    }
    
    const orders = await Order.find(query).populate('items.menuItem');
    
    let totalRevenue = 0;
    let totalCost = 0;
    let orderCount = orders.length;
    let diningRevenue = 0;
    let takeawayRevenue = 0;
    let deliveryRevenue = 0;
    
    for (const order of orders) {
      totalRevenue += order.total;
      
      if (order.orderType === 'dining') diningRevenue += order.total;
      else if (order.orderType === 'takeaway') takeawayRevenue += order.total;
      else if (order.orderType === 'delivery') deliveryRevenue += order.total;
      
      for (const item of order.items) {
        const menuItem = await Menu.findById(item.menuItem);
        if (menuItem) {
          totalCost += menuItem.cost * item.quantity;
        }
      }
    }
    
    const totalProfit = totalRevenue - totalCost;
    const profitMargin = totalRevenue > 0 ? (totalProfit / totalRevenue * 100) : 0;
    
    res.json({
      totalRevenue,
      totalCost,
      totalProfit,
      profitMargin: profitMargin.toFixed(2),
      orderCount,
      diningRevenue,
      takeawayRevenue,
      deliveryRevenue
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create daily sales record
router.post('/daily', auth, checkPermission('sales', 'edit'), async (req, res) => {
  try {
    const { date } = req.body;
    const targetDate = date ? new Date(date) : new Date();
    targetDate.setHours(0, 0, 0, 0);
    
    const nextDay = new Date(targetDate);
    nextDay.setDate(nextDay.getDate() + 1);
    
    const orders = await Order.find({
      organization: req.user.organization,
      orderDate: { $gte: targetDate, $lt: nextDay },
      paymentStatus: 'paid'
    }).populate('items.menuItem');
    
    let totalRevenue = 0;
    let totalCost = 0;
    let diningRevenue = 0;
    let takeawayRevenue = 0;
    let deliveryRevenue = 0;
    
    for (const order of orders) {
      totalRevenue += order.total;
      
      if (order.orderType === 'dining') diningRevenue += order.total;
      else if (order.orderType === 'takeaway') takeawayRevenue += order.total;
      else if (order.orderType === 'delivery') deliveryRevenue += order.total;
      
      for (const item of order.items) {
        const menuItem = await Menu.findById(item.menuItem);
        if (menuItem) {
          totalCost += menuItem.cost * item.quantity;
        }
      }
    }
    
    const sales = await Sales.findOneAndUpdate(
      { organization: req.user.organization, date: targetDate },
      {
        orders: orders.map(o => o._id),
        totalRevenue,
        totalCost,
        totalProfit: totalRevenue - totalCost,
        orderCount: orders.length,
        diningRevenue,
        takeawayRevenue,
        deliveryRevenue
      },
      { upsert: true, new: true }
    );
    
    res.json(sales);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
