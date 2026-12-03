variable "region" {
  type    = string
  default = "eu-central-1"
}

variable "project" {
  type    = string
  default = "personal-gym"
}

variable "domain" {
  description = "Route 53 hosted zone"
  type        = string
  default     = "garmonov.click"
}

variable "github_repo" {
  description = "OIDC subject form: owner@owner-id/name@repo-id (repos created after 2026-07-15)"
  type        = string
  default     = "Garmonovm@61151317/personal-gym@1482034487"
}

variable "create_github_oidc_provider" {
  description = "false if the account already has token.actions.githubusercontent.com"
  type        = bool
  default     = true
}

# --- Private: set only in terraform.tfvars (gitignored) ---
variable "invited_emails" {
  description = "Google accounts allowed to sign in"
  type        = list(string)
  sensitive   = true
}

variable "notify_email" {
  description = "Where wish emails go"
  type        = string
  sensitive   = true
}

variable "google_client_id" {
  type      = string
  sensitive = true
}

variable "google_client_secret" {
  type      = string
  sensitive = true
}
