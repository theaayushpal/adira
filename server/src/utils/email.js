import validator from 'validator';

/** The form an address is stored in: as typed, trimmed and lowercased. */
export const normaliseEmail = (email) => email.trim().toLowerCase();

/**
 * Addresses an existing account may be stored under. Accounts created before
 * this change had Gmail dots and "+tags" removed, so that form is also checked.
 * Both forms reach the same inbox.
 */
export const emailLookupForms = (email) => {
  const current = normaliseEmail(email);
  const legacy  = validator.normalizeEmail(current) || current;
  return [...new Set([current, legacy])];
};
