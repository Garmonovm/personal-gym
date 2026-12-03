# Applied by .github/workflows/deploy.yml with the OIDC deploy role.
# State bucket comes from -backend-config="bucket=<TF_STATE_BUCKET>".

locals {
  account      = data.aws_caller_identity.me.account_id
  arn          = data.aws_partition.p.partition
  site_domain  = "${var.subdomain}.${var.domain}"
  site_url     = "https://${local.site_domain}"
  origins      = [local.site_url, var.dev_origin]
  ssm_root     = "/${var.project}"
  boundary_arn = "arn:${local.arn}:iam::${local.account}:policy/${var.project}-boundary"
}
