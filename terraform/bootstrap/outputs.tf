# Put these two into GitHub → Settings → Environments → production → Variables:
#   AWS_DEPLOY_ROLE_ARN, TF_STATE_BUCKET
output "AWS_DEPLOY_ROLE_ARN" {
  value = aws_iam_role.deploy.arn
}

output "TF_STATE_BUCKET" {
  value = aws_s3_bucket.state.bucket
}
