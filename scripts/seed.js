const bcrypt = require('bcryptjs');
const { executeQuery, executeTransaction } = require('../config/database');

// Sample data for seeding the database
const seedData = async () => {
  try {
    console.log('🌱 Starting database seeding...');

    // 1. Insert sample institutions
    const institutions = [
      {
        name: 'Paavai Engineering College',
        code: 'PEC',
        address: 'Namakkal, Tamil Nadu, India',
        phone: '+91-4286-226666',
        email: 'info@paavai.edu.in',
        website: 'https://paavai.edu.in'
      },
      {
        name: 'Paavai College of Arts and Science',
        code: 'PCAS',
        address: 'Namakkal, Tamil Nadu, India',
        phone: '+91-4286-226777',
        email: 'pcas@paavai.edu.in',
        website: 'https://paavai.edu.in'
      }
    ];

    console.log('📊 Inserting institutions...');
    const institutionIds = [];
    for (const inst of institutions) {
      const result = await executeQuery(
        'INSERT INTO institutions (name, code, address, phone, email, website) VALUES (?, ?, ?, ?, ?, ?)',
        [inst.name, inst.code, inst.address, inst.phone, inst.email, inst.website]
      );
      institutionIds.push(result.insertId);
    }

    // 2. Insert sample departments
    const departments = [
      // Engineering departments
      { institution_id: institutionIds[0], name: 'Computer Science and Engineering', code: 'CSE' },
      { institution_id: institutionIds[0], name: 'Electronics and Communication Engineering', code: 'ECE' },
      { institution_id: institutionIds[0], name: 'Mechanical Engineering', code: 'MECH' },
      { institution_id: institutionIds[0], name: 'Civil Engineering', code: 'CIVIL' },
      { institution_id: institutionIds[0], name: 'Electrical and Electronics Engineering', code: 'EEE' },
      
      // Arts and Science departments
      { institution_id: institutionIds[1], name: 'Computer Science', code: 'CS' },
      { institution_id: institutionIds[1], name: 'Mathematics', code: 'MATH' },
      { institution_id: institutionIds[1], name: 'Physics', code: 'PHY' },
      { institution_id: institutionIds[1], name: 'Chemistry', code: 'CHEM' },
      { institution_id: institutionIds[1], name: 'English Literature', code: 'ENG' }
    ];

    console.log('🏢 Inserting departments...');
    const departmentIds = [];
    for (const dept of departments) {
      const result = await executeQuery(
        'INSERT INTO departments (institution_id, name, code) VALUES (?, ?, ?)',
        [dept.institution_id, dept.name, dept.code]
      );
      departmentIds.push(result.insertId);
    }

    // 3. Create sample admin users
    const adminPassword = await bcrypt.hash('admin123', 12);
    const adminUsers = [
      {
        institution_id: institutionIds[0],
        user_id: 'admin_pec',
        email: 'admin@paavai.edu.in',
        password_hash: adminPassword,
        first_name: 'System',
        last_name: 'Administrator',
        role: 'super_admin'
      },
      {
        institution_id: institutionIds[1],
        user_id: 'admin_pcas',
        email: 'admin.pcas@paavai.edu.in',
        password_hash: adminPassword,
        first_name: 'PCAS',
        last_name: 'Administrator',
        role: 'admin'
      }
    ];

    console.log('👤 Creating admin users...');
    const adminIds = [];
    for (const admin of adminUsers) {
      const result = await executeQuery(
        'INSERT INTO users (institution_id, user_id, email, password_hash, first_name, last_name, role, email_verified) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [admin.institution_id, admin.user_id, admin.email, admin.password_hash, admin.first_name, admin.last_name, admin.role, true]
      );
      adminIds.push(result.insertId);
    }

    // 4. Create sample faculty users
    const facultyPassword = await bcrypt.hash('faculty123', 12);
    const facultyUsers = [
      {
        institution_id: institutionIds[0],
        department_id: departmentIds[0], // CSE
        user_id: 'FAC001',
        email: 'raj.kumar@paavai.edu.in',
        password_hash: facultyPassword,
        first_name: 'Raj',
        last_name: 'Kumar',
        role: 'faculty',
        employee_id: 'PEC001',
        designation: 'Associate Professor',
        qualification: 'Ph.D in Computer Science'
      },
      {
        institution_id: institutionIds[0],
        department_id: departmentIds[1], // ECE
        user_id: 'FAC002',
        email: 'priya.sharma@paavai.edu.in',
        password_hash: facultyPassword,
        first_name: 'Priya',
        last_name: 'Sharma',
        role: 'faculty',
        employee_id: 'PEC002',
        designation: 'Assistant Professor',
        qualification: 'M.Tech in Electronics'
      }
    ];

    console.log('👨‍🏫 Creating faculty users...');
    const facultyIds = [];
    for (const faculty of facultyUsers) {
      const result = await executeQuery(
        `INSERT INTO users (institution_id, department_id, user_id, email, password_hash, first_name, last_name, role, employee_id, designation, qualification, email_verified) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [faculty.institution_id, faculty.department_id, faculty.user_id, faculty.email, faculty.password_hash, 
         faculty.first_name, faculty.last_name, faculty.role, faculty.employee_id, faculty.designation, faculty.qualification, true]
      );
      facultyIds.push(result.insertId);
    }

    // 5. Create sample student users
    const studentPassword = await bcrypt.hash('student123', 12);
    const studentUsers = [
      {
        institution_id: institutionIds[0],
        department_id: departmentIds[0], // CSE
        user_id: 'CSE2021001',
        email: 'student1@paavai.edu.in',
        password_hash: studentPassword,
        first_name: 'Arun',
        last_name: 'Prasad',
        role: 'student',
        academic_year: '2024-25',
        semester: 7,
        year_of_study: 4,
        section: 'A',
        registration_number: 'PEC21CSE001'
      },
      {
        institution_id: institutionIds[0],
        department_id: departmentIds[0], // CSE
        user_id: 'CSE2021002',
        email: 'student2@paavai.edu.in',
        password_hash: studentPassword,
        first_name: 'Deepika',
        last_name: 'Reddy',
        role: 'student',
        academic_year: '2024-25',
        semester: 7,
        year_of_study: 4,
        section: 'A',
        registration_number: 'PEC21CSE002'
      }
    ];

    console.log('👨‍🎓 Creating student users...');
    const studentIds = [];
    for (const student of studentUsers) {
      const result = await executeQuery(
        `INSERT INTO users (institution_id, department_id, user_id, email, password_hash, first_name, last_name, role, academic_year, semester, year_of_study, section, registration_number, email_verified) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [student.institution_id, student.department_id, student.user_id, student.email, student.password_hash, 
         student.first_name, student.last_name, student.role, student.academic_year, student.semester, 
         student.year_of_study, student.section, student.registration_number, true]
      );
      studentIds.push(result.insertId);
    }

    // 6. Create sample courses
    const courses = [
      {
        institution_id: institutionIds[0],
        department_id: departmentIds[0], // CSE
        course_code: 'CS701',
        course_name: 'Machine Learning',
        course_type: 'theory',
        credits: 4,
        semester: 7,
        academic_year: '2024-25'
      },
      {
        institution_id: institutionIds[0],
        department_id: departmentIds[0], // CSE
        course_code: 'CS702',
        course_name: 'Database Management Systems',
        course_type: 'theory',
        credits: 3,
        semester: 7,
        academic_year: '2024-25'
      }
    ];

    console.log('📚 Creating courses...');
    const courseIds = [];
    for (const course of courses) {
      const result = await executeQuery(
        'INSERT INTO courses (institution_id, department_id, course_code, course_name, course_type, credits, semester, academic_year) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [course.institution_id, course.department_id, course.course_code, course.course_name, course.course_type, course.credits, course.semester, course.academic_year]
      );
      courseIds.push(result.insertId);
    }

    // 7. Assign faculty to courses
    console.log('🔗 Assigning faculty to courses...');
    await executeQuery(
      'INSERT INTO faculty_courses (faculty_id, course_id, academic_year, semester, section) VALUES (?, ?, ?, ?, ?)',
      [facultyIds[0], courseIds[0], '2024-25', 7, 'A']
    );
    await executeQuery(
      'INSERT INTO faculty_courses (faculty_id, course_id, academic_year, semester, section) VALUES (?, ?, ?, ?, ?)',
      [facultyIds[0], courseIds[1], '2024-25', 7, 'A']
    );

    // 8. Enroll students in courses
    console.log('📝 Enrolling students in courses...');
    for (const studentId of studentIds) {
      for (const courseId of courseIds) {
        await executeQuery(
          'INSERT INTO student_enrollments (student_id, course_id, academic_year, semester) VALUES (?, ?, ?, ?)',
          [studentId, courseId, '2024-25', 7]
        );
      }
    }

    // 9. Create sample feedback questions
    const questions = [
      {
        institution_id: institutionIds[0],
        category: 'Subject Knowledge',
        question_text: 'The faculty demonstrates thorough knowledge of the subject',
        question_type: 'likert',
        response_options: JSON.stringify(['Strongly Disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly Agree']),
        order_index: 1
      },
      {
        institution_id: institutionIds[0],
        category: 'Communication',
        question_text: 'The faculty explains concepts clearly and is easy to understand',
        question_type: 'likert',
        response_options: JSON.stringify(['Strongly Disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly Agree']),
        order_index: 2
      },
      {
        institution_id: institutionIds[0],
        category: 'Teaching Methods',
        question_text: 'The faculty uses effective teaching aids and methods',
        question_type: 'likert',
        response_options: JSON.stringify(['Strongly Disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly Agree']),
        order_index: 3
      },
      {
        institution_id: institutionIds[0],
        category: 'Interaction',
        question_text: 'The faculty is approachable and responds to doubts effectively',
        question_type: 'likert',
        response_options: JSON.stringify(['Strongly Disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly Agree']),
        order_index: 4
      },
      {
        institution_id: institutionIds[0],
        category: 'Overall',
        question_text: 'Additional comments or suggestions for improvement',
        question_type: 'text',
        response_options: null,
        is_required: false,
        order_index: 5
      }
    ];

    console.log('❓ Creating feedback questions...');
    const questionIds = [];
    for (const question of questions) {
      const result = await executeQuery(
        'INSERT INTO questions (institution_id, category, question_text, question_type, response_options, is_required, order_index) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [question.institution_id, question.category, question.question_text, question.question_type, question.response_options, question.is_required, question.order_index]
      );
      questionIds.push(result.insertId);
    }

    // 10. Create sample system settings
    const settings = [
      {
        institution_id: institutionIds[0],
        setting_key: 'feedback_reminder_days',
        setting_value: '3',
        setting_type: 'number',
        description: 'Number of days before feedback deadline to send reminders'
      },
      {
        institution_id: institutionIds[0],
        setting_key: 'allow_anonymous_feedback',
        setting_value: 'true',
        setting_type: 'boolean',
        description: 'Whether to allow anonymous feedback submissions'
      },
      {
        institution_id: institutionIds[0],
        setting_key: 'max_feedback_cycles_per_semester',
        setting_value: '2',
        setting_type: 'number',
        description: 'Maximum number of feedback cycles allowed per semester'
      }
    ];

    console.log('⚙️ Creating system settings...');
    for (const setting of settings) {
      await executeQuery(
        'INSERT INTO system_settings (institution_id, setting_key, setting_value, setting_type, description) VALUES (?, ?, ?, ?, ?)',
        [setting.institution_id, setting.setting_key, setting.setting_value, setting.setting_type, setting.description]
      );
    }

    console.log('✅ Database seeding completed successfully!');
    console.log('\n📋 Sample login credentials:');
    console.log('🔑 Super Admin: admin@paavai.edu.in / admin123');
    console.log('👨‍🏫 Faculty: raj.kumar@paavai.edu.in / faculty123');
    console.log('👨‍🎓 Student: student1@paavai.edu.in / student123');

    return {
      institutions: institutionIds,
      departments: departmentIds,
      admins: adminIds,
      faculty: facultyIds,
      students: studentIds,
      courses: courseIds,
      questions: questionIds
    };

  } catch (error) {
    console.error('❌ Error seeding database:', error);
    throw error;
  }
};

// Run seeding if called directly
if (require.main === module) {
  const { createTables } = require('./migrate');
  
  (async () => {
    try {
      await createTables();
      await seedData();
      process.exit(0);
    } catch (error) {
      console.error('Seeding failed:', error);
      process.exit(1);
    }
  })();
}

module.exports = {
  seedData
};