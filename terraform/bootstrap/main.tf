# Applied once, locally, with your own admin credentials. Keeps its state locally (gitignored).
# Creates what CI needs and what must stay private: state bucket, GitHub OIDC deploy role, SSM values.

terraform {
  required_version = ">= 1.10"
  required_providers {
    aws = { source = "hashicorp/aws", version = ">= 5.80, < 7.0" }
  }
}

provider "aws" {
  region = var.region
  default_tags { tags = { Project = var.project, ManagedBy = "terraform-bootstrap" } }
}

data "aws_caller_identity" "me" {}
data "aws_partition" "p" {}

data "aws_route53_zone" "main" {
  name = var.domain
}

locals {
  account  = data.aws_caller_identity.me.account_id
  arn      = data.aws_partition.p.partition
  ssm_root = "arn:${local.arn}:ssm:${var.region}:${local.account}:parameter/${var.project}"
}

# --- Terraform state for the app stack ---------------------------------------
resource "aws_s3_bucket" "state" {
  bucket = "${var.project}-tfstate-${local.account}"
}

resource "aws_s3_bucket_versioning" "state" {
  bucket = aws_s3_bucket.state.id
  versioning_configuration { status = "Enabled" }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "state" {
  bucket = aws_s3_bucket.state.id
  rule {
    apply_server_side_encryption_by_default { sse_algorithm = "AES256" }
  }
}

resource "aws_s3_bucket_public_access_block" "state" {
  bucket                  = aws_s3_bucket.state.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_policy" "state" {
  bucket = aws_s3_bucket.state.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid       = "TlsOnly"
      Effect    = "Deny"
      Principal = "*"
      Action    = "s3:*"
      Resource  = [aws_s3_bucket.state.arn, "${aws_s3_bucket.state.arn}/*"]
      Condition = { Bool = { "aws:SecureTransport" = "false" } }
    }]
  })
}

# --- Private values: read at runtime by Lambda / by Terraform, never stored in git ---
resource "aws_ssm_parameter" "invited_emails" {
  name  = "/${var.project}/invited-emails"
  type  = "StringList"
  value = join(",", [for e in var.invited_emails : lower(trimspace(e))])
}

resource "aws_ssm_parameter" "notify_email" {
  name  = "/${var.project}/notify-email"
  type  = "String"
  value = var.notify_email
}

resource "aws_ssm_parameter" "google_client_id" {
  name  = "/${var.project}/google-client-id"
  type  = "String"
  value = var.google_client_id
}

resource "aws_ssm_parameter" "google_client_secret" {
  name  = "/${var.project}/google-client-secret"
  type  = "SecureString"
  value = var.google_client_secret
}

# SES sandbox can only deliver to verified addresses: AWS sends a confirmation link to this one.
resource "aws_sesv2_email_identity" "notify" {
  email_identity = var.notify_email
}

# --- GitHub OIDC -----------------------------------------------------------------
resource "aws_iam_openid_connect_provider" "github" {
  count           = var.create_github_oidc_provider ? 1 : 0
  url             = "https://token.actions.githubusercontent.com"
  client_id_list  = ["sts.amazonaws.com"]
  thumbprint_list = ["6938fd4d98bab03faadb97b34396831e3780aea1", "1c58a3a8518e8759bf075b76b750d4f2df264fcd"]
}

data "aws_iam_openid_connect_provider" "github" {
  count = var.create_github_oidc_provider ? 0 : 1
  url   = "https://token.actions.githubusercontent.com"
}

locals {
  oidc_arn = var.create_github_oidc_provider ? aws_iam_openid_connect_provider.github[0].arn : data.aws_iam_openid_connect_provider.github[0].arn
}
