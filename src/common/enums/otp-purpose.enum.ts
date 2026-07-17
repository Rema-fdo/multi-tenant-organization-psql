// Why an OTP was issued. Kept explicit so a code minted for one flow cannot be
// replayed against another (e.g. a password-reset code used to onboard an admin).
export enum OtpPurpose {
  AdminOnboarding = 'admin_onboarding',
  SignupVerification = 'signup_verification',
  ForgotPassword = 'forgot_password',
}
