
# Multi-Step Signup & Login System

A full-stack web application that provides a secure multi-step user registration and login process with document uploads, email OTP verification, JWT authentication, and protected user profiles.

## Features

- Multi-step user registration
- Personal information validation
- Password strength indicator
- Profile photo upload
- Identity proof and address proof upload
- File type and size validation
- Email OTP verification
- OTP expiry and resend functionality
- Maximum OTP verification attempts
- Secure password hashing using bcrypt
- JWT-based authentication
- Protected profile route
- Login and logout functionality
- Swagger API documentation

## Technologies Used

### Frontend
- React
- TypeScript
- Vite
- React Hook Form
- Zod
- CSS

### Backend
- NestJS
- TypeScript
- Prisma ORM
- PostgreSQL
- JWT
- bcrypt
- Multer
- Nodemailer
- Swagger

## Project Structure

```text
signup-login-system/
│
├── backend/
│   ├── prisma/
│   ├── src/
│   ├── uploads/
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── src/
│   └── package.json
│
└── README.md
```

## Installation and Setup

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd signup-login-system
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file using `.env.example` as a reference.

Configure the following environment variables:

- DATABASE_URL
- JWT_SECRET
- PORT
- MAIL_HOST
- MAIL_PORT
- MAIL_USER
- MAIL_PASSWORD
- MAIL_FROM

### 3. Database Setup

Make sure PostgreSQL is running.

Run Prisma migrations:

```bash
npx prisma migrate deploy
```

Generate Prisma Client:

```bash
npx prisma generate
```

### 4. Start Backend

```bash
npm run start:dev
```

Backend URL:

http://localhost:3000

### 5. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend URL:

http://localhost:5173

## API Documentation

Swagger documentation is available at:

http://localhost:3000/api

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | /health | Check backend status |
| POST | /auth/signup | Register a new user |
| POST | /auth/send-otp | Send email OTP |
| POST | /auth/verify-otp | Verify email OTP |
| POST | /auth/login | Login user |
| POST | /auth/:userId/documents | Upload documents |
| GET | /auth/profile | Get protected user profile |

## Security

- Passwords are hashed using bcrypt.
- JWT is used for authentication.
- Protected routes require a valid token.
- OTP verification is required for account activation.
- File uploads have type and size restrictions.
- Sensitive credentials are stored in environment variables.

## Testing

API endpoints have been tested using Postman.

The application supports the complete flow:

1. User Signup
2. Document Upload
3. Email OTP Verification
4. User Login
5. Protected Profile Access
6. Logout

## Environment Variables

Never commit your actual `.env` file, database passwords, JWT secrets, or email app passwords to GitHub.

## Author

Developed as an internship assignment project.
