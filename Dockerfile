# Use a reproducible, stable node image
FROM node:18-alpine

# Install required build tools for solidity compiler native modules if needed
RUN apk add --no-cache python3 make g++ git

WORKDIR /app

# Copy only package files first to allow layer caching
COPY package.json package-lock.json* ./

# Install dependencies
RUN npm ci --no-audit --progress=false --prefer-offline

# Copy rest of the project
COPY . .

# Pre-compile contracts to catch issues early (optional)
RUN npx hardhat compile

# Default command: run tests and print results
CMD ["npx", "hardhat", "test", "--network", "hardhat"]
