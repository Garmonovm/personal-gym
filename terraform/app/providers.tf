provider "aws" {
  region = var.region
  default_tags { tags = { Project = var.project, ManagedBy = "terraform" } }
}

provider "aws" {
  alias  = "us_east_1" # CloudFront certificates must live here
  region = "us-east-1"
  default_tags { tags = { Project = var.project, ManagedBy = "terraform" } }
}
