const express = require('express');
const router = express.Router();
const reportsController = require('../controllers/reportsController');
const { verifyToken, authorize } = require('../middleware/auth');

// Apply authentication middleware
router.use(verifyToken);

// @route   GET /api/reports/cycle/:id/summary
// @desc    Get feedback cycle summary report
// @access  Private (Admin)
router.get('/cycle/:id/summary', authorize('admin', 'super_admin'), reportsController.getCycleSummaryReport);

// @route   GET /api/reports/faculty/:id
// @desc    Get detailed faculty report
// @access  Private (Admin)
router.get('/faculty/:id', authorize('admin', 'super_admin'), reportsController.getFacultyReport);

// @route   GET /api/reports/course/:id
// @desc    Get course-wise detailed report
// @access  Private (Admin)
router.get('/course/:id', authorize('admin', 'super_admin'), reportsController.getCourseReport);

// @route   GET /api/reports/department/:id
// @desc    Get department-wise analysis
// @access  Private (Admin)
router.get('/department/:id', authorize('admin', 'super_admin'), reportsController.getDepartmentReport);

// @route   GET /api/reports/comparative
// @desc    Get comparative analysis across institutions
// @access  Private (Super Admin only)
router.get('/comparative', authorize('super_admin'), reportsController.getComparativeReport);

// @route   GET /api/reports/export
// @desc    Export report data to CSV/PDF
// @access  Private (Admin)
router.get('/export', authorize('admin', 'super_admin'), reportsController.exportReportData);

// @route   GET /api/reports/summary
// @desc    Get feedback reports summary
// @access  Private (Faculty and Admin only)
router.get('/summary', authorize('faculty', 'admin', 'super_admin'), async (req, res) => {
  try {
    res.json({
      success: true,
      message: 'Reports summary route - to be implemented',
      data: {}
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;