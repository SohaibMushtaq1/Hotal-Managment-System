const express = require('express');
const router = express.Router();
const Invoice = require('../models/Invoice');
const Order = require('../models/Order');
const { auth, checkPermission } = require('../middleware/auth');

/**
 * @swagger
 * /api/invoices:
 *   get:
 *     summary: Get all invoices for organization
 *     tags: [Invoices]
 *     security:
 *       - bearerAuth: []
 */
router.get('/', auth, checkPermission('invoices', 'view'), async (req, res) => {
  try {
    const { status, startDate, endDate } = req.query;
    const query = { organization: req.user.organization };
    
    if (status) query.status = status;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const invoices = await Invoice.find(query)
      .populate('order')
      .populate('organization', 'name serialNumber')
      .sort({ createdAt: -1 });
    
    res.json(invoices);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/invoices/{id}:
 *   get:
 *     summary: Get invoice by ID
 *     tags: [Invoices]
 *     security:
 *       - bearerAuth: []
 */
router.get('/:id', auth, checkPermission('invoices', 'view'), async (req, res) => {
  try {
    const invoice = await Invoice.findOne({
      _id: req.params.id,
      organization: req.user.organization
    })
      .populate('order')
      .populate('organization');

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    res.json(invoice);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/invoices:
 *   post:
 *     summary: Create invoice from order
 *     tags: [Invoices]
 *     security:
 *       - bearerAuth: []
 */
router.post('/', auth, checkPermission('invoices', 'edit'), async (req, res) => {
  try {
    const { orderId, customer, notes } = req.body;

    const order = await Order.findOne({
      _id: orderId,
      organization: req.user.organization
    }).populate('items.menuItem');

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    // Check if invoice already exists
    const existingInvoice = await Invoice.findOne({ order: orderId });
    if (existingInvoice) {
      return res.status(400).json({ message: 'Invoice already exists for this order' });
    }

    const invoiceItems = order.items.map(item => ({
      name: item.name,
      quantity: item.quantity,
      unitPrice: item.price,
      total: item.subtotal
    }));

    const Organization = require('../models/Organization');
    const org = await Organization.findById(req.user.organization);
    
    const invoice = new Invoice({
      organization: req.user.organization,
      organizationSerial: org?.serialNumber || req.user.organizationSerial,
      order: orderId,
      customer: customer || order.customer,
      items: invoiceItems,
      subtotal: order.subtotal,
      tax: order.tax,
      discount: order.discount,
      total: order.total,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus === 'paid' ? 'paid' : 'pending',
      notes: notes || order.notes,
      status: 'draft'
    });

    await invoice.save();
    const populatedInvoice = await Invoice.findById(invoice._id)
      .populate('order')
      .populate('organization');

    res.status(201).json(populatedInvoice);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/invoices/{id}:
 *   put:
 *     summary: Update invoice
 *     tags: [Invoices]
 *     security:
 *       - bearerAuth: []
 */
router.put('/:id', auth, checkPermission('invoices', 'edit'), async (req, res) => {
  try {
    const invoice = await Invoice.findOne({
      _id: req.params.id,
      organization: req.user.organization
    });

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    Object.assign(invoice, req.body);
    invoice.updatedAt = Date.now();
    
    if (req.body.paymentStatus === 'paid' && !invoice.paidDate) {
      invoice.paidDate = Date.now();
    }

    await invoice.save();
    const updatedInvoice = await Invoice.findById(invoice._id)
      .populate('order')
      .populate('organization');

    res.json(updatedInvoice);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/invoices/{id}:
 *   delete:
 *     summary: Delete invoice
 *     tags: [Invoices]
 *     security:
 *       - bearerAuth: []
 */
router.delete('/:id', auth, checkPermission('invoices', 'edit'), async (req, res) => {
  try {
    const invoice = await Invoice.findOne({
      _id: req.params.id,
      organization: req.user.organization
    });

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    await Invoice.findByIdAndDelete(req.params.id);
    res.json({ message: 'Invoice deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
