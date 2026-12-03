variable "region" {
  type    = string
  default = "eu-central-1"
}

variable "project" {
  type    = string
  default = "personal-gym"
}

variable "domain" {
  type    = string
  default = "garmonov.click"
}

variable "subdomain" {
  type    = string
  default = "gym"
}

variable "cognito_domain_prefix" {
  description = "Hosted sign-in at https://<prefix>.auth.<region>.amazoncognito.com (Google redirect URI uses it)"
  type        = string
  default     = "personal-gym-garmonov"
}

variable "dev_origin" {
  description = "Local frontend allowed for sign-in redirects and CORS"
  type        = string
  default     = "http://localhost:5173"
}

variable "mail_from" {
  type    = string
  default = "Personal Gym <gym@garmonov.click>"
}
