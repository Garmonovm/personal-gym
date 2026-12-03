data "aws_caller_identity" "me" {}

data "aws_partition" "p" {}

data "aws_route53_zone" "main" {
  name = var.domain
}
