#!/bin/bash
# Quick script to get Firebase Auth token from emulator

EMAIL="${1:-test@example.com}"
PASSWORD="${2:-password123}"

echo "🔐 Getting auth token for: $EMAIL"
echo ""

# Try to sign in (user should already exist)
RESPONSE=$(curl -s -X POST http://localhost:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-key \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\",\"returnSecureToken\":true}")

# Check if we got a token
if echo "$RESPONSE" | grep -q "idToken"; then
  TOKEN=$(echo "$RESPONSE" | grep -o '"idToken":"[^"]*' | cut -d'"' -f4)
  echo "✅ Success! Your Firebase ID Token:"
  echo ""
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "$TOKEN"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo ""
  echo "📋 Copy this token and paste it into Postman's 'authToken' variable"
else
  echo "❌ Error: User might not exist. Creating user first..."
  
  # Try to create user
  CREATE_RESPONSE=$(curl -s -X POST http://localhost:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=emulator-key \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\",\"returnSecureToken\":true}")
  
  if echo "$CREATE_RESPONSE" | grep -q "idToken"; then
    TOKEN=$(echo "$CREATE_RESPONSE" | grep -o '"idToken":"[^"]*' | cut -d'"' -f4)
    echo "✅ User created! Your Firebase ID Token:"
    echo ""
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "$TOKEN"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo ""
    echo "📋 Copy this token and paste it into Postman's 'authToken' variable"
  else
    echo "❌ Failed to create/get token. Response:"
    echo "$CREATE_RESPONSE"
    echo ""
    echo "💡 Make sure Auth Emulator is running on port 9099"
  fi
fi
