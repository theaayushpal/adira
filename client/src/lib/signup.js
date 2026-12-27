/** Mirrors registerRules in server/src/validators/auth.validators.js; the server has the final say. */
export const PASSWORD_RULES = [
  { label: '8 or more characters', test: (password) => password.length >= 8 },
  { label: 'One uppercase letter', test: (password) => /[A-Z]/.test(password) },
  { label: 'One number', test: (password) => /[0-9]/.test(password) },
];

const PASSWORD_BYTES_MAX = 72; // the server ignores anything longer

export const emailError = (email) => {
  if (!email) return 'Enter your email address.';
  return /^\S+@\S+\.\S+$/.test(email) ? null : 'Enter a valid email address, like name@example.com.';
};

export function validateSignup({ name, email, password, confirmPassword, agreed }) {
  const errors = {};
  if (name.length < 2 || name.length > 50) errors.name = 'Enter a name between 2 and 50 characters.';
  const invalidEmail = emailError(email);
  if (invalidEmail) errors.email = invalidEmail;
  if (!PASSWORD_RULES.every(({ test }) => test(password))) {
    errors.password = 'Choose a password that meets all three rules.';
  }
  if (new TextEncoder().encode(password).length > PASSWORD_BYTES_MAX) {
    errors.password = `Choose a password of ${PASSWORD_BYTES_MAX} characters or fewer.`;
  }
  if (!confirmPassword) errors.confirmPassword = 'Enter your password again.';
  else if (password !== confirmPassword) errors.confirmPassword = 'The passwords do not match.';
  if (!agreed) errors.agreed = 'Please agree to the Terms and Privacy Policy to continue.';
  return errors;
}
