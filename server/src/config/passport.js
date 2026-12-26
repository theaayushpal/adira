import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { findOrCreateGoogleUser } from '../services/auth.service.js';
import logger from '../utils/logger.js';

/**
 * passport.js
 * Configures the Google OAuth 2.0 strategy for Passport.js.
 * Called once during app startup in app.js.
 *
 * Flow:
 *  1. User hits GET /api/v1/auth/google
 *  2. Passport redirects to Google consent screen
 *  3. Google redirects to /api/v1/auth/google/callback with an auth code
 *  4. Passport exchanges code for profile data
 *  5. The verify callback below runs with the profile
 *  6. findOrCreateGoogleUser handles find/merge/create logic
 *  7. done(null, { user, token }) passes result to the route handler
 *
 * Note: We do NOT use passport sessions (session: false in routes).
 * JWT handles persistence — no need for serializeUser/deserializeUser.
 */

const googleOAuthVariables = [
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'GOOGLE_CALLBACK_URL',
];

export const isGoogleOAuthConfigured = () =>
  googleOAuthVariables.every((name) => Boolean(process.env[name]?.trim()));

const configurePassport = () => {
  if (!isGoogleOAuthConfigured()) {
    const configuredCount = googleOAuthVariables.filter((name) =>
      Boolean(process.env[name]?.trim())
    ).length;

    if (configuredCount > 0) {
      logger.warn('Google OAuth is disabled because its configuration is incomplete');
    } else {
      logger.info('Google OAuth is disabled; local authentication remains available');
    }

    return false;
  }

  passport.use(
    new GoogleStrategy(
      {
        clientID:     process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL:  process.env.GOOGLE_CALLBACK_URL,
        // Request only the fields we need — minimal data principle
        scope: ['profile', 'email'],
      },

      // ── Verify callback ───────────────────────────────────────────
      
      // Called by Passport after Google returns the user's profile.
      // accessToken and refreshToken are Google's own tokens — we don't use them.
      // We issue our own JWT instead.
      async (accessToken, refreshToken, profile, done) => {
        try {
          // Extract only what we need from the Google profile object
          const googleProfile = {
            googleId: profile.id,
            email:    profile.emails?.[0]?.value,
            verifiedEmail: profile.emails?.[0]?.verified === true || profile._json?.email_verified === true,
            name:     profile.displayName,
            avatar:   profile.photos?.[0]?.value || null,
          };

          // Guard: email is required — Google profiles should always have one
          // but defensive check prevents a hard crash
          if (!googleProfile.email || googleProfile.verifiedEmail !== true) {
            logger.warn(`Google OAuth: no email in profile for googleId ${googleProfile.googleId}`);
            return done(null, false, { message: 'Google account must provide a verified email address' });
          }

          // Delegate find/create logic to auth service
          const result = await findOrCreateGoogleUser(googleProfile);

          // Pass the result to the route handler via req.user
          return done(null, result);
        } catch (err) {
          logger.error(`Google OAuth error: ${err.message}`);
          return done(err, false);
        }
      }
    )
  );

  return true;
};

export default configurePassport;
