# Paavai Institutions Feedback Management System

A comprehensive web-based feedback management system designed specifically for Paavai Institutions, supporting multiple campuses, departments, and user roles with advanced analytics and reporting capabilities.

## 🏛️ About Paavai Institutions

Paavai Institutions is a renowned educational group in Tamil Nadu, India, offering diverse programs across:
- **Paavai Engineering College (PEC)** - Engineering programs
- **Paavai College of Arts and Science (PCAS)** - Liberal arts and sciences
- Multiple departments including CSE, ECE, Mechanical, Civil, EEE, and more

## 🚀 Features

### 🎯 Core Functionality
- **Multi-Institution Support** - Manage feedback across multiple campuses
- **Role-Based Access Control** - Students, Faculty, Admin, and Super Admin roles
- **Anonymous Feedback** - Secure and confidential student feedback collection
- **Flexible Feedback Cycles** - Configurable academic periods and deadlines
- **Dynamic Questionnaires** - Customizable question sets with multiple response types
- **Real-Time Analytics** - Comprehensive reporting and data visualization
- **Mobile Responsive** - Works seamlessly on desktop and mobile devices

### 👥 User Roles & Capabilities

#### Students
- Submit anonymous feedback for enrolled courses
- Track feedback completion status
- View feedback deadlines and reminders
- Access course and faculty information

#### Faculty
- View aggregated feedback reports
- Access performance analytics and trends
- Monitor course-specific feedback
- Generate detailed performance reports

#### Administrators
- Create and manage feedback cycles
- Configure institutional settings
- Manage user accounts and permissions
- Access comprehensive analytics
- Export data in multiple formats

#### Super Administrators
- Multi-institution management
- System-wide configuration
- Audit logs and security monitoring
- Cross-institutional reporting

### 📊 Analytics & Reporting
- **Real-time Dashboards** - Live feedback statistics
- **Trend Analysis** - Performance tracking over time
- **Comparative Reports** - Department and faculty comparisons
- **Data Export** - PDF, Excel, and CSV formats
- **Visual Charts** - Bar charts, pie charts, and trend graphs

### 🔒 Security Features
- **JWT Authentication** - Secure token-based authentication
- **Role-based Authorization** - Granular permission control
- **Data Encryption** - Secure password hashing
- **Audit Logging** - Complete activity tracking
- **Rate Limiting** - Protection against abuse
- **CSRF Protection** - Cross-site request forgery prevention

## 🛠️ Technology Stack

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web application framework
- **MySQL** - Relational database
- **JWT** - Authentication tokens
- **bcryptjs** - Password hashing
- **express-rate-limit** - Rate limiting
- **helmet** - Security headers

### Frontend
- **EJS** - Template engine
- **Bootstrap 5** - CSS framework
- **Font Awesome** - Icons
- **Chart.js** - Data visualization (planned)
- **Vanilla JavaScript** - Client-side functionality

### Development Tools
- **nodemon** - Development server
- **morgan** - HTTP request logger
- **compression** - Response compression
- **cors** - Cross-origin resource sharing

## 📁 Project Structure

```
paavai-feedback-system/
├── config/                 # Configuration files
│   └── database.js         # Database connection setup
├── controllers/            # Business logic controllers
├── middleware/             # Express middleware
│   └── auth.js            # Authentication middleware
├── models/                 # Data models
├── routes/                 # API and web routes
│   ├── auth.js            # Authentication routes
│   ├── admin.js           # Admin functionality
│   ├── faculty.js         # Faculty routes
│   ├── student.js         # Student routes
│   ├── feedback.js        # Feedback management
│   ├── reports.js         # Reporting routes
│   └── web.js             # Web page routes
├── scripts/                # Database and utility scripts
│   ├── migrate.js         # Database migration
│   └── seed.js            # Sample data seeding
├── utils/                  # Utility functions
│   └── auth.js            # Authentication utilities
├── views/                  # EJS templates
│   ├── auth/              # Authentication pages
│   ├── dashboard/         # Dashboard pages
│   └── partials/          # Reusable components
├── public/                 # Static assets
│   ├── css/               # Stylesheets
│   ├── js/                # Client-side JavaScript
│   └── images/            # Images and media
├── .env.example           # Environment variables template
├── server.js              # Main application file
├── package.json           # Dependencies and scripts
└── README.md              # This file
```

## 🚀 Quick Start

### Prerequisites
- Node.js (v14 or higher)
- MySQL (v8 or higher)
- npm or yarn package manager

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/paavai/feedback-system.git
   cd feedback-system
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment**
   ```bash
   cp .env.example .env
   # Edit .env file with your database credentials and configuration
   ```

4. **Set up database**
   ```bash
   # Create database
   mysql -u root -p -e "CREATE DATABASE paavai_feedback;"
   
   # Run migrations
   npm run migrate
   
   # Seed sample data
   npm run seed
   ```

5. **Start the application**
   ```bash
   # Development mode
   npm run dev
   
   # Production mode
   npm start
   ```

6. **Access the application**
   - Open your browser and navigate to `http://localhost:3000`
   - Use the sample credentials provided during seeding

### Sample Login Credentials

After running the seed script, you can use these credentials:

| Role | Email | Password |
|------|-------|----------|
| Super Admin | admin@paavai.edu.in | admin123 |
| Faculty | raj.kumar@paavai.edu.in | faculty123 |
| Student | student1@paavai.edu.in | student123 |

## 🔧 Configuration

### Environment Variables

Create a `.env` file based on `.env.example`:

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=3306
DB_NAME=paavai_feedback
DB_USER=your_db_user
DB_PASS=your_db_password

# JWT Configuration
JWT_SECRET=your_super_secret_jwt_key
JWT_EXPIRE=7d

# Application Configuration
PORT=3000
NODE_ENV=development
```

### Database Schema

The system uses a comprehensive database schema with the following key tables:
- **institutions** - Institution information
- **departments** - Department details
- **users** - User accounts (students, faculty, admin)
- **courses** - Course information
- **faculty_courses** - Faculty-course assignments
- **student_enrollments** - Student course enrollments
- **feedback_cycles** - Feedback collection periods
- **questions** - Feedback questions
- **feedback_responses** - Student responses
- **feedback_submissions** - Submission tracking
- **notifications** - System notifications
- **audit_logs** - Activity logging

## 📖 API Documentation

### Authentication Endpoints

- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `GET /api/auth/me` - Get current user
- `POST /api/auth/change-password` - Change password
- `POST /api/auth/forgot-password` - Request password reset

### Student Endpoints

- `GET /api/student/dashboard` - Student dashboard data
- `GET /api/student/courses` - Enrolled courses
- `GET /api/student/feedback/pending` - Pending feedback
- `POST /api/student/feedback/submit` - Submit feedback

### Faculty Endpoints

- `GET /api/faculty/dashboard` - Faculty dashboard data
- `GET /api/faculty/courses` - Assigned courses
- `GET /api/faculty/feedback/summary` - Feedback summary

### Admin Endpoints

- `GET /api/admin/dashboard` - Admin dashboard
- `POST /api/admin/cycles` - Create feedback cycle
- `GET /api/admin/reports` - System reports
- `GET /api/admin/users` - User management

## 🧪 Testing

```bash
# Run tests
npm test

# Run tests with coverage
npm run test:coverage
```

## 📈 Performance

- **Database Optimization** - Indexed queries and optimized schema
- **Caching** - Session and response caching
- **Compression** - Gzip compression for responses
- **Rate Limiting** - Protection against abuse
- **CDN Support** - External asset optimization

## 🔒 Security

- **Authentication** - JWT-based secure authentication
- **Authorization** - Role-based access control
- **Data Protection** - Encrypted passwords and sensitive data
- **Input Validation** - Comprehensive input sanitization
- **Audit Logging** - Complete activity tracking
- **Security Headers** - Helmet.js security headers

## 🌐 Browser Support

- Chrome 80+
- Firefox 75+
- Safari 13+
- Edge 80+
- Mobile browsers (iOS Safari, Chrome Mobile)

## 📝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/new-feature`)
3. Commit your changes (`git commit -am 'Add new feature'`)
4. Push to the branch (`git push origin feature/new-feature`)
5. Create a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🏢 About Paavai Institutions

**Paavai Institutions** is committed to providing quality education and fostering innovation. Located in Namakkal, Tamil Nadu, the institution offers:

- Engineering programs (Computer Science, Electronics, Mechanical, Civil, etc.)
- Arts and Science programs
- Research and development facilities
- Industry partnerships and placement support

**Contact Information:**
- 📍 Address: Namakkal, Tamil Nadu, India
- 📞 Phone: +91-4286-226666
- 📧 Email: info@paavai.edu.in
- 🌐 Website: https://paavai.edu.in

## 🆘 Support

For technical support or questions about the feedback system:

- 📧 Email: support@paavai.edu.in
- 📞 Phone: +91-4286-226666
- 💬 Create an issue on GitHub for bug reports

## 🎯 Roadmap

### Phase 1 (Current)
- [x] Core authentication system
- [x] Database schema design
- [x] Basic user interfaces
- [ ] Feedback cycle management
- [ ] Question management
- [ ] Feedback submission

### Phase 2 (Upcoming)
- [ ] Advanced analytics
- [ ] Email notifications
- [ ] Mobile app (React Native)
- [ ] API integration with existing systems
- [ ] Advanced reporting features

### Phase 3 (Future)
- [ ] AI-powered insights
- [ ] Multi-language support
- [ ] Advanced customization
- [ ] Third-party integrations

---

**Built with ❤️ for Paavai Institutions**