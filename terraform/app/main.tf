# Applied by .github/workflows/deploy.yml with the OIDC deploy role.
# State bucket comes from -backend-config="bucket=<TF_STATE_BUCKET>".

terraform {
  required_version = ">= 1.10"
  required_providers {
    aws     = { source = "hashicorp/aws", version = ">= 5.80, < 7.0" }
    archive = { source = "hashicorp/archive", version = "~> 2.4" }
  }
  backend "s3" {
    key          = "app/terraform.tfstate"
    region       = "eu-central-1"
    encrypt      = true
    use_lockfile = true
  }
}

provider "aws" {
  region = var.region
  default_tags { tags = { Project = var.project, ManagedBy = "terraform" } }
}

provider "aws" {
  alias  = "us_east_1" # CloudFront certificates must live here
  region = "us-east-1"
  default_tags { tags = { Project = var.project, ManagedBy = "terraform" } }
}

data "aws_caller_identity" "me" {}
data "aws_partition" "p" {}

data "aws_route53_zone" "main" {
  name = var.domain
}

locals {
  account      = data.aws_caller_identity.me.account_id
  arn          = data.aws_partition.p.partition
  site_domain  = "${var.subdomain}.${var.domain}"
  site_url     = "https://${local.site_domain}"
  origins      = [local.site_url, var.dev_origin]
  ssm_root     = "/${var.project}"
  boundary_arn = "arn:${local.arn}:iam::${local.account}:policy/${var.project}-boundary"
}
