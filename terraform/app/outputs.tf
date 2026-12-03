# deploy.yml turns these into frontend/public/config.json
output "site_url" {
  value = local.site_url
}

output "api_url" {
  value = aws_apigatewayv2_api.http.api_endpoint
}

output "cognito_domain" {
  value = "https://${aws_cognito_user_pool_domain.main.domain}.auth.${var.region}.amazoncognito.com"
}

output "cognito_client_id" {
  value = aws_cognito_user_pool_client.web.id
}

output "site_bucket" {
  value = aws_s3_bucket.site.bucket
}

output "distribution_id" {
  value = aws_cloudfront_distribution.site.id
}

output "google_redirect_uri" {
  description = "Add to the Google OAuth client as an authorized redirect URI"
  value       = "https://${aws_cognito_user_pool_domain.main.domain}.auth.${var.region}.amazoncognito.com/oauth2/idpresponse"
}
