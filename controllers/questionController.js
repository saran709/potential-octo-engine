const db = require('../config/database');
const { validationResult } = require('express-validator');

/**
 * Question Controller
 * Handles CRUD operations for feedback questions
 */

// @desc    Get all questions
// @route   GET /api/admin/questions
// @access  Private (Admin)
const getQuestions = async (req, res) => {
  try {
    const { page = 1, limit = 10, search = '', category = '', type = '' } = req.query;
    const offset = (page - 1) * limit;

    // Build where clause
    let whereClause = 'WHERE q.institution_id = ?';
    const queryParams = [req.user.institution_id];

    if (search) {
      whereClause += ' AND (q.question_text LIKE ? OR q.category LIKE ?)';
      queryParams.push(`%${search}%`, `%${search}%`);
    }

    if (category) {
      whereClause += ' AND q.category = ?';
      queryParams.push(category);
    }

    if (type) {
      whereClause += ' AND q.question_type = ?';
      queryParams.push(type);
    }

    // Get total count
    const [countResult] = await db.execute(
      `SELECT COUNT(*) as total FROM questions q ${whereClause}`,
      queryParams
    );

    // Get questions with pagination
    const [questions] = await db.execute(
      `SELECT 
        q.id,
        q.question_text,
        q.question_type,
        q.category,
        q.is_required,
        q.is_active,
        q.options,
        q.order_index,
        q.created_at,
        q.updated_at,
        u.full_name as created_by_name
       FROM questions q
       LEFT JOIN users u ON q.created_by = u.id
       ${whereClause}
       ORDER BY q.category, q.order_index, q.created_at DESC
       LIMIT ? OFFSET ?`,
      [...queryParams, parseInt(limit), parseInt(offset)]
    );

    // Parse options for questions that have them
    const parsedQuestions = questions.map(question => ({
      ...question,
      options: question.options ? JSON.parse(question.options) : null
    }));

    // Get categories for filter
    const [categories] = await db.execute(
      'SELECT DISTINCT category FROM questions WHERE institution_id = ? AND category IS NOT NULL ORDER BY category',
      [req.user.institution_id]
    );

    res.json({
      success: true,
      data: {
        questions: parsedQuestions,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult[0].total,
          pages: Math.ceil(countResult[0].total / limit)
        },
        categories: categories.map(c => c.category)
      }
    });

  } catch (error) {
    console.error('Error fetching questions:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching questions'
    });
  }
};

// @desc    Get question by ID
// @route   GET /api/admin/questions/:id
// @access  Private (Admin)
const getQuestionById = async (req, res) => {
  try {
    const { id } = req.params;

    const [questions] = await db.execute(
      `SELECT 
        q.*,
        u.full_name as created_by_name
       FROM questions q
       LEFT JOIN users u ON q.created_by = u.id
       WHERE q.id = ? AND q.institution_id = ?`,
      [id, req.user.institution_id]
    );

    if (questions.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Question not found'
      });
    }

    const question = questions[0];
    question.options = question.options ? JSON.parse(question.options) : null;

    res.json({
      success: true,
      data: question
    });

  } catch (error) {
    console.error('Error fetching question:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching question'
    });
  }
};

// @desc    Create new question
// @route   POST /api/admin/questions
// @access  Private (Admin)
const createQuestion = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const {
      question_text,
      question_type,
      category,
      is_required = false,
      is_active = true,
      options,
      order_index = 0
    } = req.body;

    // Validate question type
    const validTypes = ['likert_5', 'likert_7', 'multiple_choice', 'text', 'rating_10'];
    if (!validTypes.includes(question_type)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid question type'
      });
    }

    // Validate options for multiple choice questions
    if (question_type === 'multiple_choice' && (!options || !Array.isArray(options) || options.length < 2)) {
      return res.status(400).json({
        success: false,
        message: 'Multiple choice questions must have at least 2 options'
      });
    }

    // Insert question
    const [result] = await db.execute(
      `INSERT INTO questions (
        institution_id, question_text, question_type, category,
        is_required, is_active, options, order_index, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.institution_id,
        question_text,
        question_type,
        category,
        is_required,
        is_active,
        options ? JSON.stringify(options) : null,
        order_index,
        req.user.id
      ]
    );

    // Log the creation
    await db.execute(
      `INSERT INTO audit_logs (user_id, action, table_name, record_id, old_values, new_values)
       VALUES (?, 'CREATE', 'questions', ?, NULL, ?)`,
      [
        req.user.id,
        result.insertId,
        JSON.stringify({
          question_text,
          question_type,
          category,
          is_required,
          is_active
        })
      ]
    );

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
};

// @desc    Update question
// @route   PUT /api/admin/questions/:id
// @access  Private (Admin)
const updateQuestion = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const {
      question_text,
      question_type,
      category,
      is_required,
      is_active,
      options,
      order_index
    } = req.body;

    // Check if question exists
    const [existingQuestions] = await db.execute(
      'SELECT * FROM questions WHERE id = ? AND institution_id = ?',
      [id, req.user.institution_id]
    );

    if (existingQuestions.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Question not found'
      });
    }

    const oldQuestion = existingQuestions[0];

    // Check if question is being used in active cycles
    const [activeCycles] = await db.execute(
      `SELECT COUNT(*) as count 
       FROM cycle_questions cq
       JOIN feedback_cycles fc ON cq.cycle_id = fc.id
       WHERE cq.question_id = ? AND fc.status = 'active'`,
      [id]
    );

    if (activeCycles[0].count > 0 && question_type !== oldQuestion.question_type) {
      return res.status(400).json({
        success: false,
        message: 'Cannot change question type while question is used in active cycles'
      });
    }

    // Validate question type
    const validTypes = ['likert_5', 'likert_7', 'multiple_choice', 'text', 'rating_10'];
    if (!validTypes.includes(question_type)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid question type'
      });
    }

    // Validate options for multiple choice questions
    if (question_type === 'multiple_choice' && (!options || !Array.isArray(options) || options.length < 2)) {
      return res.status(400).json({
        success: false,
        message: 'Multiple choice questions must have at least 2 options'
      });
    }

    // Update question
    await db.execute(
      `UPDATE questions SET
        question_text = ?, question_type = ?, category = ?,
        is_required = ?, is_active = ?, options = ?, order_index = ?,
        updated_at = NOW()
       WHERE id = ? AND institution_id = ?`,
      [
        question_text,
        question_type,
        category,
        is_required,
        is_active,
        options ? JSON.stringify(options) : null,
        order_index,
        id,
        req.user.institution_id
      ]
    );

    // Log the update
    await db.execute(
      `INSERT INTO audit_logs (user_id, action, table_name, record_id, old_values, new_values)
       VALUES (?, 'UPDATE', 'questions', ?, ?, ?)`,
      [
        req.user.id,
        id,
        JSON.stringify({
          question_text: oldQuestion.question_text,
          question_type: oldQuestion.question_type,
          category: oldQuestion.category,
          is_required: oldQuestion.is_required,
          is_active: oldQuestion.is_active
        }),
        JSON.stringify({
          question_text,
          question_type,
          category,
          is_required,
          is_active
        })
      ]
    );

    res.json({
      success: true,
      message: 'Question updated successfully'
    });

  } catch (error) {
    console.error('Error updating question:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating question'
    });
  }
};

// @desc    Delete question
// @route   DELETE /api/admin/questions/:id
// @access  Private (Admin)
const deleteQuestion = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if question exists
    const [questions] = await db.execute(
      'SELECT * FROM questions WHERE id = ? AND institution_id = ?',
      [id, req.user.institution_id]
    );

    if (questions.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Question not found'
      });
    }

    // Check if question is being used
    const [usageCount] = await db.execute(
      `SELECT COUNT(*) as count FROM cycle_questions WHERE question_id = ?`,
      [id]
    );

    if (usageCount[0].count > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete question as it is being used in feedback cycles'
      });
    }

    // Delete question
    await db.execute(
      'DELETE FROM questions WHERE id = ? AND institution_id = ?',
      [id, req.user.institution_id]
    );

    // Log the deletion
    await db.execute(
      `INSERT INTO audit_logs (user_id, action, table_name, record_id, old_values, new_values)
       VALUES (?, 'DELETE', 'questions', ?, ?, NULL)`,
      [
        req.user.id,
        id,
        JSON.stringify(questions[0])
      ]
    );

    res.json({
      success: true,
      message: 'Question deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting question:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting question'
    });
  }
};

// @desc    Bulk update question order
// @route   PATCH /api/admin/questions/reorder
// @access  Private (Admin)
const reorderQuestions = async (req, res) => {
  try {
    const { questions } = req.body;

    if (!Array.isArray(questions)) {
      return res.status(400).json({
        success: false,
        message: 'Questions must be an array'
      });
    }

    // Start transaction
    await db.execute('START TRANSACTION');

    try {
      for (const question of questions) {
        await db.execute(
          'UPDATE questions SET order_index = ? WHERE id = ? AND institution_id = ?',
          [question.order_index, question.id, req.user.institution_id]
        );
      }

      await db.execute('COMMIT');

      res.json({
        success: true,
        message: 'Questions reordered successfully'
      });

    } catch (error) {
      await db.execute('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Error reordering questions:', error);
    res.status(500).json({
      success: false,
      message: 'Error reordering questions'
    });
  }
};

// @desc    Get question statistics
// @route   GET /api/admin/questions/stats
// @access  Private (Admin)
const getQuestionStats = async (req, res) => {
  try {
    const [stats] = await db.execute(
      `SELECT 
        COUNT(*) as total_questions,
        COUNT(CASE WHEN is_active = true THEN 1 END) as active_questions,
        COUNT(CASE WHEN question_type = 'likert_5' THEN 1 END) as likert_5_questions,
        COUNT(CASE WHEN question_type = 'likert_7' THEN 1 END) as likert_7_questions,
        COUNT(CASE WHEN question_type = 'multiple_choice' THEN 1 END) as multiple_choice_questions,
        COUNT(CASE WHEN question_type = 'text' THEN 1 END) as text_questions,
        COUNT(CASE WHEN question_type = 'rating_10' THEN 1 END) as rating_questions
       FROM questions
       WHERE institution_id = ?`,
      [req.user.institution_id]
    );

    const [categoryStats] = await db.execute(
      `SELECT 
        category,
        COUNT(*) as count
       FROM questions
       WHERE institution_id = ? AND category IS NOT NULL
       GROUP BY category
       ORDER BY count DESC`,
      [req.user.institution_id]
    );

    res.json({
      success: true,
      data: {
        overview: stats[0],
        by_category: categoryStats
      }
    });

  } catch (error) {
    console.error('Error fetching question statistics:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching question statistics'
    });
  }
};

module.exports = {
  getQuestions,
  getQuestionById,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  reorderQuestions,
  getQuestionStats
};