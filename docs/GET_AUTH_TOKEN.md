# How to Get Auth Token for Postman

## Method 1: Using Auth Emulator UI + curl (Recommended)

### Step 1: Create a user in Auth Emulator UI
1. Open http://localhost:4000 in your browser
2. Go to **Authentication** section
3. Click **"Add user"**
4. Enter:
   - Email: `test@example.com`
   - Password: `password123`
   - (Uncheck "Email verified" if you want, doesn't matter for emulator)
5. Click **"Add user"**
6. Note the **User UID** (you'll see it in the user list)

### Step 2: Sign in and get ID token using curl

Run this command (replace email/password if you used different values):

```bash
curl -X POST http://localhost:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-key \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "returnSecureToken": true
  }'
```

This will return JSON with an `idToken` field. Copy that token!

### Step 3: Use in Postman
1. Open your Postman collection
2. Go to **Variables** tab
3. Set `authToken` variable to the token you copied
4. Or paste it directly in the Authorization header: `Bearer YOUR_TOKEN_HERE`

---

## Method 2: Quick Script (Alternative)

If you prefer a script, save this as `get-token.sh`:

```bash
#!/bin/bash
EMAIL="test@example.com"
PASSWORD="password123"

# Sign in and extract token
TOKEN=$(curl -s -X POST http://localhost:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-key \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\",\"returnSecureToken\":true}" \
  | grep -o '"idToken":"[^"]*' | cut -d'"' -f4)

echo "Your Auth Token:"
echo "$TOKEN"
```

Make it executable: `chmod +x get-token.sh`
Run: `./get-token.sh`

---

## Method 3: Create User + Get Token in One Command

```bash
# First, create the user (if not exists)
curl -X POST http://localhost:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=emulator-key \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "returnSecureToken": true
  }'

# Then sign in to get token
curl -X POST http://localhost:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-key \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "returnSecureToken": true
  }'
```

---

## Update Postman Collection Variables

1. Open Postman
2. Click on your collection → **Variables** tab
3. Update:
   - `baseUrl`: `http://localhost:5001/pause-personal-finance/us-central1/api`
   - `authToken`: Paste your ID token here

The collection is already configured to use `{{authToken}}` in the Authorization header!

