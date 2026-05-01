const express = require('express');
const router = express.Router();
const Salary = require('../models/Salary');
const Staff = require('../models/Staff');
const { auth, checkPermission, adminAuth } = require('../middleware/auth');
const { emitToOrganization } = require('../socket');

// Get all salary records
router.get('/', auth, checkPermission('salary', 'view'), async (req, res) => {
  try {
    const { month, year, staff } = req.query;
    const query = { organization: req.user.organization };
    if (month) query.month = parseInt(month);
    if (year) query.year = parseInt(year);
    if (staff) query.staff = staff;
    
    const salaries = await Salary.find(query)
      .populate('staff', 'name employeeId position')
      .sort({ year: -1, month: -1 });
    res.json(salaries);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get single salary record
router.get('/:id', auth, checkPermission('salary', 'view'), async (req, res) => {
  try {
    const salary = await Salary.findOne({
      _id: req.params.id,
      organization: req.user.organization
    })
      .populate('staff');
    if (!salary) {
      return res.status(404).json({ message: 'Salary record not found' });
    }
    res.json(salary);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create salary record
router.post('/', auth, checkPermission('salary', 'edit'), async (req, res) => {
  try {
    const { staff: staffId, month, year, baseSalary, bonuses, deductions, overtime } = req.body;
    
    const staff = await Staff.findOne({
      _id: staffId,
      organization: req.user.organization
    });
    
    if (!staff) {
      return res.status(404).json({ message: 'Staff not found' });
    }
    
    const overtimeAmount = overtime ? (overtime.hours || 0) * (overtime.rate || 0) : 0;
    
    const salary = new Salary({
      organization: req.user.organization,
      staff: staffId,
      month: parseInt(month),
      year: parseInt(year),
      baseSalary: parseFloat(baseSalary) || staff.salary,
      bonuses: parseFloat(bonuses) || 0,
      deductions: parseFloat(deductions) || 0,
      overtime: {
        hours: overtime?.hours || 0,
        rate: overtime?.rate || 0,
        amount: overtimeAmount
      }
    });
    
    await salary.save();
    const populatedSalary = await Salary.findById(salary._id).populate('staff');
    
    // Emit socket event for new salary record
    emitToOrganization(req.user.organization.toString(), 'salary_created', populatedSalary);
    
    res.status(201).json(populatedSalary);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update salary record
router.put('/:id', auth, checkPermission('salary', 'edit'), async (req, res) => {
  try {
    const salary = await Salary.findOne({
      _id: req.params.id,
      organization: req.user.organization
    });
    
    if (!salary) {
      return res.status(404).json({ message: 'Salary record not found' });
    }
    
    const { overtime } = req.body;
    if (overtime) {
      req.body.overtime.amount = (overtime.hours || 0) * (overtime.rate || 0);
    }
    
    Object.assign(salary, req.body);
    await salary.save();
    
    const updatedSalary = await Salary.findById(salary._id).populate('staff');
    
    // Emit socket event for salary update
    emitToOrganization(req.user.organization.toString(), 'salary_updated', updatedSalary);
    
    res.json(updatedSalary);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Delete salary record
router.delete('/:id', auth, checkPermission('salary', 'edit'), async (req, res) => {
  try {
    const salary = await Salary.findOneAndDelete({
      _id: req.params.id,
      organization: req.user.organization
    });
    if (!salary) {
      return res.status(404).json({ message: 'Salary record not found' });
    }
    
    // Emit socket event for salary deletion
    emitToOrganization(req.user.organization.toString(), 'salary_deleted', { id: salary._id });
    
    res.json({ message: 'Salary record deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
