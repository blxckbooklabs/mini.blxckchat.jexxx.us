/**
 * Environment utility functions for determining runtime environment
 */

/**
 * Checks if the application is running in production mode
 * @returns {boolean} True if NODE_ENV is production
 */
export const isProduction = (): boolean => {
  return process.env.NODE_ENV === 'production';
};

/**
 * Checks if the application is running in development mode
 * @returns {boolean} True if NODE_ENV is development
 */
export const isDevelopment = (): boolean => {
  return process.env.NODE_ENV === 'development';
};

/**
 * Checks if the application is running in test mode
 * @returns {boolean} True if NODE_ENV is test
 */
export const isTest = (): boolean => {
  return process.env.NODE_ENV === 'test';
};

export default {
  isProduction,
  isDevelopment,
  isTest
};
