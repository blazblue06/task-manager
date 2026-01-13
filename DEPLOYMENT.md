# Deploying Task Organizer to a Debian Server

This guide covers deploying the Task Organizer application to an external Debian server.

## Prerequisites

- Debian server with SSH access
- Node.js 18+ and npm installed
- (Optional) Nginx for reverse proxy
- (Optional) PM2 for process management

## Quick Start

### 1. Install Node.js on Debian

```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Install Node.js via NodeSource (Node.js 20 LTS)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Verify installation
node --version
npm --version
```

### 2. Clone/Upload the Project

```bash
# Create app directory
sudo mkdir -p /var/www/task-organizer
sudo chown $USER:$USER /var/www/task-organizer

# Option A: Clone from git repository
cd /var/www
git clone <your-repo-url> task-organizer

# Option B: Upload via SCP from your local machine
# scp -r ./task-organizer-main user@your-server:/var/www/task-organizer
```

### 3. Install Dependencies and Build

```bash
cd /var/www/task-organizer

# Install dependencies
npm install

# Build for production
npm run build
```

### 4. Run the Server

#### Option A: Direct Node.js (for testing)

```bash
# Start the production server
npm run serve

# Or with custom port
PORT=3000 npm run serve
```

#### Option B: Using PM2 (Recommended for production)

```bash
# Install PM2 globally
sudo npm install -g pm2

# Start with PM2
pm2 start server.js --name "task-organizer"

# Save PM2 configuration for auto-restart
pm2 save

# Configure PM2 to start on system boot
pm2 startup systemd
# Follow the instructions printed by the command above
```

### 5. Configure Nginx (Recommended)

Create an Nginx configuration for reverse proxy:

```bash
sudo nano /etc/nginx/sites-available/task-organizer
```

Add the following configuration:

```nginx
server {
    listen 80;
    server_name your-domain.com;  # Replace with your domain or IP

    location / {
        proxy_pass http://127.0.0.1:4173;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Enable the site:

```bash
# Enable the site
sudo ln -s /etc/nginx/sites-available/task-organizer /etc/nginx/sites-enabled/

# Test nginx configuration
sudo nginx -t

# Reload nginx
sudo systemctl reload nginx
```

### 6. Configure Firewall (UFW)

```bash
# Allow HTTP traffic
sudo ufw allow 80/tcp

# Allow HTTPS traffic (if using SSL)
sudo ufw allow 443/tcp

# If running without Nginx, allow the app port directly
sudo ufw allow 4173/tcp
```

### 7. SSL/HTTPS with Let's Encrypt (Optional but Recommended)

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx

# Obtain and configure SSL certificate
sudo certbot --nginx -d your-domain.com

# Auto-renewal is set up automatically
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `4173` | Server port |
| `HOST` | `0.0.0.0` | Server host (0.0.0.0 allows external connections) |

Example:
```bash
PORT=3000 HOST=0.0.0.0 npm run serve
```

## Systemd Service (Alternative to PM2)

Create a systemd service file:

```bash
sudo nano /etc/systemd/system/task-organizer.service
```

Add the following content:

```ini
[Unit]
Description=Task Organizer Application
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/var/www/task-organizer
ExecStart=/usr/bin/node server.js
Restart=on-failure
RestartSec=10
StandardOutput=syslog
StandardError=syslog
SyslogIdentifier=task-organizer
Environment=NODE_ENV=production
Environment=PORT=4173

[Install]
WantedBy=multi-user.target
```

Enable and start the service:

```bash
# Reload systemd
sudo systemctl daemon-reload

# Enable service to start on boot
sudo systemctl enable task-organizer

# Start the service
sudo systemctl start task-organizer

# Check status
sudo systemctl status task-organizer
```

## Troubleshooting

### Check if the server is running
```bash
curl http://localhost:4173
```

### View application logs
```bash
# If using PM2
pm2 logs task-organizer

# If using systemd
sudo journalctl -u task-organizer -f
```

### Port already in use
```bash
# Find process using the port
sudo lsof -i :4173

# Kill the process
sudo kill -9 <PID>
```

## Updating the Application

```bash
cd /var/www/task-organizer

# Pull latest changes (if using git)
git pull

# Install any new dependencies
npm install

# Rebuild
npm run build

# Restart the server
pm2 restart task-organizer
# OR
sudo systemctl restart task-organizer
```

## Data Storage

This application uses **localStorage** for data persistence. Data is stored in the user's browser and is:
- Specific to each browser/device
- Not shared between users or devices
- Encrypted client-side before storage

For multi-device sync, consider implementing a backend database in future versions.

