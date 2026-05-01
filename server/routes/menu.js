const express = require('express');
const router = express.Router();
const Menu = require('../models/Menu');
const upload = require('../middleware/upload');
const { auth, checkPermission } = require('../middleware/auth');
const { emitToOrganization } = require('../socket');

/**
 * @swagger
 * /api/menu:
 *   get:
 *     summary: Get all menu items
 *     tags: [Menu]
 *     security: []
 *     parameters:
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *           enum: [appetizer, main-course, dessert, beverage, salad, soup, other]
 *         description: Filter by category
 *       - in: query
 *         name: availability
 *         schema:
 *           type: boolean
 *         description: Filter by availability
 *     responses:
 *       200:
 *         description: List of menu items
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/MenuItem'
 *       500:
 *         description: Server error
 */
router.get('/', auth, checkPermission('menu', 'view'), async (req, res) => {
  try {
    const { category, availability } = req.query;
    const query = { organization: req.user.organization };
    if (category) query.category = category;
    if (availability !== undefined) query.availability = availability === 'true';
    
    const menu = await Menu.find(query).sort({ createdAt: -1 });
    res.json(menu);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/menu/{id}:
 *   get:
 *     summary: Get a single menu item by ID
 *     tags: [Menu]
 *     security: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Menu item ID
 *     responses:
 *       200:
 *         description: Menu item details
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MenuItem'
 *       404:
 *         description: Menu item not found
 *       500:
 *         description: Server error
 */
router.get('/:id', auth, checkPermission('menu', 'view'), async (req, res) => {
  try {
    const menuItem = await Menu.findOne({
      _id: req.params.id,
      organization: req.user.organization
    });
    if (!menuItem) {
      return res.status(404).json({ message: 'Menu item not found' });
    }
    res.json(menuItem);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/menu:
 *   post:
 *     summary: Create a new menu item
 *     tags: [Menu]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - price
 *               - cost
 *             properties:
 *               name:
 *                 type: string
 *                 example: Grilled Chicken
 *               description:
 *                 type: string
 *                 example: Delicious grilled chicken with herbs
 *               category:
 *                 type: string
 *                 enum: [appetizer, main-course, dessert, beverage, salad, soup, other]
 *                 example: main-course
 *               price:
 *                 type: number
 *                 example: 25.99
 *               cost:
 *                 type: number
 *                 example: 10.00
 *               image:
 *                 type: string
 *                 format: binary
 *                 description: Menu item image
 *               availability:
 *                 type: boolean
 *                 default: true
 *               preparationTime:
 *                 type: number
 *                 example: 20
 *     responses:
 *       201:
 *         description: Menu item created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MenuItem'
 *       400:
 *         description: Bad request
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.post('/', auth, checkPermission('menu', 'edit'), upload.single('image'), async (req, res) => {
  try {
    const menuData = { 
      ...req.body,
      organization: req.user.organization
    };
    if (req.file) {
      menuData.image = `/uploads/${req.file.filename}`;
    }
    if (menuData.price) menuData.price = parseFloat(menuData.price);
    if (menuData.cost) menuData.cost = parseFloat(menuData.cost);
    
    const menuItem = new Menu(menuData);
    await menuItem.save();
    
    // Emit socket event for new menu item
    emitToOrganization(req.user.organization.toString(), 'menu_created', menuItem);
    
    res.status(201).json(menuItem);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/menu/{id}:
 *   put:
 *     summary: Update a menu item
 *     tags: [Menu]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Menu item ID
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               category:
 *                 type: string
 *                 enum: [appetizer, main-course, dessert, beverage, salad, soup, other]
 *               price:
 *                 type: number
 *               cost:
 *                 type: number
 *               image:
 *                 type: string
 *                 format: binary
 *               availability:
 *                 type: boolean
 *               preparationTime:
 *                 type: number
 *     responses:
 *       200:
 *         description: Menu item updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MenuItem'
 *       404:
 *         description: Menu item not found
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.put('/:id', auth, checkPermission('menu', 'edit'), upload.single('image'), async (req, res) => {
  try {
    const menuItem = await Menu.findOne({
      _id: req.params.id,
      organization: req.user.organization
    });
    
    if (!menuItem) {
      return res.status(404).json({ message: 'Menu item not found' });
    }
    
    const menuData = { ...req.body };
    if (req.file) {
      menuData.image = `/uploads/${req.file.filename}`;
    }
    if (menuData.price) menuData.price = parseFloat(menuData.price);
    if (menuData.cost) menuData.cost = parseFloat(menuData.cost);
    
    Object.assign(menuItem, menuData);
    menuItem.updatedAt = Date.now();
    await menuItem.save();
    
    // Emit socket event for menu update
    emitToOrganization(req.user.organization.toString(), 'menu_updated', menuItem);
    
    res.json(menuItem);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/menu/{id}:
 *   delete:
 *     summary: Delete a menu item
 *     tags: [Menu]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Menu item ID
 *     responses:
 *       200:
 *         description: Menu item deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Menu item deleted successfully
 *       404:
 *         description: Menu item not found
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.delete('/:id', auth, checkPermission('menu', 'edit'), async (req, res) => {
  try {
    const menuItem = await Menu.findOneAndDelete({
      _id: req.params.id,
      organization: req.user.organization
    });
    if (!menuItem) {
      return res.status(404).json({ message: 'Menu item not found' });
    }
    
    // Emit socket event for menu deletion
    emitToOrganization(req.user.organization.toString(), 'menu_deleted', { id: menuItem._id });
    
    res.json({ message: 'Menu item deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
