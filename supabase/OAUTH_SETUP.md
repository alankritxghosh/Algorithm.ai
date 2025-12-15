# OAuth Provider Setup Guide

This guide walks you through configuring Google and GitHub OAuth providers in Supabase.

## Prerequisites

1. Access to your Supabase project dashboard
2. Google Cloud Console account (for Google OAuth)
3. GitHub account (for GitHub OAuth)

---

## 1. Enable Email/Password Authentication

1. Go to [Supabase Dashboard](https://app.supabase.com)
2. Select your project
3. Navigate to **Authentication** > **Providers**
4. Ensure **Email** provider is enabled
5. Configure email settings:
   - Enable "Confirm email" for production
   - Customize email templates if needed

---

## 2. Configure Google OAuth

### Step 1: Create Google OAuth Credentials

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Navigate to **APIs & Services** > **Credentials**
4. Click **Create Credentials** > **OAuth client ID**
5. Select **Web application**
6. Add authorized redirect URI:
   ```
   https://zkwpruxluzeqhqdooztt.supabase.co/auth/v1/callback
   ```
7. Copy the **Client ID** and **Client Secret**

### Step 2: Configure in Supabase

1. Go to Supabase Dashboard > **Authentication** > **Providers**
2. Find **Google** and click to expand
3. Toggle to **Enable**
4. Paste your **Client ID** and **Client Secret**
5. Click **Save**

---

## 3. Configure GitHub OAuth

### Step 1: Create GitHub OAuth App

1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
2. Click **New OAuth App**
3. Fill in the details:
   - **Application name**: Algorithm AI
   - **Homepage URL**: http://localhost:3000 (or your production URL)
   - **Authorization callback URL**:
     ```
     https://zkwpruxluzeqhqdooztt.supabase.co/auth/v1/callback
     ```
4. Click **Register application**
5. Copy the **Client ID**
6. Click **Generate a new client secret** and copy it

### Step 2: Configure in Supabase

1. Go to Supabase Dashboard > **Authentication** > **Providers**
2. Find **GitHub** and click to expand
3. Toggle to **Enable**
4. Paste your **Client ID** and **Client Secret**
5. Click **Save**

---

## 4. Configure Redirect URLs

In Supabase Dashboard > **Authentication** > **URL Configuration**:

1. **Site URL**: Set to your production URL (e.g., `https://yourdomain.com`)
2. **Redirect URLs**: Add all valid redirect URLs:
   ```
   http://localhost:3000/**
   http://localhost:3000/auth/callback
   https://yourdomain.com/**
   https://yourdomain.com/auth/callback
   ```

---

## 5. Run the Database Schema

1. Go to Supabase Dashboard > **SQL Editor**
2. Open the file `supabase/schema.sql` from this repository
3. Copy and paste the entire contents
4. Click **Run** to execute

This creates all necessary tables, policies, and triggers.

---

## Verification

After completing the setup:

1. Start your development server: `npm run dev`
2. Navigate to `/auth/login`
3. Test each authentication method:
   - Email/Password signup and login
   - Google OAuth
   - GitHub OAuth

---

## Troubleshooting

### "Invalid redirect URL" error
- Ensure the callback URL exactly matches what's configured in the OAuth provider
- Check that the URL is added to Supabase's redirect URLs list

### "User not found" after signup
- Verify the database trigger `on_auth_user_created` was created
- Check the `profiles` table has the user record

### OAuth popup closes without logging in
- Check browser console for errors
- Verify the OAuth provider is properly enabled in Supabase
