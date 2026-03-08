const { executeQuery, executeTransaction } = require('../config/database');
const { body, validationResult } = require('express-validator');

// Get all feedback cycles for an institution
const getFeedbackCycles = async (req, res) => {
  try {
    const { institution_id, status, academic_year } = req.query;
    
    // Build query based on user role and filters
    let query = `
      SELECT fc.*, 
             i.name as institution_name,
             u.first_name as created_by_name,
             u.last_name as created_by_lastname,
             COUNT(DISTINCT fs.id) as total_submissions,
             COUNT(DISTINCT se.student_id) as total_students
      FROM feedback_cycles fc
      LEFT JOIN institutions i ON fc.institution_id = i.id
      LEFT JOIN users u ON fc.created_by = u.id
      LEFT JOIN student_enrollments se ON se.academic_year = fc.academic_year AND se.semester = fc.semester
      LEFT JOIN feedback_submissions fs ON fs.cycle_id = fc.id
      WHERE 1=1
    `;
    
    const params = [];
    
    // Institution access control
    if (req.user.role === 'super_admin') {
      if (institution_id) {
        query += ' AND fc.institution_id = ?';
        params.push(institution_id);
      }
    } else {
      query += ' AND fc.institution_id = ?';
      params.push(req.user.institution_id);
    }
    
    // Status filter
    if (status) {
      query += ' AND fc.status = ?';
      params.push(status);
    }
    
    // Academic year filter
    if (academic_year) {
      query += ' AND fc.academic_year = ?';
      params.push(academic_year);
    }
    
    query += ' GROUP BY fc.id ORDER BY fc.created_at DESC';
    
    const cycles = await executeQuery(query, params);
    
    res.json({
      success: true,
      data: cycles,
      total: cycles.length
    });
  } catch (error) {
    console.error('Error fetching feedback cycles:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching feedback cycles'
    });
  }
};

// Get single feedback cycle by ID
const getFeedbackCycleById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = `
      SELECT fc.*, 
             i.name as institution_name,
             u.first_name as created_by_name,
             u.last_name as created_by_lastname
      FROM feedback_cycles fc
      LEFT JOIN institutions i ON fc.institution_id = i.id
      LEFT JOIN users u ON fc.created_by = u.id
      WHERE fc.id = ? AND fc.institution_id = ?
    `;
    
    const cycles = await executeQuery(query, [id, req.user.institution_id]);
    
    if (!cycles.length) {
      return res.status(404).json({
        success: false,
        message: 'Feedback cycle not found'
      });
    }
    
    // Get assigned questions
    const questions = await executeQuery(`
      SELECT cq.*, q.question_text, q.question_type, q.category, q.response_options
      FROM cycle_questions cq
      LEFT JOIN questions q ON cq.question_id = q.id
      WHERE cq.cycle_id = ?
      ORDER BY cq.order_index
    `, [id]);
    
    const cycle = cycles[0];
    cycle.questions = questions;
    
    res.json({
      success: true,
      data: cycle
    });
  } catch (error) {
    console.error('Error fetching feedback cycle:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching feedback cycle'
    });
  }
};

// Create new feedback cycle
const createFeedbackCycle = async (req, res) => {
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
      title,
      description,
      academic_year,
      semester,
      start_date,
      end_date,
      allow_anonymous,
      reminder_enabled,
      reminder_days_before,
      department_ids,
      course_ids,
      question_ids
    } = req.body;
    
    // Validate dates
    const startDate = new Date(start_date);
    const endDate = new Date(end_date);
    
    if (startDate >= endDate) {
      return res.status(400).json({
        success: false,
        message: 'End date must be after start date'
      });
    }
    
    // Check for overlapping cycles
    const overlappingCycles = await executeQuery(`
      SELECT id, title FROM feedback_cycles 
      WHERE institution_id = ? 
        AND academic_year = ? 
        AND semester = ?
        AND status IN ('active', 'draft')
        AND (
          (start_date <= ? AND end_date >= ?) OR
          (start_date <= ? AND end_date >= ?) OR
          (start_date >= ? AND end_date <= ?)
        )
    `, [
      req.user.institution_id, academic_year, semester,
      start_date, start_date,
      end_date, end_date,
      start_date, end_date
    ]);
    
    if (overlappingCycles.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Overlapping feedback cycle found: ${overlappingCycles[0].title}`,
        overlapping_cycle: overlappingCycles[0]
      });
    }
    
    // Create the feedback cycle
    const cycleData = {
      institution_id: req.user.institution_id,
      title,
      description,
      academic_year,
      semester,
      start_date,
      end_date,
      allow_anonymous: allow_anonymous || true,
      reminder_enabled: reminder_enabled || true,
      reminder_days_before: reminder_days_before || 3,
      department_ids: department_ids ? JSON.stringify(department_ids) : null,
      course_ids: course_ids ? JSON.stringify(course_ids) : null,
      created_by: req.user.id,
      status: 'draft'
    };
    
    const insertResult = await executeQuery(`
      INSERT INTO feedback_cycles 
      (institution_id, title, description, academic_year, semester, start_date, end_date, 
       allow_anonymous, reminder_enabled, reminder_days_before, department_ids, course_ids, created_by, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      cycleData.institution_id, cycleData.title, cycleData.description,
      cycleData.academic_year, cycleData.semester, cycleData.start_date, cycleData.end_date,
      cycleData.allow_anonymous, cycleData.reminder_enabled, cycleData.reminder_days_before,
      cycleData.department_ids, cycleData.course_ids, cycleData.created_by, cycleData.status
    ]);
    
    const cycleId = insertResult.insertId;
    
    // Assign questions to the cycle
    if (question_ids && question_ids.length > 0) {
      const questionAssignments = question_ids.map((questionId, index) => ({
        query: 'INSERT INTO cycle_questions (cycle_id, question_id, order_index) VALUES (?, ?, ?)',
        params: [cycleId, questionId, index + 1]
      }));
      
      await executeTransaction(questionAssignments);
    }
    
    // Log the activity
    await executeQuery(
      'INSERT INTO audit_logs (user_id, action, table_name, record_id, new_values) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, 'create_feedback_cycle', 'feedback_cycles', cycleId, JSON.stringify(cycleData)]
    );
    
    res.status(201).json({
      success: true,
      message: 'Feedback cycle created successfully',
      data: {
        id: cycleId,
        ...cycleData
      }
    });
  } catch (error) {
    console.error('Error creating feedback cycle:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating feedback cycle'
    });
  }
};

// Update feedback cycle
const updateFeedbackCycle = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    // Check if cycle exists and user has permission
    const existingCycle = await executeQuery(
      'SELECT * FROM feedback_cycles WHERE id = ? AND institution_id = ?',
      [id, req.user.institution_id]
    );
    
    if (!existingCycle.length) {
      return res.status(404).json({
        success: false,
        message: 'Feedback cycle not found'
      });
    }
    
    const cycle = existingCycle[0];
    
    // Prevent updates to active cycles with submissions
    if (cycle.status === 'active') {
      const submissions = await executeQuery(
        'SELECT COUNT(*) as count FROM feedback_submissions WHERE cycle_id = ?',
        [id]
      );
      
      if (submissions[0].count > 0) {
        return res.status(400).json({
          success: false,
          message: 'Cannot modify active cycle with existing submissions'
        });
      }
    }
    
    // Build update query
    const allowedFields = [
      'title', 'description', 'start_date', 'end_date', 'allow_anonymous',
      'reminder_enabled', 'reminder_days_before', 'department_ids', 'course_ids'
    ];
    
    const updateFields = [];
    const updateValues = [];
    
    Object.keys(updates).forEach(field => {
      if (allowedFields.includes(field)) {
        updateFields.push(`${field} = ?`);
        updateValues.push(typeof updates[field] === 'object' ? JSON.stringify(updates[field]) : updates[field]);
      }
    });
    
    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields to update'
      });
    }
    
    updateFields.push('updated_at = CURRENT_TIMESTAMP');
    updateValues.push(id);
    
    await executeQuery(
      `UPDATE feedback_cycles SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );
    
    // Log the activity
    await executeQuery(
      'INSERT INTO audit_logs (user_id, action, table_name, record_id, old_values, new_values) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.id, 'update_feedback_cycle', 'feedback_cycles', id, JSON.stringify(cycle), JSON.stringify(updates)]
    );
    
    res.json({
      success: true,
      message: 'Feedback cycle updated successfully'
    });
  } catch (error) {
    console.error('Error updating feedback cycle:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating feedback cycle'
    });
  }
};

// Change feedback cycle status
const changeCycleStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    const validStatuses = ['draft', 'active', 'closed', 'archived'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be one of: ' + validStatuses.join(', ')
      });
    }
    
    // Check if cycle exists
    const cycle = await executeQuery(
      'SELECT * FROM feedback_cycles WHERE id = ? AND institution_id = ?',
      [id, req.user.institution_id]
    );
    
    if (!cycle.length) {
      return res.status(404).json({
        success: false,
        message: 'Feedback cycle not found'
      });
    }
    
    const currentCycle = cycle[0];
    
    // Validate status transitions
    const validTransitions = {
      'draft': ['active', 'archived'],
      'active': ['closed'],
      'closed': ['archived'],
      'archived': []
    };
    
    if (!validTransitions[currentCycle.status].includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot change status from ${currentCycle.status} to ${status}`
      });
    }
    
    // Additional validation for activating cycle
    if (status === 'active') {
      // Check if there are questions assigned
      const questions = await executeQuery(
        'SELECT COUNT(*) as count FROM cycle_questions WHERE cycle_id = ?',
        [id]
      );
      
      if (questions[0].count === 0) {
        return res.status(400).json({
          success: false,
          message: 'Cannot activate cycle without questions. Please assign questions first.'
        });
      }
      
      // Check if dates are valid
      const now = new Date();
      const startDate = new Date(currentCycle.start_date);
      const endDate = new Date(currentCycle.end_date);
      
      if (endDate <= now) {
        return res.status(400).json({
          success: false,
          message: 'Cannot activate cycle with past end date'
        });
      }
    }
    
    // Update the status
    await executeQuery(
      'UPDATE feedback_cycles SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [status, id]
    );
    
    // Log the activity
    await executeQuery(
      'INSERT INTO audit_logs (user_id, action, table_name, record_id, old_values, new_values) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.id, 'change_cycle_status', 'feedback_cycles', id, JSON.stringify({status: currentCycle.status}), JSON.stringify({status})]
    );
    
    res.json({
      success: true,
      message: `Feedback cycle ${status} successfully`,
      data: { status }
    });
  } catch (error) {
    console.error('Error changing cycle status:', error);
    res.status(500).json({
      success: false,
      message: 'Error changing cycle status'
    });
  }
};

// Delete feedback cycle
const deleteFeedbackCycle = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if cycle exists
    const cycle = await executeQuery(
      'SELECT * FROM feedback_cycles WHERE id = ? AND institution_id = ?',
      [id, req.user.institution_id]
    );
    
    if (!cycle.length) {
      return res.status(404).json({
        success: false,
        message: 'Feedback cycle not found'
      });
    }
    
    const currentCycle = cycle[0];
    
    // Prevent deletion of cycles with submissions
    if (currentCycle.status === 'active' || currentCycle.status === 'closed') {
      const submissions = await executeQuery(
        'SELECT COUNT(*) as count FROM feedback_submissions WHERE cycle_id = ?',
        [id]
      );
      
      if (submissions[0].count > 0) {
        return res.status(400).json({
          success: false,
          message: 'Cannot delete cycle with existing submissions. Archive it instead.'
        });
      }
    }
    
    // Delete the cycle (cascade will handle related records)
    await executeQuery('DELETE FROM feedback_cycles WHERE id = ?', [id]);
    
    // Log the activity
    await executeQuery(
      'INSERT INTO audit_logs (user_id, action, table_name, record_id, old_values) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, 'delete_feedback_cycle', 'feedback_cycles', id, JSON.stringify(currentCycle)]
    );
    
    res.json({
      success: true,
      message: 'Feedback cycle deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting feedback cycle:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting feedback cycle'
    });
  }
};

// Get cycle statistics
const getCycleStatistics = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Verify cycle access
    const cycle = await executeQuery(
      'SELECT * FROM feedback_cycles WHERE id = ? AND institution_id = ?',
      [id, req.user.institution_id]
    );
    
    if (!cycle.length) {
      return res.status(404).json({
        success: false,
        message: 'Feedback cycle not found'
      });
    }
    
    // Get basic statistics
    const stats = await executeQuery(`
      SELECT 
        COUNT(DISTINCT se.student_id) as total_eligible_students,
        COUNT(DISTINCT fs.student_id) as students_submitted,
        COUNT(DISTINCT fs.faculty_id) as faculty_receiving_feedback,
        COUNT(DISTINCT fs.course_id) as courses_with_feedback,
        COUNT(fs.id) as total_submissions,
        AVG(fs.completed_questions) as avg_questions_completed
      FROM student_enrollments se
      LEFT JOIN feedback_submissions fs ON se.student_id = fs.student_id 
        AND fs.cycle_id = ?
      WHERE se.academic_year = ? AND se.semester = ?
    `, [id, cycle[0].academic_year, cycle[0].semester]);
    
    // Get completion rate by department
    const departmentStats = await executeQuery(`
      SELECT 
        d.name as department_name,
        COUNT(DISTINCT se.student_id) as total_students,
        COUNT(DISTINCT fs.student_id) as submitted_students,
        ROUND(COUNT(DISTINCT fs.student_id) * 100.0 / COUNT(DISTINCT se.student_id), 2) as completion_rate
      FROM departments d
      LEFT JOIN users u ON d.id = u.department_id
      LEFT JOIN student_enrollments se ON u.id = se.student_id
      LEFT JOIN feedback_submissions fs ON se.student_id = fs.student_id AND fs.cycle_id = ?
      WHERE d.institution_id = ? AND se.academic_year = ? AND se.semester = ?
      GROUP BY d.id, d.name
      ORDER BY completion_rate DESC
    `, [id, req.user.institution_id, cycle[0].academic_year, cycle[0].semester]);
    
    // Get daily submission trend
    const dailyTrend = await executeQuery(`
      SELECT 
        DATE(submission_date) as date,
        COUNT(*) as submissions
      FROM feedback_submissions
      WHERE cycle_id = ?
      GROUP BY DATE(submission_date)
      ORDER BY date
    `, [id]);
    
    const statistics = {
      overview: stats[0],
      department_breakdown: departmentStats,
      daily_submissions: dailyTrend,
      completion_percentage: stats[0].total_eligible_students > 0 
        ? Math.round((stats[0].students_submitted / stats[0].total_eligible_students) * 100)
        : 0
    };
    
    res.json({
      success: true,
      data: statistics
    });
  } catch (error) {
    console.error('Error fetching cycle statistics:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching cycle statistics'
    });
  }
};

module.exports = {
  getFeedbackCycles,
  getFeedbackCycleById,
  createFeedbackCycle,
  updateFeedbackCycle,
  changeCycleStatus,
  deleteFeedbackCycle,
  getCycleStatistics
};