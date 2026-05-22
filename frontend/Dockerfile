# Use a lightweight Node image
FROM node:20-alpine

# Set the working directory inside the container
WORKDIR /app

# Copy package files first for layer caching
COPY package.json ./

# Install dependencies
RUN npm install

# Copy the rest of the frontend code
COPY . .

# Expose the Vite port mapped in docker-compose.yml
EXPOSE 3000

# Start the Vite development server
CMD ["npm", "run", "dev"]