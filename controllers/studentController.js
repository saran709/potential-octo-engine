const db = require('../config/database');
const { validationResult } = require('express-validator');

/**
 * Student Feedback Controller
 * Handles student feedback submission and management
 */

// @desc    Get active feedback cycles for student
// @route   GET /api/student/feedback/cycles
// @access  Private (Student)
const getActiveCycles = async (req, res) => {
  try {
    // Get active cycles for the student's institution
    const [cycles] = await db.execute(
      `SELECT 
        fc.id,
        fc.name,
        fc.description,
        fc.start_date,
        fc.end_date,
        fc.academic_year,
        fc.semester,
        COUNT(cq.question_id) as question_count,
        CASE 
          WHEN fr.id IS NOT NULL THEN 1 
          ELSE 0 
        END as is_completed
       FROM feedback_cycles fc
       LEFT JOIN cycle_questions cq ON fc.id = cq.cycle_id
       LEFT JOIN feedback_responses fr ON fc.id = fr.cycle_id AND fr.student_id = ?
       WHERE fc.institution_id = ? 
         AND fc.status = 'active'
         AND fc.start_date <= NOW()
         AND fc.end_date >= NOW()
       GROUP BY fc.id
       ORDER BY fc.end_date ASC`,
      [req.user.id, req.user.institution_id]
    );

    res.json({
      success: true,
      data: cycles
    });

  } catch (error) {
    console.error('Error fetching active cycles:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching active feedback cycles'
    });
  }
};

// @desc    Get student's enrolled courses for feedback
// @route   GET /api/student/feedback/courses
// @access  Private (Student)
const getEnrolledCourses = async (req, res) => {
  try {
    const { cycle_id } = req.query;

    if (!cycle_id) {
      return res.status(400).json({
        success: false,
        message: 'Cycle ID is required'
      });
    }

    // Check if cycle exists and is active
    const [cycles] = await db.execute(
      'SELECT * FROM feedback_cycles WHERE id = ? AND institution_id = ? AND status = "active"',
      [cycle_id, req.user.institution_id]
    );

    if (cycles.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Active feedback cycle not found'
      });
    }

    // Get enrolled courses for the student
    const [courses] = await db.execute(
      `SELECT 
        c.id,
        c.name,
        c.code,
        c.credits,
        d.name as department_name,
        u.full_name as faculty_name,
        u.id as faculty_id,
        CASE 
          WHEN fr.id IS NOT NULL THEN 1 
          ELSE 0 
        END as feedback_submitted
       FROM course_enrollments ce
       JOIN courses c ON ce.course_id = c.id
       JOIN departments d ON c.department_id = d.id
       LEFT JOIN users u ON c.faculty_id = u.id
       LEFT JOIN feedback_responses fr ON fr.cycle_id = ? AND fr.student_id = ? AND fr.course_id = c.id
       WHERE ce.student_id = ? AND ce.academic_year = ? AND ce.semester = ?
       ORDER BY d.name, c.name`,
      [cycle_id, req.user.id, req.user.id, cycles[0].academic_year, cycles[0].semester]
    );

    res.json({
      success: true,
      data: {
        cycle: cycles[0],
        courses: courses
      }
    });

  } catch (error) {
    console.error('Error fetching enrolled courses:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching enrolled courses'
    });
  }
};

// @desc    Get feedback form for a course
// @route   GET /api/student/feedback/form
// @access  Private (Student)
const getFeedbackForm = async (req, res) => {
  try {
    const { cycle_id, course_id } = req.query;

    if (!cycle_id || !course_id) {
      return res.status(400).json({
        success: false,
        message: 'Cycle ID and Course ID are required'
      });
    }

    // Verify student is enrolled in the course
    const [enrollments] = await db.execute(
      `SELECT ce.*, c.name as course_name, c.code as course_code, 
              u.full_name as faculty_name, fc.name as cycle_name
       FROM course_enrollments ce
       JOIN courses c ON ce.course_id = c.id
       JOIN feedback_cycles fc ON fc.id = ?
       LEFT JOIN users u ON c.faculty_id = u.id
       WHERE ce.student_id = ? AND ce.course_id = ? 
         AND ce.academic_year = fc.academic_year 
         AND ce.semester = fc.semester`,
      [cycle_id, req.user.id, course_id]
    );

    if (enrollments.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'You are not enrolled in this course'
      });
    }

    // Check if feedback already submitted
    const [existingFeedback] = await db.execute(
      'SELECT id FROM feedback_responses WHERE cycle_id = ? AND student_id = ? AND course_id = ?',
      [cycle_id, req.user.id, course_id]
    );

    if (existingFeedback.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Feedback already submitted for this course'
      });
    }

    // Get questions for the cycle
    const [questions] = await db.execute(
      `SELECT 
        q.id,
        q.question_text,
        q.question_type,
        q.category,
        q.options,
        cq.is_required,
        cq.order_index
       FROM cycle_questions cq
       JOIN questions q ON cq.question_id = q.id
       WHERE cq.cycle_id = ?
       ORDER BY cq.order_index, q.category, q.id`,
      [cycle_id]
    );

    // Parse options for questions that have them
    const parsedQuestions = questions.map(question => ({
      ...question,
      options: question.options ? JSON.parse(question.options) : null
    }));

    res.json({
      success: true,
      data: {
        enrollment: enrollments[0],
        questions: parsedQuestions
      }
    });

  } catch (error) {
    console.error('Error fetching feedback form:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching feedback form'
    });
  }
};

// @desc    Submit feedback for a course
// @route   POST /api/student/feedback/submit
// @access  Private (Student)
const submitFeedback = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { cycle_id, course_id, responses } = req.body;

    // Verify student is enrolled in the course and cycle is active
    const [enrollments] = await db.execute(
      `SELECT ce.*, fc.status as cycle_status, fc.end_date
       FROM course_enrollments ce
       JOIN feedback_cycles fc ON fc.id = ?
       WHERE ce.student_id = ? AND ce.course_id = ? 
         AND ce.academic_year = fc.academic_year 
         AND ce.semester = fc.semester`,
      [cycle_id, req.user.id, course_id]
    );

    if (enrollments.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'You are not enrolled in this course or cycle is invalid'
      });
    }

    if (enrollments[0].cycle_status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'Feedback cycle is not active'
      });
    }

    if (new Date() > new Date(enrollments[0].end_date)) {
      return res.status(400).json({
        success: false,
        message: 'Feedback cycle has ended'
      });
    }

    // Check if feedback already submitted
    const [existingFeedback] = await db.execute(
      'SELECT id FROM feedback_responses WHERE cycle_id = ? AND student_id = ? AND course_id = ?',
      [cycle_id, req.user.id, course_id]
    );

    if (existingFeedback.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Feedback already submitted for this course'
      });
    }

    // Get cycle questions to validate responses
    const [cycleQuestions] = await db.execute(
      `SELECT cq.*, q.question_type 
       FROM cycle_questions cq
       JOIN questions q ON cq.question_id = q.id
       WHERE cq.cycle_id = ?`,
      [cycle_id]
    );

    // Validate required questions are answered
    const requiredQuestions = cycleQuestions.filter(q => q.is_required);
    for (const required of requiredQuestions) {
      const response = responses.find(r => r.question_id === required.question_id);
      if (!response || !response.response_value) {
        return res.status(400).json({
          success: false,
          message: `Response required for question ID ${required.question_id}`
        });
      }
    }

    // Start transaction
    await db.execute('START TRANSACTION');

    try {
      // Create feedback response record
      const [feedbackResult] = await db.execute(
        `INSERT INTO feedback_responses (
          cycle_id, student_id, course_id, faculty_id, submitted_at
        ) VALUES (?, ?, ?, (SELECT faculty_id FROM courses WHERE id = ?), NOW())`,
        [cycle_id, req.user.id, course_id, course_id]
      );

      const feedbackResponseId = feedbackResult.insertId;

      // Insert individual question responses
      for (const response of responses) {
        // Validate question exists in cycle
        const question = cycleQuestions.find(q => q.question_id === response.question_id);
        if (!question) {
          throw new Error(`Invalid question ID: ${response.question_id}`);
        }

        // Validate response format based on question type
        let responseValue = response.response_value;
        let responseNumeric = null;

        switch (question.question_type) {
          case 'likert_5':
            responseNumeric = parseInt(responseValue);
            if (responseNumeric < 1 || responseNumeric > 5) {
              throw new Error('Likert 5-point responses must be between 1 and 5');
            }
            break;
          case 'likert_7':
            responseNumeric = parseInt(responseValue);
            if (responseNumeric < 1 || responseNumeric > 7) {
              throw new Error('Likert 7-point responses must be between 1 and 7');
            }
            break;
          case 'rating_10':
            responseNumeric = parseInt(responseValue);
            if (responseNumeric < 1 || responseNumeric > 10) {
              throw new Error('Rating responses must be between 1 and 10');
            }
            break;
          case 'multiple_choice':
            // responseValue remains as string
            break;
          case 'text':
            // responseValue remains as string
            break;
          default:
            throw new Error(`Unknown question type: ${question.question_type}`);
        }

        await db.execute(
          `INSERT INTO response_answers (
            response_id, question_id, response_value, response_numeric
          ) VALUES (?, ?, ?, ?)`,
          [feedbackResponseId, response.question_id, responseValue, responseNumeric]
        );
      }

      await db.execute('COMMIT');

      // Log the submission
      await db.execute(
        `INSERT INTO audit_logs (user_id, action, table_name, record_id, old_values, new_values)
         VALUES (?, 'CREATE', 'feedback_responses', ?, NULL, ?)`,
        [
          req.user.id,
          feedbackResponseId,
          JSON.stringify({
            cycle_id,
            course_id,
            response_count: responses.length
          })
        ]
      );

      res.json({
        success: true,
        message: 'Feedback submitted successfully',
        data: { response_id: feedbackResponseId }
      });

    } catch (error) {
      await db.execute('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Error submitting feedback:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Error submitting feedback'
    });
  }
};

// @desc    Get student's feedback submission history
// @route   GET /api/student/feedback/history
// @access  Private (Student)
const getFeedbackHistory = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    // Get feedback submission history
    const [submissions] = await db.execute(
      `SELECT 
        fr.id,
        fr.submitted_at,
        fc.name as cycle_name,
        fc.academic_year,
        fc.semester,
        c.name as course_name,
        c.code as course_code,
        u.full_name as faculty_name,
        COUNT(ra.id) as response_count
       FROM feedback_responses fr
       JOIN feedback_cycles fc ON fr.cycle_id = fc.id
       JOIN courses c ON fr.course_id = c.id
       LEFT JOIN users u ON fr.faculty_id = u.id
       LEFT JOIN response_answers ra ON fr.id = ra.response_id
       WHERE fr.student_id = ?
       GROUP BY fr.id
       ORDER BY fr.submitted_at DESC
       LIMIT ? OFFSET ?`,
      [req.user.id, parseInt(limit), parseInt(offset)]
    );

    // Get total count
    const [countResult] = await db.execute(
      'SELECT COUNT(*) as total FROM feedback_responses WHERE student_id = ?',
      [req.user.id]
    );

    res.json({
      success: true,
      data: {
        submissions,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult[0].total,
          pages: Math.ceil(countResult[0].total / limit)
        }
      }
    });

  } catch (error) {
    console.error('Error fetching feedback history:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching feedback history'
    });
  }
};

// @desc    Get feedback submission statistics for student
// @route   GET /api/student/feedback/stats
// @access  Private (Student)
const getFeedbackStats = async (req, res) => {
  try {
    // Get overall statistics
    const [stats] = await db.execute(
      `SELECT 
        COUNT(DISTINCT fr.id) as total_submissions,
        COUNT(DISTINCT fr.cycle_id) as cycles_participated,
        COUNT(DISTINCT fr.course_id) as courses_evaluated,
        MAX(fr.submitted_at) as last_submission
       FROM feedback_responses fr
       WHERE fr.student_id = ?`,
      [req.user.id]
    );

    // Get submissions by academic year
    const [yearlyStats] = await db.execute(
      `SELECT 
        fc.academic_year,
        COUNT(fr.id) as submission_count
       FROM feedback_responses fr
       JOIN feedback_cycles fc ON fr.cycle_id = fc.id
       WHERE fr.student_id = ?
       GROUP BY fc.academic_year
       ORDER BY fc.academic_year DESC`,
      [req.user.id]
    );

    res.json({
      success: true,
      data: {
        overview: stats[0],
        yearly_breakdown: yearlyStats
      }
    });

  } catch (error) {
    console.error('Error fetching feedback stats:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching feedback statistics'
    });
  }
};

module.exports = {
  getActiveCycles,
  getEnrolledCourses,
  getFeedbackForm,
  submitFeedback,
  getFeedbackHistory,
  getFeedbackStats
};