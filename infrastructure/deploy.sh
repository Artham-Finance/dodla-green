#!/bin/bash
# ─────────────────────────────────────────────────────────────────────────────
# Dodla Green Infrastructure Deploy Script
#
# Usage:
#   ./infrastructure/deploy.sh test
#   ./infrastructure/deploy.sh prod
#
# Prerequisites:
#   - AWS CLI configured (region ap-south-1)
#   - Copy params/<target>.example.json → params/<target>.json and fill in
#     SshPublicKey (the public half of the TEST_SSH_KEY / PROD_SSH_KEY secret)
#
# What it does:
#   test — Creates/updates the dodla-test stack: the same setup on a nano box
#          (512 MB) at dodla-test.artham.app. Every merge to main lands here first.
#   prod — Creates/updates the dodla-prod stack: Lightsail micro (1 GB) + static
#          IP, PostgreSQL, the API service, nginx + certbot. See docs/operations.md.
#
# Application deploys are NOT done here: every push to main is shipped by
# .github/workflows/deploy.yml (to test, then to prod after approval).
# ─────────────────────────────────────────────────────────────────────────────
set -e

REGION="ap-south-1"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET="${1:-}"

die() { echo "❌ $*" >&2; exit 1; }
info() { echo ""; echo "──────────────────────────────────────────"; echo "▶  $*"; echo "──────────────────────────────────────────"; }

command -v aws >/dev/null 2>&1 || die "AWS CLI not found. Install: https://aws.amazon.com/cli/"
aws sts get-caller-identity --query "Account" --output text >/dev/null || die "AWS CLI not configured. Run: aws configure"

deploy_stack() {
  local stack_name="$1"
  local template="$2"
  local params_file="$3"

  [ -f "$params_file" ] || die "Params file not found: $params_file — copy the .example.json and fill in your values."

  echo "→ Validating template ..."
  aws cloudformation validate-template --template-body "file://$template" --region "$REGION" >/dev/null

  echo "→ Checking stack: $stack_name ..."
  STACK_STATUS=$(aws cloudformation describe-stacks --stack-name "$stack_name" --region "$REGION" \
    --query "Stacks[0].StackStatus" --output text 2>/dev/null || echo "DOES_NOT_EXIST")

  if [ "$STACK_STATUS" = "ROLLBACK_COMPLETE" ] || [ "$STACK_STATUS" = "ROLLBACK_FAILED" ]; then
    echo "→ Stack is in $STACK_STATUS state — deleting and recreating..."
    aws cloudformation delete-stack --stack-name "$stack_name" --region "$REGION"
    aws cloudformation wait stack-delete-complete --stack-name "$stack_name" --region "$REGION"
    STACK_STATUS="DOES_NOT_EXIST"
  fi

  if [ "$STACK_STATUS" != "DOES_NOT_EXIST" ]; then
    echo "→ Stack exists — updating..."
    aws cloudformation update-stack \
      --stack-name "$stack_name" \
      --template-body "file://$template" \
      --parameters "file://$params_file" \
      --region "$REGION" || {
        CODE=$?
        if aws cloudformation describe-stacks --stack-name "$stack_name" --region "$REGION" \
           --query "Stacks[0].StackStatus" --output text 2>/dev/null | grep -q "COMPLETE"; then
          echo "→ No changes needed."
          return 0
        fi
        return $CODE
      }
    aws cloudformation wait stack-update-complete --stack-name "$stack_name" --region "$REGION"
  else
    echo "→ Stack does not exist — creating..."
    aws cloudformation create-stack \
      --stack-name "$stack_name" \
      --template-body "file://$template" \
      --parameters "file://$params_file" \
      --region "$REGION"
    echo "→ Waiting for creation (bootstrap continues on the box for ~2-3 min after this)..."
    aws cloudformation wait stack-create-complete --stack-name "$stack_name" --region "$REGION"
  fi

  echo "✅ Stack $stack_name done."
  echo ""
  echo "Outputs:"
  aws cloudformation describe-stacks \
    --stack-name "$stack_name" \
    --region "$REGION" \
    --query "Stacks[0].Outputs[*].[OutputKey,OutputValue]" \
    --output table
}

deploy_prod() {
  info "Deploying Production (Lightsail micro + static IP + PostgreSQL + API + nginx + certbot)"

  deploy_stack "dodla-prod" "$SCRIPT_DIR/prod.yml" "$SCRIPT_DIR/params/prod.json"

  echo ""
  echo "Next steps:"
  echo "  1. Set PROD_SERVER_HOST (InstanceIp output) and PROD_SSH_KEY on the GitHub repo."
  echo "  2. GoDaddy: A record  dodla → InstanceIp  (artham.app zone)."
  echo "  3. Run the Deploy workflow (or push to main). Once DNS resolves, the"
  echo "     deploy issues the Let's Encrypt certificate by itself."
}

deploy_test() {
  info "Deploying Test (Lightsail nano + static IP + PostgreSQL + API + nginx + certbot)"

  deploy_stack "dodla-test" "$SCRIPT_DIR/test.yml" "$SCRIPT_DIR/params/test.json"

  echo ""
  echo "Next steps:"
  echo "  1. Set TEST_SERVER_HOST (InstanceIp output) in the GitHub environment \"test\"."
  echo "  2. GoDaddy: A record  dodla-test → InstanceIp  (artham.app zone)."
  echo "  3. Run the Deploy workflow. Once DNS resolves, the deploy issues the"
  echo "     Let's Encrypt certificate by itself."
}

case "$TARGET" in
  test) deploy_test ;;
  prod) deploy_prod ;;
  *) echo "Usage: $0 test|prod"; exit 1 ;;
esac

echo ""
echo "═══════════════════════════════════════════════════════════"
echo "✅  Infrastructure deploy complete!"
echo "═══════════════════════════════════════════════════════════"
