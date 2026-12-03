# Applied once, locally, with your own admin credentials. Keeps its state locally (gitignored).
# Creates what CI needs and what must stay private: state bucket, GitHub OIDC deploy role, SSM values.

locals {
  account  = data.aws_caller_identity.me.account_id
  arn      = data.aws_partition.p.partition
  ssm_root = "arn:${local.arn}:ssm:${var.region}:${local.account}:parameter/${var.project}"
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
