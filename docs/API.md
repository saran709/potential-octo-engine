# API Documentation

## Base URL
```
https://feedback.paavai.edu.in/api
```

## Authentication

All API endpoints except login require authentication. Include the JWT token in the Authorization header:

```
Authorization: Bearer <token>
```

## Endpoints

### Authentication

#### POST /auth/login
Authenticate user and receive JWT token.

**Request Body:**
```json
{
  "email": "user@paavai.edu.in",
  "password": "password123"
}
```

**Response:**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1,
    "email": "user@paavai.edu.in",
    "role": "student",
    "institution_id": 1
  }
}
```

#### POST /auth/logout
Logout user and invalidate session.

**Response:**
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

### Admin Routes

#### GET /admin/dashboard
Get admin dashboard statistics.

**Response:**
```json
{
  "success": true,
  "stats": {
    "total_students": 1250,
    "total_faculty": 85,
    "active_cycles": 3,
    "total_responses": 2340
  }
}
```

#### GET /admin/cycles
Get all feedback cycles.

**Query Parameters:**
- `status` (optional): Filter by status (active, completed, draft)
- `page` (optional): Page number for pagination
- `limit` (optional): Number of items per page

**Response:**
```json
{
  "success": true,
  "cycles": [
    {
      "id": 1,
      "name": "Mid-Semester Feedback 2024-25",
      "academic_year": "2024-25",
      "semester": "odd",
      "start_date": "2024-10-01",
      "end_date": "2024-10-15",
      "status": "active"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 10,
    "totalPages": 1
  }
}
```

#### POST /admin/cycles
Create new feedback cycle.

**Request Body:**
```json
{
  "name": "End-Semester Feedback 2024-25",
  "description": "Final feedback for the semester",
  "academic_year": "2024-25",
  "semester": "odd",
  "start_date": "2024-12-01",
  "end_date": "2024-12-15"
}
```

#### PUT /admin/cycles/:id
Update existing feedback cycle.

#### DELETE /admin/cycles/:id
Delete feedback cycle.

### Student Routes

#### GET /student/courses
Get enrolled courses for the authenticated student.

**Response:**
```json
{
  "success": true,
  "courses": [
    {
      "id": 1,
      "name": "Data Structures and Algorithms",
      "code": "CS301",
      "faculty_name": "Dr. John Smith",
      "department": "Computer Science"
    }
  ]
}
```

#### GET /student/cycles
Get active feedback cycles for the student.

**Response:**
```json
{
  "success": true,
  "cycles": [
    {
      "id": 1,
      "name": "Mid-Semester Feedback 2024-25",
      "end_date": "2024-10-15",
      "courses": [
        {
          "id": 1,
          "name": "Data Structures",
          "completed": false
        }
      ]
    }
  ]
}
```

#### POST /student/feedback
Submit feedback for a course.

**Request Body:**
```json
{
  "cycle_id": 1,
  "course_id": 1,
  "responses": [
    {
      "question_id": 1,
      "response_value": "5",
      "response_text": "Excellent teaching"
    }
  ]
}
```

### Reporting Routes

#### GET /reports/cycle/:id/summary
Get comprehensive cycle summary report.

**Response:**
```json
{
  "success": true,
  "summary": {
    "cycle_info": {
      "name": "Mid-Semester Feedback 2024-25",
      "total_students": 1200,
      "total_responses": 980,
      "participation_rate": 81.67
    },
    "department_stats": [
      {
        "department": "Computer Science",
        "responses": 320,
        "participation_rate": 85.2
      }
    ]
  }
}
```

#### GET /reports/faculty/:id
Get faculty-specific report.

**Response:**
```json
{
  "success": true,
  "report": {
    "faculty_info": {
      "name": "Dr. John Smith",
      "department": "Computer Science"
    },
    "overall_rating": 4.5,
    "courses": [
      {
        "course_name": "Data Structures",
        "average_rating": 4.7,
        "response_count": 45
      }
    ]
  }
}
```

### Notification Routes

#### POST /notifications/cycle-start/:cycleId
Send cycle start notifications.

**Response:**
```json
{
  "success": true,
  "message": "Cycle start notifications sent successfully"
}
```

#### GET /notifications/logs
Get notification logs.

**Query Parameters:**
- `type` (optional): Filter by notification type
- `status` (optional): Filter by status (sent, failed, pending)
- `page` (optional): Page number
- `limit` (optional): Items per page

**Response:**
```json
{
  "success": true,
  "logs": [
    {
      "id": 1,
      "recipient": "student@paavai.edu.in",
      "type": "cycleStart",
      "subject": "New Feedback Cycle Started",
      "status": "sent",
      "created_at": "2024-10-01T10:00:00Z"
    }
  ]
}
```

## Error Responses

All endpoints return errors in the following format:

```json
{
  "success": false,
  "message": "Error description",
  "errors": [] // Optional validation errors
}
```

### Common HTTP Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `422` - Validation Error
- `500` - Internal Server Error

## Rate Limiting

API requests are limited to 100 requests per 15-minute window per IP address.

## Pagination

Endpoints that return lists support pagination:

**Query Parameters:**
- `page` - Page number (default: 1)
- `limit` - Items per page (default: 20, max: 100)

**Response Format:**
```json
{
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5
  }
}
```