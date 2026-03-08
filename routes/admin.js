const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { verifyToken, authorize, checkInstitutionAccess, logActivity } = require('../middleware/auth');
const { executeQuery } = require('../config/database');
const {
  getFeedbackCycles,
  getFeedbackCycleById,
  createFeedbackCycle,
  updateFeedbackCycle,
  changeCycleStatus,
  deleteFeedbackCycle,
  getCycleStatistics
} = require('../controllers/feedbackCycleController');

// Feedback cycle validation rules
const createCycleValidation = [
  body('title')
    .trim()
    .isLength({ min: 3, max: 255 })
    .withMessage('Title must be between 3 and 255 characters'),
  body('academic_year')
    .matches(/^\d{4}-\d{2}$/)
    .withMessage('Academic year must be in format YYYY-YY (e.g., 2024-25)'),
  body('semester')
    .isInt({ min: 1, max: 8 })
    .withMessage('Semester must be between 1 and 8'),
  body('start_date')
    .isISO8601()
    .withMessage('Start date must be a valid date'),
  body('end_date')
    .isISO8601()
    .withMessage('End date must be a valid date')
];

// @route   GET /api/admin/dashboard
// @desc    Get admin dashboard data
// @access  Private (Admin only)
router.get('/dashboard', verifyToken, authorize('admin', 'super_admin'), async (req, res) => {
  try {
    const institutionId = req.user.role === 'super_admin' 
      ? req.query.institution_id || req.user.institution_id
      : req.user.institution_id;

    // Get dashboard statistics
    const [
      userStats,
      cycleStats,
      recentActivity,
      departmentStats
    ] = await Promise.all([
      // User statistics
      executeQuery(`
        SELECT 
          COUNT(*) as total_users,
          SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END) as total_students,
          SUM(CASE WHEN role = 'faculty' THEN 1 ELSE 0 END) as total_faculty,
          SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_users
        FROM users 
        WHERE institution_id = ?
      `, [institutionId]),
      
      // Feedback cycle statistics
      executeQuery(`
        SELECT 
          COUNT(*) as total_cycles,
          SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_cycles,
          SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as draft_cycles,
          SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) as closed_cycles
        FROM feedback_cycles 
        WHERE institution_id = ?
      `, [institutionId]),
      
      // Recent activity (last 10 activities)
      executeQuery(`
        SELECT al.*, u.first_name, u.last_name, u.role
        FROM audit_logs al
        LEFT JOIN users u ON al.user_id = u.id
        WHERE u.institution_id = ?
        ORDER BY al.created_at DESC
        LIMIT 10
      `, [institutionId]),
      
      // Department statistics
      executeQuery(`
        SELECT 
          d.name as department_name,
          COUNT(u.id) as total_users,
          SUM(CASE WHEN u.role = 'student' THEN 1 ELSE 0 END) as students,
          SUM(CASE WHEN u.role = 'faculty' THEN 1 ELSE 0 END) as faculty
        FROM departments d
        LEFT JOIN users u ON d.id = u.department_id AND u.status = 'active'
        WHERE d.institution_id = ?
        GROUP BY d.id, d.name
        ORDER BY total_users DESC
      `, [institutionId])
    ]);

    res.json({
      success: true,
      data: {
        user_stats: userStats[0],
        cycle_stats: cycleStats[0],
        recent_activity: recentActivity,
        department_stats: departmentStats,
        institution_id: institutionId
      }
    });
  } catch (error) {
    console.error('Error fetching admin dashboard:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching dashboard data'
    });
  }
});

// Feedback Cycle Management Routes

// @route   GET /api/admin/cycles
// @desc    Get all feedback cycles
// @access  Private (Admin only)
router.get('/cycles', verifyToken, authorize('admin', 'super_admin'), getFeedbackCycles);

// @route   GET /api/admin/cycles/:id
// @desc    Get feedback cycle by ID
// @access  Private (Admin only)
router.get('/cycles/:id', verifyToken, authorize('admin', 'super_admin'), getFeedbackCycleById);

// @route   POST /api/admin/cycles
// @desc    Create new feedback cycle
// @access  Private (Admin only)
router.post('/cycles', 
  verifyToken, 
  authorize('admin', 'super_admin'),
  createCycleValidation,
  logActivity('create_feedback_cycle'),
  createFeedbackCycle
);

// @route   PUT /api/admin/cycles/:id
// @desc    Update feedback cycle
// @access  Private (Admin only)
router.put('/cycles/:id', 
  verifyToken, 
  authorize('admin', 'super_admin'),
  logActivity('update_feedback_cycle'),
  updateFeedbackCycle
);

// @route   PATCH /api/admin/cycles/:id/status
// @desc    Change feedback cycle status
// @access  Private (Admin only)
router.patch('/cycles/:id/status', 
  verifyToken, 
  authorize('admin', 'super_admin'),
  [body('status').isIn(['draft', 'active', 'closed', 'archived']).withMessage('Invalid status')],
  logActivity('change_cycle_status'),
  changeCycleStatus
);

// @route   DELETE /api/admin/cycles/:id
// @desc    Delete feedback cycle
// @access  Private (Admin only)
router.delete('/cycles/:id', 
  verifyToken, 
  authorize('admin', 'super_admin'),
  logActivity('delete_feedback_cycle'),
  deleteFeedbackCycle
);

// @route   GET /api/admin/cycles/:id/statistics
// @desc    Get feedback cycle statistics
// @access  Private (Admin only)
router.get('/cycles/:id/statistics', 
  verifyToken, 
  authorize('admin', 'super_admin'),
  getCycleStatistics
);

// Question Management Routes

// @route   GET /api/admin/questions
// @desc    Get all questions for institution
// @access  Private (Admin only)
router.get('/questions', verifyToken, authorize('admin', 'super_admin'), async (req, res) => {
  try {
    const { category, question_type, status } = req.query;
    
    let query = 'SELECT * FROM questions WHERE institution_id = ?';
    const params = [req.user.institution_id];
    
    if (category) {
      query += ' AND category = ?';
      params.push(category);
    }
    
    if (question_type) {
      query += ' AND question_type = ?';
      params.push(question_type);
    }
    
    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }
    
    query += ' ORDER BY category, order_index';
    
    const questions = await executeQuery(query, params);
    
    res.json({
      success: true,
      data: questions
    });
  } catch (error) {
    console.error('Error fetching questions:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching questions'
    });
  }
});

// @route   POST /api/admin/questions
// @desc    Create new question
// @access  Private (Admin only)
router.post('/questions', 
  verifyToken, 
  authorize('admin', 'super_admin'),
  [
    body('category').trim().isLength({ min: 1 }).withMessage('Category is required'),
    body('question_text').trim().isLength({ min: 10 }).withMessage('Question text must be at least 10 characters'),
    body('question_type').isIn(['likert', 'rating', 'text', 'boolean', 'multiple_choice']).withMessage('Invalid question type')
  ],
  logActivity('create_question'),
  async (req, res) => {
    try {
      const { category, question_text, question_type, response_options, is_required, applicable_to } = req.body;
      
      const result = await executeQuery(`
        INSERT INTO questions 
        (institution_id, category, question_text, question_type, response_options, is_required, applicable_to)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [
        req.user.institution_id, category, question_text, question_type,
        response_options ? JSON.stringify(response_options) : null,
        is_required !== false, applicable_to || 'all'
      ]);
      
      res.status(201).json({
        success: true,
        message: 'Question created successfully',
        data: { id: result.insertId }
      });
    } catch (error) {
      console.error('Error creating question:', error);
      res.status(500).json({
        success: false,
        message: 'Error creating question'
      });
    }
  }
);

// User Management Routes

// @route   GET /api/admin/users
// @desc    Get all users with pagination and filters
// @access  Private (Admin only)
router.get('/users', verifyToken, authorize('admin', 'super_admin'), async (req, res) => {
  try {
    const { role, department_id, status, page = 1, limit = 20, search } = req.query;
    const offset = (page - 1) * limit;
    
    let query = `
      SELECT u.*, d.name as department_name, i.name as institution_name
      FROM users u
      LEFT JOIN departments d ON u.department_id = d.id
      LEFT JOIN institutions i ON u.institution_id = i.id
      WHERE u.institution_id = ?
    `;
    const params = [req.user.institution_id];
    
    if (role) {
      query += ' AND u.role = ?';
      params.push(role);
    }
    
    if (department_id) {
      query += ' AND u.department_id = ?';
      params.push(department_id);
    }
    
    if (status) {
      query += ' AND u.status = ?';
      params.push(status);
    }
    
    if (search) {
      query += ' AND (u.first_name LIKE ? OR u.last_name LIKE ? OR u.email LIKE ? OR u.user_id LIKE ?)';
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }
    
    query += ' ORDER BY u.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const users = await executeQuery(query, params);
    
    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM users u WHERE u.institution_id = ?';
    const countParams = [req.user.institution_id];
    
    if (role) {
      countQuery += ' AND u.role = ?';
      countParams.push(role);
    }
    
    if (department_id) {
      countQuery += ' AND u.department_id = ?';
      countParams.push(department_id);
    }
    
    if (status) {
      countQuery += ' AND u.status = ?';
      countParams.push(status);
    }
    
    if (search) {
      countQuery += ' AND (u.first_name LIKE ? OR u.last_name LIKE ? OR u.email LIKE ? OR u.user_id LIKE ?)';
      const searchTerm = `%${search}%`;
      countParams.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }
    
    const totalResult = await executeQuery(countQuery, countParams);
    const total = totalResult[0].total;
    
    res.json({
      success: true,
      data: {
        users: users.map(user => {
          const { password_hash, ...userWithoutPassword } = user;
          return userWithoutPassword;
        }),
        pagination: {
          current_page: parseInt(page),
          total_pages: Math.ceil(total / limit),
          total_records: total,
          records_per_page: parseInt(limit)
        }
      }
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching users'
    });
  }
});

// @route   GET /api/admin/departments
// @desc    Get all departments for institution
// @access  Private (Admin only)
router.get('/departments', verifyToken, authorize('admin', 'super_admin'), async (req, res) => {
  try {
    const departments = await executeQuery(
      'SELECT * FROM departments WHERE institution_id = ? ORDER BY name',
      [req.user.institution_id]
    );
    
    res.json({
      success: true,
      data: departments
    });
  } catch (error) {
    console.error('Error fetching departments:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching departments'
    });
  }
});

// @route   GET /api/admin/courses
// @desc    Get all courses for institution with filters
// @access  Private (Admin only)
router.get('/courses', verifyToken, authorize('admin', 'super_admin'), async (req, res) => {
  try {
    const { department_id, academic_year, semester } = req.query;
    
    let query = `
      SELECT c.*, d.name as department_name
      FROM courses c
      LEFT JOIN departments d ON c.department_id = d.id
      WHERE c.institution_id = ?
    `;
    const params = [req.user.institution_id];
    
    if (department_id) {
      query += ' AND c.department_id = ?';
      params.push(department_id);
    }
    
    if (academic_year) {
      query += ' AND c.academic_year = ?';
      params.push(academic_year);
    }
    
    if (semester) {
      query += ' AND c.semester = ?';
      params.push(semester);
    }
    
    query += ' ORDER BY d.name, c.course_name';
    
    const courses = await executeQuery(query, params);
    
    res.json({
      success: true,
      data: courses
    });
  } catch (error) {
    console.error('Error fetching courses:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching courses'
    });
  }
});

// Question Bank Management Routes

const questionController = require('../controllers/questionController');
const cycleQuestionController = require('../controllers/cycleQuestionController');

// @route   GET /api/admin/questions
// @desc    Get all questions
// @access  Private (Admin)
router.get('/questions', verifyToken, authorize('admin', 'super_admin'), questionController.getQuestions);

// @route   GET /api/admin/questions/:id
// @desc    Get question by ID
// @access  Private (Admin)
router.get('/questions/:id', verifyToken, authorize('admin', 'super_admin'), questionController.getQuestionById);

// @route   POST /api/admin/questions
// @desc    Create new question
// @access  Private (Admin)
router.post('/questions', [
  verifyToken,
  authorize('admin', 'super_admin'),
  body('question_text').trim().notEmpty().withMessage('Question text is required'),
  body('question_type').isIn(['likert_5', 'likert_7', 'multiple_choice', 'text', 'rating_10']).withMessage('Invalid question type'),
  body('category').trim().notEmpty().withMessage('Category is required'),
  body('is_required').optional().isBoolean().withMessage('is_required must be boolean'),
  body('is_active').optional().isBoolean().withMessage('is_active must be boolean'),
  body('options').optional().isArray().withMessage('Options must be an array'),
  body('order_index').optional().isInt({ min: 0 }).withMessage('Order index must be a non-negative integer')
], questionController.createQuestion);

// @route   PUT /api/admin/questions/:id
// @desc    Update question
// @access  Private (Admin)
router.put('/questions/:id', [
  verifyToken,
  authorize('admin', 'super_admin'),
  body('question_text').trim().notEmpty().withMessage('Question text is required'),
  body('question_type').isIn(['likert_5', 'likert_7', 'multiple_choice', 'text', 'rating_10']).withMessage('Invalid question type'),
  body('category').trim().notEmpty().withMessage('Category is required'),
  body('is_required').optional().isBoolean().withMessage('is_required must be boolean'),
  body('is_active').optional().isBoolean().withMessage('is_active must be boolean'),
  body('options').optional().isArray().withMessage('Options must be an array'),
  body('order_index').optional().isInt({ min: 0 }).withMessage('Order index must be a non-negative integer')
], questionController.updateQuestion);

// @route   DELETE /api/admin/questions/:id
// @desc    Delete question
// @access  Private (Admin)
router.delete('/questions/:id', verifyToken, authorize('admin', 'super_admin'), questionController.deleteQuestion);

// @route   PATCH /api/admin/questions/reorder
// @desc    Bulk update question order
// @access  Private (Admin)
router.patch('/questions/reorder', [
  verifyToken,
  authorize('admin', 'super_admin'),
  body('questions').isArray().withMessage('Questions must be an array'),
  body('questions.*.id').isInt().withMessage('Question ID must be an integer'),
  body('questions.*.order_index').isInt({ min: 0 }).withMessage('Order index must be a non-negative integer')
], questionController.reorderQuestions);

// @route   GET /api/admin/questions/stats
// @desc    Get question statistics
// @access  Private (Admin)
router.get('/questions/stats', verifyToken, authorize('admin', 'super_admin'), questionController.getQuestionStats);

// Cycle-Question Assignment Routes

// @route   GET /api/admin/cycles/:id/questions
// @desc    Get questions assigned to a cycle
// @access  Private (Admin)
router.get('/cycles/:id/questions', verifyToken, authorize('admin', 'super_admin'), cycleQuestionController.getCycleQuestions);

// @route   POST /api/admin/cycles/:id/questions
// @desc    Assign questions to a cycle
// @access  Private (Admin)
router.post('/cycles/:id/questions', [
  verifyToken,
  authorize('admin', 'super_admin'),
  body('question_ids').isArray().withMessage('Question IDs must be an array'),
  body('question_ids.*').isInt().withMessage('Each question ID must be an integer')
], cycleQuestionController.assignQuestionsToCycle);

// @route   PUT /api/admin/cycles/:id/questions/:questionId
// @desc    Update question assignment in cycle
// @access  Private (Admin)
router.put('/cycles/:id/questions/:questionId', [
  verifyToken,
  authorize('admin', 'super_admin'),
  body('order_index').optional().isInt({ min: 0 }).withMessage('Order index must be a non-negative integer'),
  body('is_required').optional().isBoolean().withMessage('is_required must be boolean')
], cycleQuestionController.updateCycleQuestion);

// @route   DELETE /api/admin/cycles/:id/questions/:questionId
// @desc    Remove question from cycle
// @access  Private (Admin)
router.delete('/cycles/:id/questions/:questionId', verifyToken, authorize('admin', 'super_admin'), cycleQuestionController.removeQuestionFromCycle);

// @route   PATCH /api/admin/cycles/:id/questions/reorder
// @desc    Reorder questions in cycle
// @access  Private (Admin)
router.patch('/cycles/:id/questions/reorder', [
  verifyToken,
  authorize('admin', 'super_admin'),
  body('questions').isArray().withMessage('Questions must be an array'),
  body('questions.*.question_id').isInt().withMessage('Question ID must be an integer'),
  body('questions.*.order_index').isInt({ min: 0 }).withMessage('Order index must be a non-negative integer')
], cycleQuestionController.reorderCycleQuestions);

// @route   POST /api/admin/cycles/:id/questions/copy
// @desc    Copy questions from another cycle
// @access  Private (Admin)
router.post('/cycles/:id/questions/copy', [
  verifyToken,
  authorize('admin', 'super_admin'),
  body('source_cycle_id').isInt().withMessage('Source cycle ID must be an integer')
], cycleQuestionController.copyQuestionsFromCycle);

module.exports = router;