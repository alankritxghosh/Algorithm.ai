# Render Deployment Guide - Temporal Worker

This guide walks you through deploying the Temporal worker service on Render.

## Prerequisites

- Render account (sign up at [render.com](https://render.com))
- GitHub repository connected to Render
- Temporal server (Temporal Cloud or self-hosted)

## Step-by-Step Deployment

### 1. Create a New Web Service

1. Go to [Render Dashboard](https://dashboard.render.com)
2. Click **"New +"** → **"Web Service"**
3. Connect your GitHub repository
4. Select the repository: `algorithm-ai`

### 2. Configure Service Settings

**Basic Settings:**
- **Name:** `algorithm-ai-worker`
- **Region:** Choose closest to your Temporal server
- **Branch:** `main` (or your deployment branch)
- **Root Directory:** Leave empty (uses repo root)

**Build & Deploy:**
- **Build Command:**
  ```bash
  npm install
  ```
- **Start Command:**
  ```bash
  npm run worker:start
  ```

**Environment:**
- **Environment:** `Node`
- **Node Version:** `18` or `20` (check your `package.json`)

### 3. Set Environment Variables

Go to **Environment** tab and add:

#### Required Variables:
```env
TEMPORAL_ADDRESS=your-namespace.temporal.io:7233
```

#### Optional Variables (with defaults):
```env
TEMPORAL_NAMESPACE=default
TEMPORAL_TASK_QUEUE=algorithm-ai-workflows
WORKER_HEALTH_PORT=3001
NODE_ENV=production
LOG_LEVEL=info
```

#### If Using Temporal Cloud:
```env
TEMPORAL_CLOUD_ENABLED=true
TEMPORAL_CLOUD_API_KEY=your-api-key-here
TEMPORAL_CLOUD_CERT=base64-encoded-certificate
TEMPORAL_CLOUD_KEY=base64-encoded-key
```

**Note:** For Temporal Cloud certificates, encode them as base64:
```bash
# Encode certificate
cat cert.pem | base64

# Encode key
cat key.pem | base64
```

### 4. Configure Health Check

In **Advanced Settings**:
- **Health Check Path:** `/health`
- **Health Check Port:** `3001` (or your `WORKER_HEALTH_PORT`)

Render will automatically check this endpoint to verify the service is running.

### 5. Deploy

1. Click **"Create Web Service"**
2. Render will:
   - Clone your repository
   - Run `npm install`
   - Start the worker with `npm run worker:start`
   - Verify health check at `/health`

### 6. Get Worker URL

After deployment, Render provides a URL like:
```
https://algorithm-ai-worker.onrender.com
```

Your health endpoint will be:
```
https://algorithm-ai-worker.onrender.com/health
```

### 7. Configure Vercel

In your Vercel project settings, add:
```env
WORKER_HEALTH_URL=https://algorithm-ai-worker.onrender.com/health
```

## Verification

### Check Worker Logs

In Render dashboard, go to **Logs** tab. You should see:
```
Worker health check server listening on port 3001
Health endpoint: http://localhost:3001/health
Environment validation passed
Connected to Temporal server
Worker is now ONLINE and ready to execute workflows
```

### Test Health Endpoint

```bash
curl https://algorithm-ai-worker.onrender.com/health
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "taskQueue": "algorithm-ai-workflows",
  "service": "temporal-worker"
}
```

### Test from Vercel

Visit your Vercel app's worker health endpoint:
```
https://your-app.vercel.app/api/worker/health
```

Should return `200 OK` with worker status.

## Troubleshooting

### Worker Won't Start

**Check:**
- `TEMPORAL_ADDRESS` is correct
- Temporal server is accessible from Render's network
- All required environment variables are set

**Common Issues:**
- **Connection timeout:** Temporal server may not be accessible from Render's IP
- **Missing env vars:** Check logs for "Missing required environment variables"
- **Port conflicts:** Ensure `WORKER_HEALTH_PORT` doesn't conflict

### Health Check Fails

**Check:**
- Health server is running (check logs)
- Port matches `WORKER_HEALTH_PORT` environment variable
- Render health check path is `/health`

### Build Fails

**Check:**
- All dependencies are in `package.json`
- TypeScript compilation succeeds
- `tsconfig.worker.json` is correct

## Scaling

You can run multiple worker instances:
- Each instance polls the same task queue
- Temporal automatically distributes work
- Scale horizontally by increasing Render instances

**Note:** Each instance needs its own Render service (or use Render's auto-scaling).

## Cost Considerations

- **Free Tier:** 750 hours/month (enough for 1 instance running 24/7)
- **Starter Plan:** $7/month per service
- **Professional Plan:** $25/month (includes auto-scaling)

## Auto-Deploy

Render can auto-deploy on git push:
1. Go to **Settings** → **Auto-Deploy**
2. Enable **"Auto-Deploy"**
3. Choose branch (usually `main`)

## Monitoring

- **Logs:** Available in Render dashboard
- **Metrics:** CPU, Memory, Request count
- **Alerts:** Configure in Render settings

## Rollback

If deployment fails:
1. Go to **Deploys** tab
2. Find last successful deployment
3. Click **"Rollback"**

## Next Steps

After deployment:
1. ✅ Verify worker is running (check logs)
2. ✅ Test health endpoint
3. ✅ Set `WORKER_HEALTH_URL` in Vercel
4. ✅ Test workflow execution from your app
5. ✅ Monitor logs for any errors

---

## Quick Reference

**Service Type:** Web Service  
**Build Command:** `npm install`  
**Start Command:** `npm run worker:start`  
**Health Check:** `/health`  
**Port:** `3001` (or `WORKER_HEALTH_PORT`)  
**Required Env:** `TEMPORAL_ADDRESS`  
**Worker URL Format:** `https://[service-name].onrender.com`

