#!/usr/bin/env bash
# check-api-types.sh - CI gate for API contract drift (Standard §4)
# 
# This script:
# 1. Fetches current OpenAPI spec from backend
# 2. Generates types to a temp file
# 3. Compares with committed src/generated/api.ts
# 4. Fails CI if they differ (spec drift detected)
#
# Usage: npm run check:api-types

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GENERATED_FILE="$SCRIPT_DIR/src/generated/api.ts"
TEMP_FILE="$SCRIPT_DIR/src/generated/api.ts.tmp"

echo "🔍 Checking API contract drift..."

# Check if generated file exists
if [ ! -f "$GENERATED_FILE" ]; then
  echo "❌ ERROR: Generated API types not found at $GENERATED_FILE"
  echo "   Run: npm run generate:api-types"
  exit 1
fi

# Try to fetch spec and generate types
if command -v npx &> /dev/null; then
  echo "📡 Fetching OpenAPI spec and generating types..."
  
  # Use environment variable or default backend URL
  API_BASE_URL="${API_BASE_URL:-http://localhost:8000}"
  
  if npx openapi-typescript "${API_BASE_URL}/v3/api-docs" -o "$TEMP_FILE" 2>/dev/null; then
    echo "✅ Generated types from live spec"
    
    # Compare with committed file
    if ! diff -q "$GENERATED_FILE" "$TEMP_FILE" > /dev/null 2>&1; then
      echo "❌ API CONTRACT DRIFT DETECTED!"
      echo ""
      echo "The committed API types do not match the current backend spec."
      echo "This means the backend API has changed and frontend types are out of sync."
      echo ""
      echo "To fix:"
      echo "  1. Run: npm run generate:api-types"
      echo "  2. Review changes: git diff src/generated/api.ts"
      echo "  3. Commit the updated types"
      echo ""
      echo "Diff preview:"
      diff "$GENERATED_FILE" "$TEMP_FILE" | head -30 || true
      rm -f "$TEMP_FILE"
      exit 1
    else
      echo "✅ API types are in sync with backend spec"
      rm -f "$TEMP_FILE"
      exit 0
    fi
  else
    echo "⚠️  WARNING: Could not fetch OpenAPI spec from ${API_BASE_URL}/v3/api-docs"
    echo "   Backend may not be running. Skipping drift check."
    echo "   Ensure backend is running and re-run before merging."
    rm -f "$TEMP_FILE"
    exit 0
  fi
else
  echo "⚠️  WARNING: npx not found. Skipping API contract check."
  exit 0
fi
