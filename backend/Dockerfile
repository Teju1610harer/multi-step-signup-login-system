
# Use Node.js LTS
FROM node:22-alpine

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy application source
COPY . .
ENV DATABASE_URL="postgresql://postgres:postgres@database:5432/signup_login_db"
# Generate Prisma Client
RUN npx prisma generate

# Build NestJS application
RUN npm run build

# Expose backend port
EXPOSE 3000

# Start backend
CMD ["npm", "run", "start:prod"]
