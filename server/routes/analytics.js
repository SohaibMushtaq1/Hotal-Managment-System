const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const Menu = require('../models/Menu');
const Sales = require('../models/Sales');
const { auth, checkPermission } = require('../middleware/auth');

// Get dashboard analytics
router.get('/dashboard', auth, checkPermission('analytics', 'view'), async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    
    // Today's stats
    const todayOrders = await Order.find({
      organization: req.user.organization,
      orderDate: { $gte: today, $lt: tomorrow }
    });
    const todayRevenue = todayOrders
      .filter(o => o.paymentStatus === 'paid')
      .reduce((sum, o) => sum + o.total, 0);
    
    // This month's stats
    const monthOrders = await Order.find({
      organization: req.user.organization,
      orderDate: { $gte: thisMonth, $lt: nextMonth }
    });
    const monthRevenue = monthOrders
      .filter(o => o.paymentStatus === 'paid')
      .reduce((sum, o) => sum + o.total, 0);
    
    // Order type distribution
    const orderTypes = {
      dining: await Order.countDocuments({ 
        organization: req.user.organization,
        orderType: 'dining' 
      }),
      takeaway: await Order.countDocuments({ 
        organization: req.user.organization,
        orderType: 'takeaway' 
      }),
      delivery: await Order.countDocuments({ 
        organization: req.user.organization,
        orderType: 'delivery' 
      })
    };
    
    // Status distribution
    const orderStatus = {
      pending: await Order.countDocuments({ 
        organization: req.user.organization,
        status: 'pending' 
      }),
      preparing: await Order.countDocuments({ 
        organization: req.user.organization,
        status: 'preparing' 
      }),
      ready: await Order.countDocuments({ 
        organization: req.user.organization,
        status: 'ready' 
      }),
      completed: await Order.countDocuments({ 
        organization: req.user.organization,
        status: 'completed' 
      })
    };
    
    // Revenue by type
    const revenueByType = {
      dining: monthOrders
        .filter(o => o.orderType === 'dining' && o.paymentStatus === 'paid')
        .reduce((sum, o) => sum + o.total, 0),
      takeaway: monthOrders
        .filter(o => o.orderType === 'takeaway' && o.paymentStatus === 'paid')
        .reduce((sum, o) => sum + o.total, 0),
      delivery: monthOrders
        .filter(o => o.orderType === 'delivery' && o.paymentStatus === 'paid')
        .reduce((sum, o) => sum + o.total, 0)
    };
    
    // Daily revenue for last 7 days
    const dailyRevenue = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);
      
      const dayOrders = await Order.find({
        organization: req.user.organization,
        orderDate: { $gte: date, $lt: nextDate },
        paymentStatus: 'paid'
      });
      const revenue = dayOrders.reduce((sum, o) => sum + o.total, 0);
      dailyRevenue.push({
        date: date.toISOString().split('T')[0],
        revenue
      });
    }
    
    // Top selling items
    const allOrders = await Order.find({ 
      organization: req.user.organization,
      paymentStatus: 'paid' 
    })
      .populate('items.menuItem');
    const itemSales = {};
    
    allOrders.forEach(order => {
      order.items.forEach(item => {
        const itemId = item.menuItem._id.toString();
        if (!itemSales[itemId]) {
          itemSales[itemId] = {
            name: item.name,
            quantity: 0,
            revenue: 0
          };
        }
        itemSales[itemId].quantity += item.quantity;
        itemSales[itemId].revenue += item.subtotal;
      });
    });
    
    const topItems = Object.values(itemSales)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 10);
    
    res.json({
      today: {
        orders: todayOrders.length,
        revenue: todayRevenue
      },
      thisMonth: {
        orders: monthOrders.length,
        revenue: monthRevenue
      },
      orderTypes,
      orderStatus,
      revenueByType,
      dailyRevenue,
      topItems
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get revenue chart data
router.get('/revenue-chart', auth, checkPermission('analytics', 'view'), async (req, res) => {
  try {
    const { period = '7d' } = req.query;
    const data = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    let days = 7;
    if (period === '30d') days = 30;
    else if (period === '90d') days = 90;
    
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);
      
      const orders = await Order.find({
        organization: req.user.organization,
        orderDate: { $gte: date, $lt: nextDate },
        paymentStatus: 'paid'
      });
      
      const revenue = orders.reduce((sum, o) => sum + o.total, 0);
      data.push({
        date: date.toISOString().split('T')[0],
        revenue
      });
    }
    
    res.json(data);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
