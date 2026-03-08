const db = require('../config/database');
const { validationResult } = require('express-validator');

/**
 * Reports Controller
 * Handles feedback data aggregation, analysis, and report generation
 */

// @desc    Get feedback cycle summary report
// @route   GET /api/admin/reports/cycle/:id/summary
// @access  Private (Admin)
const getCycleSummaryReport = async (req, res) => {
  try {
    const { id } = req.params;

    // Verify cycle exists and belongs to institution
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

    const cycle = cycles[0];

    // Get overall statistics
    const [overallStats] = await db.execute(
      `SELECT 
        COUNT(DISTINCT fr.student_id) as total_responses,
        COUNT(DISTINCT fr.course_id) as courses_evaluated,
        COUNT(DISTINCT fr.faculty_id) as faculty_evaluated,
        COUNT(DISTINCT ra.id) as total_answers,
        AVG(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as overall_avg_rating
       FROM feedback_responses fr
       LEFT JOIN response_answers ra ON fr.id = ra.response_id
       WHERE fr.cycle_id = ?`,
      [id]
    );

    // Get participation statistics by department
    const [departmentStats] = await db.execute(
      `SELECT 
        d.name as department_name,
        COUNT(DISTINCT u.id) as total_students,
        COUNT(DISTINCT fr.student_id) as participating_students,
        ROUND((COUNT(DISTINCT fr.student_id) / COUNT(DISTINCT u.id)) * 100, 2) as participation_rate
       FROM departments d
       LEFT JOIN users u ON d.id = u.department_id AND u.role = 'student' AND u.is_active = true
       LEFT JOIN course_enrollments ce ON u.id = ce.student_id 
         AND ce.academic_year = ? AND ce.semester = ?
       LEFT JOIN feedback_responses fr ON u.id = fr.student_id AND fr.cycle_id = ?
       WHERE d.institution_id = ?
       GROUP BY d.id, d.name
       ORDER BY participation_rate DESC`,
      [cycle.academic_year, cycle.semester, id, req.user.institution_id]
    );

    // Get response statistics by question type
    const [questionTypeStats] = await db.execute(
      `SELECT 
        q.question_type,
        COUNT(ra.id) as response_count,
        AVG(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as avg_rating,
        MIN(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as min_rating,
        MAX(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as max_rating
       FROM questions q
       JOIN cycle_questions cq ON q.id = cq.question_id
       JOIN response_answers ra ON q.id = ra.question_id
       JOIN feedback_responses fr ON ra.response_id = fr.id
       WHERE cq.cycle_id = ? AND fr.cycle_id = ?
       GROUP BY q.question_type`,
      [id, id]
    );

    // Get top and bottom rated courses
    const [courseRatings] = await db.execute(
      `SELECT 
        c.name as course_name,
        c.code as course_code,
        d.name as department_name,
        u.full_name as faculty_name,
        COUNT(fr.id) as response_count,
        AVG(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as avg_rating,
        STDDEV(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as rating_stddev
       FROM courses c
       JOIN departments d ON c.department_id = d.id
       LEFT JOIN users u ON c.faculty_id = u.id
       JOIN feedback_responses fr ON c.id = fr.course_id
       JOIN response_answers ra ON fr.id = ra.response_id
       WHERE fr.cycle_id = ? AND ra.response_numeric IS NOT NULL
       GROUP BY c.id
       HAVING response_count >= 3
       ORDER BY avg_rating DESC`,
      [id]
    );

    res.json({
      success: true,
      data: {
        cycle: cycle,
        overall_stats: overallStats[0],
        department_participation: departmentStats,
        question_type_stats: questionTypeStats,
        course_ratings: courseRatings
      }
    });

  } catch (error) {
    console.error('Error generating cycle summary report:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating cycle summary report'
    });
  }
};

// @desc    Get detailed faculty report
// @route   GET /api/admin/reports/faculty/:id
// @access  Private (Admin)
const getFacultyReport = async (req, res) => {
  try {
    const { id } = req.params;
    const { cycle_id } = req.query;

    // Verify faculty exists and belongs to institution
    const [faculty] = await db.execute(
      `SELECT u.*, d.name as department_name 
       FROM users u
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE u.id = ? AND u.institution_id = ? AND u.role = 'faculty'`,
      [id, req.user.institution_id]
    );

    if (faculty.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Faculty member not found'
      });
    }

    // Build query conditions
    let cycleCondition = '';
    let queryParams = [id];
    
    if (cycle_id) {
      cycleCondition = 'AND fr.cycle_id = ?';
      queryParams.push(cycle_id);
    }

    // Get faculty's courses and ratings
    const [courseRatings] = await db.execute(
      `SELECT 
        c.name as course_name,
        c.code as course_code,
        fc.name as cycle_name,
        fc.academic_year,
        fc.semester,
        COUNT(fr.id) as total_responses,
        AVG(CASE WHEN q.question_type IN ('likert_5', 'likert_7', 'rating_10') 
            THEN ra.response_numeric END) as avg_overall_rating,
        COUNT(CASE WHEN q.category = 'Teaching Quality' THEN ra.id END) as teaching_responses,
        AVG(CASE WHEN q.category = 'Teaching Quality' AND ra.response_numeric IS NOT NULL 
            THEN ra.response_numeric END) as avg_teaching_rating,
        COUNT(CASE WHEN q.category = 'Course Content' THEN ra.id END) as content_responses,
        AVG(CASE WHEN q.category = 'Course Content' AND ra.response_numeric IS NOT NULL 
            THEN ra.response_numeric END) as avg_content_rating
       FROM courses c
       JOIN feedback_responses fr ON c.id = fr.course_id
       JOIN feedback_cycles fc ON fr.cycle_id = fc.id
       JOIN response_answers ra ON fr.id = ra.response_id
       JOIN questions q ON ra.question_id = q.id
       WHERE fr.faculty_id = ? ${cycleCondition}
       GROUP BY c.id, fc.id
       ORDER BY fc.academic_year DESC, fc.semester DESC, c.name`,
      queryParams
    );

    // Get detailed question-wise analysis
    const [questionAnalysis] = await db.execute(
      `SELECT 
        q.id as question_id,
        q.question_text,
        q.question_type,
        q.category,
        COUNT(ra.response_value) as response_count,
        AVG(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as avg_rating,
        MODE() WITHIN GROUP (ORDER BY ra.response_value) as most_common_response,
        STDDEV(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as rating_stddev
       FROM questions q
       JOIN response_answers ra ON q.id = ra.question_id
       JOIN feedback_responses fr ON ra.response_id = fr.id
       WHERE fr.faculty_id = ? ${cycleCondition}
       GROUP BY q.id
       ORDER BY q.category, avg_rating DESC`,
      queryParams
    );

    // Get text responses (anonymized)
    const [textResponses] = await db.execute(
      `SELECT 
        q.question_text,
        q.category,
        ra.response_value,
        c.name as course_name,
        fc.academic_year,
        fc.semester
       FROM response_answers ra
       JOIN questions q ON ra.question_id = q.id
       JOIN feedback_responses fr ON ra.response_id = fr.id
       JOIN courses c ON fr.course_id = c.id
       JOIN feedback_cycles fc ON fr.cycle_id = fc.id
       WHERE fr.faculty_id = ? AND q.question_type = 'text' 
         AND ra.response_value IS NOT NULL AND ra.response_value != '' ${cycleCondition}
       ORDER BY fc.academic_year DESC, fc.semester DESC, q.category`,
      queryParams
    );

    // Get rating distribution
    const [ratingDistribution] = await db.execute(
      `SELECT 
        ra.response_numeric as rating,
        COUNT(*) as count,
        ROUND((COUNT(*) / (SELECT COUNT(*) FROM response_answers ra2 
                          JOIN feedback_responses fr2 ON ra2.response_id = fr2.id 
                          WHERE fr2.faculty_id = ? AND ra2.response_numeric IS NOT NULL ${cycleCondition})) * 100, 2) as percentage
       FROM response_answers ra
       JOIN feedback_responses fr ON ra.response_id = fr.id
       WHERE fr.faculty_id = ? AND ra.response_numeric IS NOT NULL ${cycleCondition}
       GROUP BY ra.response_numeric
       ORDER BY ra.response_numeric`,
      cycle_id ? [id, cycle_id, id, cycle_id] : [id, id]
    );

    res.json({
      success: true,
      data: {
        faculty: faculty[0],
        course_ratings: courseRatings,
        question_analysis: questionAnalysis,
        text_responses: textResponses,
        rating_distribution: ratingDistribution
      }
    });

  } catch (error) {
    console.error('Error generating faculty report:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating faculty report'
    });
  }
};

// @desc    Get course-wise detailed report
// @route   GET /api/admin/reports/course/:id
// @access  Private (Admin)
const getCourseReport = async (req, res) => {
  try {
    const { id } = req.params;
    const { cycle_id } = req.query;

    // Verify course exists and belongs to institution
    const [courses] = await db.execute(
      `SELECT c.*, d.name as department_name, u.full_name as faculty_name
       FROM courses c
       JOIN departments d ON c.department_id = d.id
       LEFT JOIN users u ON c.faculty_id = u.id
       WHERE c.id = ? AND c.institution_id = ?`,
      [id, req.user.institution_id]
    );

    if (courses.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Course not found'
      });
    }

    // Build query conditions
    let cycleCondition = '';
    let queryParams = [id];
    
    if (cycle_id) {
      cycleCondition = 'AND fr.cycle_id = ?';
      queryParams.push(cycle_id);
    }

    // Get course feedback statistics by cycle
    const [cycleStats] = await db.execute(
      `SELECT 
        fc.id as cycle_id,
        fc.name as cycle_name,
        fc.academic_year,
        fc.semester,
        COUNT(DISTINCT fr.student_id) as response_count,
        AVG(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as avg_rating,
        MIN(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as min_rating,
        MAX(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as max_rating,
        STDDEV(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as rating_stddev
       FROM feedback_cycles fc
       JOIN feedback_responses fr ON fc.id = fr.cycle_id
       JOIN response_answers ra ON fr.id = ra.response_id
       WHERE fr.course_id = ? ${cycleCondition}
       GROUP BY fc.id
       ORDER BY fc.academic_year DESC, fc.semester DESC`,
      queryParams
    );

    // Get question-wise analysis for the course
    const [questionStats] = await db.execute(
      `SELECT 
        q.id as question_id,
        q.question_text,
        q.question_type,
        q.category,
        COUNT(ra.response_value) as response_count,
        AVG(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as avg_rating,
        STDDEV(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as rating_stddev,
        MIN(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as min_rating,
        MAX(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as max_rating
       FROM questions q
       JOIN response_answers ra ON q.id = ra.question_id
       JOIN feedback_responses fr ON ra.response_id = fr.id
       WHERE fr.course_id = ? ${cycleCondition}
       GROUP BY q.id
       ORDER BY q.category, avg_rating DESC`,
      queryParams
    );

    // Get comparative analysis with other courses in same department
    const [departmentComparison] = await db.execute(
      `SELECT 
        c2.name as course_name,
        c2.code as course_code,
        AVG(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as avg_rating,
        COUNT(DISTINCT fr.student_id) as response_count
       FROM courses c2
       JOIN feedback_responses fr ON c2.id = fr.course_id
       JOIN response_answers ra ON fr.id = ra.response_id
       WHERE c2.department_id = (SELECT department_id FROM courses WHERE id = ?) 
         AND c2.institution_id = ? ${cycleCondition.replace('fr.course_id = ?', 'c2.id != ?')}
       GROUP BY c2.id
       HAVING response_count >= 3
       ORDER BY avg_rating DESC`,
      cycle_id ? [id, req.user.institution_id, cycle_id] : [id, req.user.institution_id]
    );

    // Get detailed feedback comments
    const [textFeedback] = await db.execute(
      `SELECT 
        q.question_text,
        q.category,
        ra.response_value,
        fc.academic_year,
        fc.semester
       FROM response_answers ra
       JOIN questions q ON ra.question_id = q.id
       JOIN feedback_responses fr ON ra.response_id = fr.id
       JOIN feedback_cycles fc ON fr.cycle_id = fc.id
       WHERE fr.course_id = ? AND q.question_type = 'text' 
         AND ra.response_value IS NOT NULL AND ra.response_value != '' ${cycleCondition}
       ORDER BY fc.academic_year DESC, fc.semester DESC, q.category`,
      queryParams
    );

    res.json({
      success: true,
      data: {
        course: courses[0],
        cycle_statistics: cycleStats,
        question_analysis: questionStats,
        department_comparison: departmentComparison,
        text_feedback: textFeedback
      }
    });

  } catch (error) {
    console.error('Error generating course report:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating course report'
    });
  }
};

// @desc    Get department-wise analysis
// @route   GET /api/admin/reports/department/:id
// @access  Private (Admin)
const getDepartmentReport = async (req, res) => {
  try {
    const { id } = req.params;
    const { cycle_id } = req.query;

    // Verify department exists and belongs to institution
    const [departments] = await db.execute(
      'SELECT * FROM departments WHERE id = ? AND institution_id = ?',
      [id, req.user.institution_id]
    );

    if (departments.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Department not found'
      });
    }

    // Build query conditions
    let cycleCondition = '';
    let queryParams = [id];
    
    if (cycle_id) {
      cycleCondition = 'AND fr.cycle_id = ?';
      queryParams.push(cycle_id);
    }

    // Get department overview statistics
    const [overviewStats] = await db.execute(
      `SELECT 
        COUNT(DISTINCT c.id) as total_courses,
        COUNT(DISTINCT u.id) as total_faculty,
        COUNT(DISTINCT s.id) as total_students,
        COUNT(DISTINCT fr.id) as total_feedback_responses,
        AVG(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as avg_department_rating
       FROM departments d
       LEFT JOIN courses c ON d.id = c.department_id
       LEFT JOIN users u ON d.id = u.department_id AND u.role = 'faculty'
       LEFT JOIN users s ON d.id = s.department_id AND s.role = 'student'
       LEFT JOIN feedback_responses fr ON c.id = fr.course_id ${cycleCondition}
       LEFT JOIN response_answers ra ON fr.id = ra.response_id
       WHERE d.id = ?`,
      queryParams
    );

    // Get faculty performance in department
    const [facultyPerformance] = await db.execute(
      `SELECT 
        u.id as faculty_id,
        u.full_name as faculty_name,
        COUNT(DISTINCT c.id) as courses_taught,
        COUNT(DISTINCT fr.id) as total_responses,
        AVG(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as avg_rating,
        STDDEV(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as rating_stddev
       FROM users u
       LEFT JOIN courses c ON u.id = c.faculty_id
       LEFT JOIN feedback_responses fr ON c.id = fr.course_id ${cycleCondition}
       LEFT JOIN response_answers ra ON fr.id = ra.response_id
       WHERE u.department_id = ? AND u.role = 'faculty'
       GROUP BY u.id
       ORDER BY avg_rating DESC`,
      queryParams
    );

    // Get course performance in department
    const [coursePerformance] = await db.execute(
      `SELECT 
        c.id as course_id,
        c.name as course_name,
        c.code as course_code,
        u.full_name as faculty_name,
        COUNT(DISTINCT fr.id) as total_responses,
        AVG(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as avg_rating,
        STDDEV(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as rating_stddev
       FROM courses c
       LEFT JOIN users u ON c.faculty_id = u.id
       LEFT JOIN feedback_responses fr ON c.id = fr.course_id ${cycleCondition}
       LEFT JOIN response_answers ra ON fr.id = ra.response_id
       WHERE c.department_id = ?
       GROUP BY c.id
       HAVING total_responses > 0
       ORDER BY avg_rating DESC`,
      queryParams
    );

    // Get category-wise analysis
    const [categoryAnalysis] = await db.execute(
      `SELECT 
        q.category,
        COUNT(ra.id) as response_count,
        AVG(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as avg_rating,
        STDDEV(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as rating_stddev
       FROM questions q
       JOIN response_answers ra ON q.id = ra.question_id
       JOIN feedback_responses fr ON ra.response_id = fr.id
       JOIN courses c ON fr.course_id = c.id
       WHERE c.department_id = ? ${cycleCondition}
       GROUP BY q.category
       ORDER BY avg_rating DESC`,
      queryParams
    );

    res.json({
      success: true,
      data: {
        department: departments[0],
        overview_stats: overviewStats[0],
        faculty_performance: facultyPerformance,
        course_performance: coursePerformance,
        category_analysis: categoryAnalysis
      }
    });

  } catch (error) {
    console.error('Error generating department report:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating department report'
    });
  }
};

// @desc    Get comparative analysis across institutions (Super Admin only)
// @route   GET /api/admin/reports/comparative
// @access  Private (Super Admin)
const getComparativeReport = async (req, res) => {
  try {
    const { cycle_id } = req.query;

    // Verify super admin access
    if (req.user.role !== 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Super admin role required.'
      });
    }

    // Build query conditions
    let cycleCondition = '';
    let queryParams = [];
    
    if (cycle_id) {
      cycleCondition = 'WHERE fr.cycle_id = ?';
      queryParams.push(cycle_id);
    }

    // Get institution-wise comparison
    const [institutionComparison] = await db.execute(
      `SELECT 
        i.name as institution_name,
        COUNT(DISTINCT fr.id) as total_responses,
        COUNT(DISTINCT fr.course_id) as courses_evaluated,
        COUNT(DISTINCT fr.faculty_id) as faculty_evaluated,
        AVG(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as avg_rating,
        STDDEV(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as rating_stddev
       FROM institutions i
       LEFT JOIN feedback_cycles fc ON i.id = fc.institution_id
       LEFT JOIN feedback_responses fr ON fc.id = fr.cycle_id
       LEFT JOIN response_answers ra ON fr.id = ra.response_id
       ${cycleCondition}
       GROUP BY i.id
       HAVING total_responses > 0
       ORDER BY avg_rating DESC`,
      queryParams
    );

    // Get question category comparison across institutions
    const [categoryComparison] = await db.execute(
      `SELECT 
        q.category,
        i.name as institution_name,
        AVG(CASE WHEN ra.response_numeric IS NOT NULL THEN ra.response_numeric END) as avg_rating,
        COUNT(ra.id) as response_count
       FROM questions q
       JOIN response_answers ra ON q.id = ra.question_id
       JOIN feedback_responses fr ON ra.response_id = fr.id
       JOIN feedback_cycles fc ON fr.cycle_id = fc.id
       JOIN institutions i ON fc.institution_id = i.id
       ${cycleCondition.replace('WHERE', 'WHERE ra.response_numeric IS NOT NULL AND')}
       GROUP BY q.category, i.id
       ORDER BY q.category, avg_rating DESC`,
      queryParams
    );

    res.json({
      success: true,
      data: {
        institution_comparison: institutionComparison,
        category_comparison: categoryComparison
      }
    });

  } catch (error) {
    console.error('Error generating comparative report:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating comparative report'
    });
  }
};

// @desc    Export report data to CSV
// @route   GET /api/admin/reports/export
// @access  Private (Admin)
const exportReportData = async (req, res) => {
  try {
    const { type, id, cycle_id, format = 'csv' } = req.query;

    if (!type || !id) {
      return res.status(400).json({
        success: false,
        message: 'Report type and ID are required'
      });
    }

    let data = [];
    let filename = '';

    switch (type) {
      case 'cycle':
        const cycleReport = await getCycleSummaryReport({ params: { id }, user: req.user }, { json: () => {} });
        filename = `cycle_${id}_report.${format}`;
        break;
      case 'faculty':
        const facultyReport = await getFacultyReport({ params: { id }, query: { cycle_id }, user: req.user }, { json: () => {} });
        filename = `faculty_${id}_report.${format}`;
        break;
      case 'course':
        const courseReport = await getCourseReport({ params: { id }, query: { cycle_id }, user: req.user }, { json: () => {} });
        filename = `course_${id}_report.${format}`;
        break;
      default:
        return res.status(400).json({
          success: false,
          message: 'Invalid report type'
        });
    }

    // Set appropriate headers for file download
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    
    // Generate CSV content (simplified version)
    const csvContent = 'Report export functionality to be implemented';
    res.send(csvContent);

  } catch (error) {
    console.error('Error exporting report:', error);
    res.status(500).json({
      success: false,
      message: 'Error exporting report data'
    });
  }
};

module.exports = {
  getCycleSummaryReport,
  getFacultyReport,
  getCourseReport,
  getDepartmentReport,
  getComparativeReport,
  exportReportData
};