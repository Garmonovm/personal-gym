# One Python Lambda behind an HTTP API with a Cognito JWT authorizer.

data "archive_file" "backend" {
  type        = "zip"
  output_path = "${path.module}/build/backend.zip"

  dynamic "source" {
    for_each = fileset("${path.module}/../../backend/app", "*.py")
    content {
      content  = file("${path.module}/../../backend/app/${source.value}")
      filename = "app/${source.value}"
    }
  }
  source {
    content  = file("${path.module}/../../data/exercises.json")
    filename = "app/exercises.json"
  }
}

data "aws_iam_policy_document" "lambda_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

# --- API Lambda ----------------------------------------------------------------
resource "aws_iam_role" "api" {
  name                 = "${var.project}-app-api"
  assume_role_policy   = data.aws_iam_policy_document.lambda_assume.json
  permissions_boundary = local.boundary_arn
}

resource "aws_iam_role_policy" "api" {
  name = "api"
  role = aws_iam_role.api.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = ["logs:CreateLogStream", "logs:PutLogEvents"], Resource = "${aws_cloudwatch_log_group.api.arn}:*" },
      { Effect = "Allow", Action = ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:DeleteItem", "dynamodb:Query"], Resource = aws_dynamodb_table.main.arn },
      { Effect = "Allow", Action = ["s3:PutObject", "s3:GetObject"], Resource = "${aws_s3_bucket.uploads.arn}/*" },
      { Effect = "Allow", Action = ["ses:SendEmail", "ses:SendRawEmail"], Resource = "*" },
      { Effect = "Allow", Action = ["ssm:GetParameter"], Resource = ["arn:${local.arn}:ssm:${var.region}:${local.account}:parameter${local.ssm_root}/invited-emails", "arn:${local.arn}:ssm:${var.region}:${local.account}:parameter${local.ssm_root}/notify-email"] },
    ]
  })
}

resource "aws_cloudwatch_log_group" "api" {
  name              = "/aws/lambda/${var.project}-api"
  retention_in_days = 14
}

resource "aws_lambda_function" "api" {
  function_name    = "${var.project}-api"
  role             = aws_iam_role.api.arn
  runtime          = "python3.13"
  architectures    = ["arm64"]
  handler          = "app.handler.handler"
  filename         = data.archive_file.backend.output_path
  source_code_hash = data.archive_file.backend.output_base64sha256
  memory_size      = 256
  timeout          = 15

  environment {
    variables = {
      TABLE_NAME           = aws_dynamodb_table.main.name
      UPLOADS_BUCKET       = aws_s3_bucket.uploads.bucket
      INVITED_EMAILS_PARAM = "${local.ssm_root}/invited-emails"
      NOTIFY_EMAIL_PARAM   = "${local.ssm_root}/notify-email"
      MAIL_FROM            = var.mail_from
    }
  }
  depends_on = [aws_cloudwatch_log_group.api]
}

# --- Pre sign-up Lambda --------------------------------------------------------
resource "aws_iam_role" "presignup" {
  name                 = "${var.project}-app-presignup"
  assume_role_policy   = data.aws_iam_policy_document.lambda_assume.json
  permissions_boundary = local.boundary_arn
}

resource "aws_iam_role_policy" "presignup" {
  name = "presignup"
  role = aws_iam_role.presignup.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = ["logs:CreateLogStream", "logs:PutLogEvents"], Resource = "${aws_cloudwatch_log_group.presignup.arn}:*" },
      { Effect = "Allow", Action = ["ssm:GetParameter"], Resource = "arn:${local.arn}:ssm:${var.region}:${local.account}:parameter${local.ssm_root}/invited-emails" },
    ]
  })
}

resource "aws_cloudwatch_log_group" "presignup" {
  name              = "/aws/lambda/${var.project}-presignup"
  retention_in_days = 14
}

resource "aws_lambda_function" "presignup" {
  function_name    = "${var.project}-presignup"
  role             = aws_iam_role.presignup.arn
  runtime          = "python3.13"
  architectures    = ["arm64"]
  handler          = "app.presignup.handler"
  filename         = data.archive_file.backend.output_path
  source_code_hash = data.archive_file.backend.output_base64sha256
  memory_size      = 128
  timeout          = 5
  environment {
    variables = { INVITED_EMAILS_PARAM = "${local.ssm_root}/invited-emails" }
  }
  depends_on = [aws_cloudwatch_log_group.presignup]
}

# --- HTTP API ------------------------------------------------------------------
resource "aws_apigatewayv2_api" "http" {
  name          = var.project
  protocol_type = "HTTP"
  cors_configuration {
    allow_origins = local.origins
    allow_methods = ["GET", "POST", "PUT", "DELETE"]
    allow_headers = ["authorization", "content-type"]
    max_age       = 3600
  }
}

resource "aws_apigatewayv2_authorizer" "jwt" {
  api_id           = aws_apigatewayv2_api.http.id
  name             = "cognito"
  authorizer_type  = "JWT"
  identity_sources = ["$request.header.Authorization"]
  jwt_configuration {
    audience = [aws_cognito_user_pool_client.web.id]
    issuer   = "https://${aws_cognito_user_pool.main.endpoint}"
  }
}

resource "aws_apigatewayv2_integration" "api" {
  api_id                 = aws_apigatewayv2_api.http.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_function.api.invoke_arn
  payload_format_version = "2.0"
}

# One route per method (no ANY): CORS preflight OPTIONS is answered by API Gateway itself.
resource "aws_apigatewayv2_route" "api" {
  for_each           = toset(["GET", "POST", "PUT", "DELETE"])
  api_id             = aws_apigatewayv2_api.http.id
  route_key          = "${each.key} /api/{proxy+}"
  target             = "integrations/${aws_apigatewayv2_integration.api.id}"
  authorization_type = "JWT"
  authorizer_id      = aws_apigatewayv2_authorizer.jwt.id
}

resource "aws_apigatewayv2_stage" "default" {
  api_id      = aws_apigatewayv2_api.http.id
  name        = "$default"
  auto_deploy = true
  default_route_settings {
    throttling_burst_limit = 20
    throttling_rate_limit  = 10
  }
}

resource "aws_lambda_permission" "apigw" {
  statement_id  = "apigw"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.api.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.http.execution_arn}/*/*"
}
