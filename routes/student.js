const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const studentController = require('../controllers/studentController');
const { verifyToken, authorize } = require('../middleware/auth');

// Apply authentication and authorization middleware
router.use(verifyToken);
router.use(authorize('student'));

// @route   GET /api/student/feedback/cycles
// @desc    Get active feedback cycles for student
// @access  Private (Student)
router.get('/feedback/cycles', studentController.getActiveCycles);

// @route   GET /api/student/feedback/courses
// @desc    Get student's enrolled courses for feedback
// @access  Private (Student)
router.get('/feedback/courses', studentController.getEnrolledCourses);

// @route   GET /api/student/feedback/form
// @desc    Get feedback form for a course
// @access  Private (Student)
router.get('/feedback/form', studentController.getFeedbackForm);

// @route   POST /api/student/feedback/submit
// @desc    Submit feedback for a course
// @access  Private (Student)
router.post('/feedback/submit', [
  body('cycle_id').isInt().withMessage('Valid cycle ID is required'),
  body('course_id').isInt().withMessage('Valid course ID is required'),
  body('responses').isArray({ min: 1 }).withMessage('At least one response is required'),
  body('responses.*.question_id').isInt().withMessage('Valid question ID is required for each response'),
  body('responses.*.response_value').notEmpty().withMessage('Response value is required for each response')
], studentController.submitFeedback);

// @route   GET /api/student/feedback/history
// @desc    Get student's feedback submission history
// @access  Private (Student)
router.get('/feedback/history', studentController.getFeedbackHistory);

// @route   GET /api/student/feedback/stats
// @desc    Get feedback submission statistics for student
// @access  Private (Student)
router.get('/feedback/stats', studentController.getFeedbackStats);

// @route   GET /api/student/dashboard
// @desc    Get student dashboard data
// @access  Private (Student only)
router.get('/dashboard', async (req, res) => {
  try {
    // Get active cycles count
    const activeCyclesResponse = await studentController.getActiveCycles(req, { json: () => {} });
    
    // Get feedback stats
    const statsResponse = await studentController.getFeedbackStats(req, { json: () => {} });
    
    res.json({
      success: true,
      message: 'Student dashboard data',
      data: {
        active_cycles: 0, // Will be populated by actual implementation
        pending_feedback: 0,
        completed_feedback: 0,
        total_submissions: 0
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;