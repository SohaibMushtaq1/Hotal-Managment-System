const express = require('express');
const router = express.Router();
const Inventory = require('../models/Inventory');
const { auth, checkPermission } = require('../middleware/auth');
const { emitToOrganization } = require('../socket');

// Get all inventory items
router.get('/', auth, checkPermission('inventory', 'view'), async (req, res) => {
  try {
    const { category, status } = req.query;
    const query = { organization: req.user.organization };
    if (category) query.category = category;
    if (status) query.status = status;
    
    const inventory = await Inventory.find(query).sort({ name: 1 });
    res.json(inventory);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get single inventory item
router.get('/:id', auth, checkPermission('inventory', 'view'), async (req, res) => {
  try {
    const item = await Inventory.findOne({
      _id: req.params.id,
      organization: req.user.organization
    });
    if (!item) {
      return res.status(404).json({ message: 'Inventory item not found' });
    }
    res.json(item);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create inventory item
router.post('/', auth, checkPermission('inventory', 'edit'), async (req, res) => {
  try {
    const inventoryItem = new Inventory({
      ...req.body,
      organization: req.user.organization
    });
    await inventoryItem.save();
    
    // Emit socket event for new inventory item
    emitToOrganization(req.user.organization.toString(), 'inventory_created', inventoryItem);
    
    res.status(201).json(inventoryItem);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update inventory item
router.put('/:id', auth, checkPermission('inventory', 'edit'), async (req, res) => {
  try {
    const item = await Inventory.findOne({
      _id: req.params.id,
      organization: req.user.organization
    });
    
    if (!item) {
      return res.status(404).json({ message: 'Inventory item not found' });
    }
    
    Object.assign(item, req.body);
    item.updatedAt = Date.now();
    await item.save();
    
    // Emit socket event for inventory update
    emitToOrganization(req.user.organization.toString(), 'inventory_updated', item);
    
    res.json(item);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Delete inventory item
router.delete('/:id', auth, checkPermission('inventory', 'edit'), async (req, res) => {
  try {
    const item = await Inventory.findOneAndDelete({
      _id: req.params.id,
      organization: req.user.organization
    });
    if (!item) {
      return res.status(404).json({ message: 'Inventory item not found' });
    }
    
    // Emit socket event for inventory deletion
    emitToOrganization(req.user.organization.toString(), 'inventory_deleted', { id: item._id });
    
    res.json({ message: 'Inventory item deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get low stock items
router.get('/alerts/low-stock', auth, checkPermission('inventory', 'view'), async (req, res) => {
  try {
    const lowStockItems = await Inventory.find({
      organization: req.user.organization,
      $or: [
        { status: 'low-stock' },
        { status: 'out-of-stock' }
      ]
    });
    res.json(lowStockItems);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
