const db = require('../config/database');
const { validationResult } = require('express-validator');

/**
 * Cycle Question Controller
 * Handles assignment of questions to feedback cycles
 */

// @desc    Get questions assigned to a cycle
// @route   GET /api/admin/cycles/:id/questions
// @access  Private (Admin)
const getCycleQuestions = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if cycle exists and belongs to user's institution
    const [cycles] = await db.execute(
      'SELECT * FROM feedback_cycles WHERE id = ? AND institution_id = ?',
      [id, req.user.institution_id]
    );

    if (cycles.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Feedback cycle not found'
      });
    }

    // Get assigned questions
    const [assignedQuestions] = await db.execute(
      `SELECT 
        cq.id as assignment_id,
        cq.question_id,
        cq.order_index,
        cq.is_required as cycle_required,
        q.question_text,
        q.question_type,
        q.category,
        q.is_required as question_required,
        q.is_active,
        q.options
       FROM cycle_questions cq
       JOIN questions q ON cq.question_id = q.id
       WHERE cq.cycle_id = ?
       ORDER BY cq.order_index, q.category, q.id`,
      [id]
    );

    // Parse options for questions that have them
    const questions = assignedQuestions.map(question => ({
      ...question,
      options: question.options ? JSON.parse(question.options) : null
    }));

    // Get available questions not yet assigned
    const [availableQuestions] = await db.execute(
      `SELECT 
        q.id,
        q.question_text,
        q.question_type,
        q.category,
        q.is_required,
        q.is_active,
        q.options
       FROM questions q
       WHERE q.institution_id = ? 
         AND q.is_active = true
         AND q.id NOT IN (
           SELECT cq.question_id 
           FROM cycle_questions cq 
           WHERE cq.cycle_id = ?
         )
       ORDER BY q.category, q.order_index, q.created_at`,
      [req.user.institution_id, id]
    );

    // Parse options for available questions
    const available = availableQuestions.map(question => ({
      ...question,
      options: question.options ? JSON.parse(question.options) : null
    }));

    res.json({
      success: true,
      data: {
        cycle: cycles[0],
        assigned_questions: questions,
        available_questions: available
      }
    });

  } catch (error) {
    console.error('Error fetching cycle questions:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching cycle questions'
    });
  }
};

// @desc    Assign questions to a cycle
// @route   POST /api/admin/cycles/:id/questions
// @access  Private (Admin)
const assignQuestionsToCycle = async (req, res) => {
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
    const { question_ids } = req.body;

    // Check if cycle exists and belongs to user's institution
    const [cycles] = await db.execute(
      'SELECT * FROM feedback_cycles WHERE id = ? AND institution_id = ?',
      [id, req.user.institution_id]
    );

    if (cycles.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Feedback cycle not found'
      });
    }

    // Check if cycle is in draft status
    if (cycles[0].status !== 'draft') {
      return res.status(400).json({
        success: false,
        message: 'Questions can only be assigned to cycles in draft status'
      });
    }

    // Validate that all question IDs exist and belong to the institution
    if (question_ids && question_ids.length > 0) {
      const [questions] = await db.execute(
        `SELECT COUNT(*) as count FROM questions 
         WHERE id IN (${question_ids.map(() => '?').join(',')}) 
         AND institution_id = ? AND is_active = true`,
        [...question_ids, req.user.institution_id]
      );

      if (questions[0].count !== question_ids.length) {
        return res.status(400).json({
          success: false,
          message: 'One or more questions are invalid'
        });
      }
    }

    // Start transaction
    await db.execute('START TRANSACTION');

    try {
      // Remove existing assignments
      await db.execute(
        'DELETE FROM cycle_questions WHERE cycle_id = ?',
        [id]
      );

      // Add new assignments
      if (question_ids && question_ids.length > 0) {
        const values = question_ids.map((questionId, index) => [
          id,
          questionId,
          index + 1, // order_index
          false, // is_required (can be updated later)
          req.user.id // created_by
        ]);

        const placeholders = values.map(() => '(?, ?, ?, ?, ?)').join(',');
        const flatValues = values.flat();

        await db.execute(
          `INSERT INTO cycle_questions (cycle_id, question_id, order_index, is_required, created_by) 
           VALUES ${placeholders}`,
          flatValues
        );
      }

      await db.execute('COMMIT');

      // Log the action
      await db.execute(
        `INSERT INTO audit_logs (user_id, action, table_name, record_id, old_values, new_values)
         VALUES (?, 'UPDATE', 'cycle_questions', ?, NULL, ?)`,
        [
          req.user.id,
          id,
          JSON.stringify({ assigned_questions: question_ids })
        ]
      );

      res.json({
        success: true,
        message: 'Questions assigned successfully'
      });

    } catch (error) {
      await db.execute('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Error assigning questions to cycle:', error);
    res.status(500).json({
      success: false,
      message: 'Error assigning questions to cycle'
    });
  }
};

// @desc    Update question assignment in cycle
// @route   PUT /api/admin/cycles/:id/questions/:questionId
// @access  Private (Admin)
const updateCycleQuestion = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { id, questionId } = req.params;
    const { order_index, is_required } = req.body;

    // Check if cycle exists and belongs to user's institution
    const [cycles] = await db.execute(
      'SELECT * FROM feedback_cycles WHERE id = ? AND institution_id = ?',
      [id, req.user.institution_id]
    );

    if (cycles.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Feedback cycle not found'
      });
    }

    // Check if assignment exists
    const [assignments] = await db.execute(
      'SELECT * FROM cycle_questions WHERE cycle_id = ? AND question_id = ?',
      [id, questionId]
    );

    if (assignments.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Question assignment not found'
      });
    }

    // Check if cycle allows modifications
    if (cycles[0].status === 'active') {
      // Only allow changing order and required status for active cycles
      await db.execute(
        `UPDATE cycle_questions SET 
          order_index = COALESCE(?, order_index),
          is_required = COALESCE(?, is_required),
          updated_at = NOW()
         WHERE cycle_id = ? AND question_id = ?`,
        [order_index, is_required, id, questionId]
      );
    } else if (cycles[0].status === 'draft') {
      // Allow all changes for draft cycles
      await db.execute(
        `UPDATE cycle_questions SET 
          order_index = COALESCE(?, order_index),
          is_required = COALESCE(?, is_required),
          updated_at = NOW()
         WHERE cycle_id = ? AND question_id = ?`,
        [order_index, is_required, id, questionId]
      );
    } else {
      return res.status(400).json({
        success: false,
        message: 'Cannot modify questions in closed or archived cycles'
      });
    }

    // Log the action
    await db.execute(
      `INSERT INTO audit_logs (user_id, action, table_name, record_id, old_values, new_values)
       VALUES (?, 'UPDATE', 'cycle_questions', ?, ?, ?)`,
      [
        req.user.id,
        assignments[0].id,
        JSON.stringify({
          order_index: assignments[0].order_index,
          is_required: assignments[0].is_required
        }),
        JSON.stringify({ order_index, is_required })
      ]
    );

    res.json({
      success: true,
      message: 'Question assignment updated successfully'
    });

  } catch (error) {
    console.error('Error updating cycle question:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating question assignment'
    });
  }
};

// @desc    Remove question from cycle
// @route   DELETE /api/admin/cycles/:id/questions/:questionId
// @access  Private (Admin)
const removeQuestionFromCycle = async (req, res) => {
  try {
    const { id, questionId } = req.params;

    // Check if cycle exists and belongs to user's institution
    const [cycles] = await db.execute(
      'SELECT * FROM feedback_cycles WHERE id = ? AND institution_id = ?',
      [id, req.user.institution_id]
    );

    if (cycles.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Feedback cycle not found'
      });
    }

    // Check if cycle is in draft status
    if (cycles[0].status !== 'draft') {
      return res.status(400).json({
        success: false,
        message: 'Questions can only be removed from cycles in draft status'
      });
    }

    // Check if assignment exists
    const [assignments] = await db.execute(
      'SELECT * FROM cycle_questions WHERE cycle_id = ? AND question_id = ?',
      [id, questionId]
    );

    if (assignments.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Question assignment not found'
      });
    }

    // Remove assignment
    await db.execute(
      'DELETE FROM cycle_questions WHERE cycle_id = ? AND question_id = ?',
      [id, questionId]
    );

    // Log the action
    await db.execute(
      `INSERT INTO audit_logs (user_id, action, table_name, record_id, old_values, new_values)
       VALUES (?, 'DELETE', 'cycle_questions', ?, ?, NULL)`,
      [
        req.user.id,
        assignments[0].id,
        JSON.stringify(assignments[0])
      ]
    );

    res.json({
      success: true,
      message: 'Question removed from cycle successfully'
    });

  } catch (error) {
    console.error('Error removing question from cycle:', error);
    res.status(500).json({
      success: false,
      message: 'Error removing question from cycle'
    });
  }
};

// @desc    Reorder questions in cycle
// @route   PATCH /api/admin/cycles/:id/questions/reorder
// @access  Private (Admin)
const reorderCycleQuestions = async (req, res) => {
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
    const { questions } = req.body;

    // Check if cycle exists and belongs to user's institution
    const [cycles] = await db.execute(
      'SELECT * FROM feedback_cycles WHERE id = ? AND institution_id = ?',
      [id, req.user.institution_id]
    );

    if (cycles.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Feedback cycle not found'
      });
    }

    // Start transaction
    await db.execute('START TRANSACTION');

    try {
      for (const question of questions) {
        await db.execute(
          'UPDATE cycle_questions SET order_index = ? WHERE cycle_id = ? AND question_id = ?',
          [question.order_index, id, question.question_id]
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
    console.error('Error reordering cycle questions:', error);
    res.status(500).json({
      success: false,
      message: 'Error reordering questions'
    });
  }
};

// @desc    Copy questions from another cycle
// @route   POST /api/admin/cycles/:id/questions/copy
// @access  Private (Admin)
const copyQuestionsFromCycle = async (req, res) => {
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
    const { source_cycle_id } = req.body;

    // Check if both cycles exist and belong to user's institution
    const [cycles] = await db.execute(
      'SELECT * FROM feedback_cycles WHERE id IN (?, ?) AND institution_id = ?',
      [id, source_cycle_id, req.user.institution_id]
    );

    if (cycles.length !== 2) {
      return res.status(404).json({
        success: false,
        message: 'One or both feedback cycles not found'
      });
    }

    const targetCycle = cycles.find(c => c.id == id);
    if (targetCycle.status !== 'draft') {
      return res.status(400).json({
        success: false,
        message: 'Questions can only be copied to cycles in draft status'
      });
    }

    // Get questions from source cycle
    const [sourceQuestions] = await db.execute(
      `SELECT question_id, order_index, is_required 
       FROM cycle_questions 
       WHERE cycle_id = ?
       ORDER BY order_index`,
      [source_cycle_id]
    );

    if (sourceQuestions.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Source cycle has no questions to copy'
      });
    }

    // Start transaction
    await db.execute('START TRANSACTION');

    try {
      // Remove existing assignments from target cycle
      await db.execute(
        'DELETE FROM cycle_questions WHERE cycle_id = ?',
        [id]
      );

      // Copy questions to target cycle
      const values = sourceQuestions.map(q => [
        id,
        q.question_id,
        q.order_index,
        q.is_required,
        req.user.id
      ]);

      const placeholders = values.map(() => '(?, ?, ?, ?, ?)').join(',');
      const flatValues = values.flat();

      await db.execute(
        `INSERT INTO cycle_questions (cycle_id, question_id, order_index, is_required, created_by) 
         VALUES ${placeholders}`,
        flatValues
      );

      await db.execute('COMMIT');

      // Log the action
      await db.execute(
        `INSERT INTO audit_logs (user_id, action, table_name, record_id, old_values, new_values)
         VALUES (?, 'COPY', 'cycle_questions', ?, NULL, ?)`,
        [
          req.user.id,
          id,
          JSON.stringify({
            source_cycle_id,
            copied_questions: sourceQuestions.length
          })
        ]
      );

      res.json({
        success: true,
        message: `Successfully copied ${sourceQuestions.length} questions from source cycle`
      });

    } catch (error) {
      await db.execute('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Error copying questions:', error);
    res.status(500).json({
      success: false,
      message: 'Error copying questions from cycle'
    });
  }
};

module.exports = {
  getCycleQuestions,
  assignQuestionsToCycle,
  updateCycleQuestion,
  removeQuestionFromCycle,
  reorderCycleQuestions,
  copyQuestionsFromCycle
};